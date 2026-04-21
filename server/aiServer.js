import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import multer from "multer";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  deliverMessage,
  getIntegrationStatus,
  normalizeDeviceCaptureEvent,
  persistAttendanceCaptureEvent,
  syncErpSis,
} from "../api/_integrations.js";
import { runLiveClassAutomation, shouldAllowAutomationRequest } from "../api/_liveClassAutomation.js";

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const port = Number(process.env.AI_SERVER_PORT || 8787);

if (!process.env.GEMINI_API_KEY) {
  console.warn("GEMINI_API_KEY is not set. AI endpoints will fail until you provide it.");
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const FALLBACK_MODEL_NAMES = String(process.env.GEMINI_MODEL_FALLBACKS || "")
  .split(",")
  .map((value) => String(value || "").trim())
  .filter(Boolean);
const GEMINI_MAX_ATTEMPTS = Math.max(1, Number(process.env.GEMINI_MAX_ATTEMPTS || 3));
const GEMINI_RETRY_DELAY_MS = Math.max(100, Number(process.env.GEMINI_RETRY_DELAY_MS || 800));
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || "";
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "";
const RAZORPAY_COMPANY_NAME = process.env.RAZORPAY_COMPANY_NAME || "EduTrackX";
const RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || "";

app.use(
  express.json({
    limit: "5mb",
    verify: (req, _res, buffer) => {
      req.rawBody = buffer;
    },
  })
);

function buildSchemaInstruction(schema) {
  return `Return only valid JSON that matches this schema exactly:\n${JSON.stringify(schema, null, 2)}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeModelCandidates() {
  return [MODEL_NAME, ...FALLBACK_MODEL_NAMES].filter((value, index, array) => value && array.indexOf(value) === index);
}

function getGeminiStatusCode(error) {
  const status = Number(error?.status || error?.response?.status || error?.cause?.status || 0);
  return Number.isFinite(status) ? status : 0;
}

function isRetryableGeminiError(error) {
  const status = getGeminiStatusCode(error);
  const message = String(error?.message || "").toLowerCase();

  return (
    status === 429 ||
    status === 503 ||
    status >= 500 ||
    message.includes("high demand") ||
    message.includes("service unavailable") ||
    message.includes("temporarily unavailable")
  );
}

function getGeminiErrorResponse(error, fallbackMessage) {
  const retryable = isRetryableGeminiError(error);
  return {
    status: retryable ? 503 : getGeminiStatusCode(error) || 500,
    message: retryable
      ? "AI service is temporarily busy. Please try again in a few seconds."
      : error?.message || fallbackMessage,
  };
}

function stripCodeFences(text) {
  return text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function createModel({ modelName = MODEL_NAME, systemPrompt, generationConfig = {} } = {}) {
  return genAI.getGenerativeModel({
    model: modelName,
    ...(systemPrompt ? { systemInstruction: systemPrompt } : {}),
    generationConfig: {
      temperature: 0.2,
      ...generationConfig,
    },
  });
}

async function getResponseText(result) {
  const response = await result.response;
  return response.text();
}

async function generateGeminiContent({ prompt, systemPrompt, generationConfig = {}, inlineData }) {
  const parts = [
    {
      text: prompt,
    },
    ...(inlineData ? [inlineData] : []),
  ];

  let lastError = null;

  for (const modelName of normalizeModelCandidates()) {
    const model = createModel({
      modelName,
      systemPrompt,
      generationConfig,
    });

    for (let attempt = 1; attempt <= GEMINI_MAX_ATTEMPTS; attempt += 1) {
      try {
        return await model.generateContent(parts);
      } catch (error) {
        lastError = error;
        if (!isRetryableGeminiError(error) || attempt === GEMINI_MAX_ATTEMPTS) {
          break;
        }

        await sleep(GEMINI_RETRY_DELAY_MS * attempt);
      }
    }
  }

  throw lastError || new Error("Gemini request failed.");
}

async function createStructuredResponse({ prompt, schema, systemPrompt, inlineData }) {
  const result = await generateGeminiContent({
    prompt: `${prompt}\n\n${buildSchemaInstruction(schema)}`,
    systemPrompt,
    generationConfig: {
      responseMimeType: "application/json",
    },
    inlineData,
  });
  const rawText = stripCodeFences(await getResponseText(result));

  if (!rawText) {
    throw new Error("Gemini returned an empty structured response.");
  }

  return JSON.parse(rawText);
}

async function createTextResponse({ prompt, systemPrompt }) {
  const result = await generateGeminiContent({
    prompt,
    systemPrompt,
    generationConfig: { temperature: 0.4 },
  });

  return (await getResponseText(result)).trim();
}

function buildInlineData(file) {
  return {
    inlineData: {
      mimeType: file.mimetype || "application/octet-stream",
      data: file.buffer.toString("base64"),
    },
  };
}

function isRazorpayConfigured() {
  return Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);
}

function isRazorpayWebhookConfigured() {
  return Boolean(RAZORPAY_WEBHOOK_SECRET);
}

function buildRazorpayAuthHeader() {
  const encoded = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString("base64");
  return `Basic ${encoded}`;
}

async function parseProviderResponse(response) {
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const description =
      payload?.error?.description ||
      payload?.error?.reason ||
      payload?.message ||
      "Payment provider request failed.";
    throw new Error(description);
  }

  return payload;
}

async function getRazorpayResource(path) {
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: "GET",
    headers: {
      Authorization: buildRazorpayAuthHeader(),
      "Content-Type": "application/json",
    },
  });

  return parseProviderResponse(response);
}

function verifyRazorpayWebhookSignature(rawBody, signature) {
  if (!RAZORPAY_WEBHOOK_SECRET) {
    throw new Error("Razorpay webhook secret is not configured.");
  }

  if (!rawBody || !signature) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac("sha256", RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");

  if (expectedSignature.length !== signature.length) {
    return false;
  }

  return crypto.timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(signature));
}

app.get("/api/ai/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/", (_req, res) => {
  const frontendUrl = String(process.env.FRONTEND_URL || "").trim();
  if (frontendUrl) {
    return res.redirect(302, frontendUrl);
  }

  res.status(200).json({
    ok: true,
    service: "EduTrackX AI server",
    message: "This server only handles API requests. Open the EduTrackX frontend in the Vite app or deployed site.",
    frontend: "http://localhost:5173",
    aiPort: port,
    routes: ["/api/ai/health", "/api/ai/structured", "/api/ai/text", "/api/ai/extract-file"],
  });
});

app.get("/api/payments/razorpay/config", (_req, res) => {
  res.json({
    enabled: isRazorpayConfigured(),
    keyId: isRazorpayConfigured() ? RAZORPAY_KEY_ID : "",
    provider: "razorpay",
    companyName: RAZORPAY_COMPANY_NAME,
    webhookEnabled: isRazorpayWebhookConfigured(),
  });
});

app.get("/api/integrations/status", (_req, res) => {
  res.json(getIntegrationStatus());
});

app.post("/api/integrations/deliver", async (req, res) => {
  try {
    const result = await deliverMessage({
      channel: req.body?.channel,
      to: req.body?.to,
      title: req.body?.title,
      message: req.body?.message,
      html: req.body?.html,
    });

    return res.json({
      delivered: result.status === "sent" || result.status === "queued" || result.status === "accepted",
      ...result,
    });
  } catch (error) {
    console.error("Integration delivery error:", error);
    return res.status(500).json({ error: error.message || "Could not deliver integration message." });
  }
});

app.post("/api/integrations/erp-sync", async (req, res) => {
  try {
    const result = await syncErpSis({ payload: req.body?.payload });
    return res.json(result);
  } catch (error) {
    console.error("ERP/SIS sync error:", error);
    return res.status(500).json({ error: error.message || "Could not sync ERP/SIS data." });
  }
});

app.post("/api/integrations/attendance-capture", async (req, res) => {
  try {
    const event = normalizeDeviceCaptureEvent(req.body || {});
    const persistence = await persistAttendanceCaptureEvent(event);
    return res.json({
      accepted: true,
      event,
      ...persistence,
    });
  } catch (error) {
    console.error("Device attendance capture error:", error);
    return res.status(400).json({ error: error.message || "Could not accept attendance capture event." });
  }
});

app.get("/api/live-classes/automation", async (req, res) => {
  try {
    if (!shouldAllowAutomationRequest(req)) {
      return res.status(401).json({ error: "Unauthorized live-class automation request." });
    }

    const result = await runLiveClassAutomation({ now: new Date() });
    return res.json({
      ...result,
      secured: Boolean(String(process.env.CRON_SECRET || "").trim()),
    });
  } catch (error) {
    console.error("Live class automation error:", error);
    return res.status(500).json({ error: error.message || "Could not run live-class automation." });
  }
});

app.post("/api/payments/razorpay/order", async (req, res) => {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        error: "Razorpay is not configured on the server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to enable online payments.",
      });
    }

    const amount = Number(req.body?.amount);
    const currency = String(req.body?.currency || "INR").trim().toUpperCase();
    const receipt = String(req.body?.receipt || `fee-${Date.now()}`).trim();
    const notes = req.body?.notes && typeof req.body.notes === "object" ? req.body.notes : {};

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: "A valid amount is required to create an online payment order." });
    }

    const orderResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: buildRazorpayAuthHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(amount * 100),
        currency,
        receipt,
        notes,
      }),
    });

    const order = await parseProviderResponse(orderResponse);
    return res.json({
      order,
      provider: "razorpay",
      companyName: RAZORPAY_COMPANY_NAME,
    });
  } catch (error) {
    console.error("Razorpay order creation error:", error);
    return res.status(500).json({ error: error.message || "Could not create Razorpay order." });
  }
});

app.post("/api/payments/razorpay/verify", async (req, res) => {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        error: "Razorpay is not configured on the server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to enable verification.",
      });
    }

    const razorpayOrderId = String(req.body?.razorpay_order_id || "").trim();
    const razorpayPaymentId = String(req.body?.razorpay_payment_id || "").trim();
    const razorpaySignature = String(req.body?.razorpay_signature || "").trim();

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return res.status(400).json({ error: "Razorpay payment verification requires order, payment, and signature values." });
    }

    const expectedSignature = crypto
      .createHmac("sha256", RAZORPAY_KEY_SECRET)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest("hex");

    if (expectedSignature !== razorpaySignature) {
      return res.status(400).json({ error: "Razorpay signature verification failed." });
    }

    const payment = await getRazorpayResource(`/payments/${razorpayPaymentId}`);

    if (payment.order_id !== razorpayOrderId) {
      return res.status(400).json({ error: "Razorpay payment does not belong to the verified order." });
    }

    if (!(payment.captured || payment.status === "captured")) {
      return res.status(409).json({
        error: "Razorpay payment is verified but not captured yet. Check payment capture settings or wait for webhook confirmation.",
        paymentStatus: payment.status,
      });
    }

    return res.json({
      verified: true,
      provider: "razorpay",
      payment: {
        order_id: razorpayOrderId,
        payment_id: razorpayPaymentId,
        signature: razorpaySignature,
        amount: payment.amount,
        currency: payment.currency,
        method: payment.method,
        status: payment.status,
        captured: Boolean(payment.captured),
        email: payment.email || "",
        contact: payment.contact || "",
      },
    });
  } catch (error) {
    console.error("Razorpay verification error:", error);
    return res.status(500).json({ error: error.message || "Could not verify Razorpay payment." });
  }
});

app.post("/api/payments/razorpay/webhook", (req, res) => {
  try {
    if (!isRazorpayWebhookConfigured()) {
      return res.status(503).json({
        error: "Razorpay webhook secret is not configured. Add RAZORPAY_WEBHOOK_SECRET to enable webhook verification.",
      });
    }

    const signature = req.get("x-razorpay-signature") || "";
    const verified = verifyRazorpayWebhookSignature(req.rawBody, signature);

    if (!verified) {
      return res.status(400).json({ error: "Razorpay webhook signature verification failed." });
    }

    const eventName = String(req.body?.event || "");
    const payment = req.body?.payload?.payment?.entity || null;
    const order = req.body?.payload?.order?.entity || null;
    const orderId = payment?.order_id || order?.id || "";
    const invoiceId = payment?.notes?.invoice_id || order?.notes?.invoice_id || "";

    console.info("Razorpay webhook verified", {
      event: eventName,
      order_id: orderId,
      payment_id: payment?.id || "",
      invoice_id: invoiceId,
      status: payment?.status || order?.status || "",
    });

    // In a production database-backed setup, persist this event and reconcile the matching invoice here.
    return res.json({
      received: true,
      verified: true,
      provider: "razorpay",
      event: eventName,
      order_id: orderId,
      payment_id: payment?.id || "",
      invoice_id: invoiceId,
    });
  } catch (error) {
    console.error("Razorpay webhook error:", error);
    return res.status(500).json({ error: error.message || "Could not process Razorpay webhook." });
  }
});

app.post("/api/ai/structured", async (req, res) => {
  try {
    const { prompt, schema, systemPrompt } = req.body;

    if (!prompt || !schema) {
      return res.status(400).json({ error: "Both prompt and schema are required." });
    }

    const result = await createStructuredResponse({ prompt, schema, systemPrompt });
    return res.json({ result });
  } catch (error) {
    console.error("Structured AI error:", error);
    const response = getGeminiErrorResponse(error, "Structured AI request failed.");
    return res.status(response.status).json({ error: response.message });
  }
});

app.post("/api/ai/text", async (req, res) => {
  try {
    const { prompt, systemPrompt } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required." });
    }

    const result = await createTextResponse({ prompt, systemPrompt });
    return res.json({ result });
  } catch (error) {
    console.error("Text AI error:", error);
    const response = getGeminiErrorResponse(error, "Text AI request failed.");
    return res.status(response.status).json({ error: response.message });
  }
});

app.post("/api/ai/extract-file", upload.single("file"), async (req, res) => {
  try {
    const file = req.file;
    const prompt = req.body.prompt;
    const schema = JSON.parse(req.body.schema || "{}");
    const systemPrompt = req.body.systemPrompt;

    if (!file) {
      return res.status(400).json({ error: "A file is required." });
    }

    if (!prompt || !schema) {
      return res.status(400).json({ error: "Prompt and schema are required." });
    }

    const result = await createStructuredResponse({
      prompt,
      schema,
      systemPrompt,
      inlineData: buildInlineData(file),
    });

    return res.json({ result, status: "success", output: result });
  } catch (error) {
    console.error("File extraction error:", error);
    const response = getGeminiErrorResponse(error, "File extraction failed.");
    return res.status(response.status).json({ error: response.message });
  }
});

app.listen(port, () => {
  console.log(`AI server listening on http://localhost:${port}`);
});
