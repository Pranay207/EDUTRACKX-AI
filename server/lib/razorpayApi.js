import crypto from "node:crypto";

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || "";
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "";
const RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || "";
const RAZORPAY_COMPANY_NAME = process.env.RAZORPAY_COMPANY_NAME || "EduTrackX";

export function isRazorpayConfigured() {
  return Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);
}

export function isRazorpayWebhookConfigured() {
  return Boolean(RAZORPAY_WEBHOOK_SECRET);
}

export function getRazorpayPublicConfig() {
  return {
    enabled: isRazorpayConfigured(),
    keyId: isRazorpayConfigured() ? RAZORPAY_KEY_ID : "",
    provider: "razorpay",
    companyName: RAZORPAY_COMPANY_NAME,
    webhookEnabled: isRazorpayWebhookConfigured(),
  };
}

export function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

export function methodNotAllowed(res, allowed = "POST") {
  res.setHeader("Allow", allowed);
  return sendJson(res, 405, { error: `Method not allowed. Use ${allowed}.` });
}

export async function readRawBody(req) {
  if (req.body) {
    if (Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === "string") return Buffer.from(req.body);
    return Buffer.from(JSON.stringify(req.body));
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return Buffer.concat(chunks);
}

export async function readJsonBody(req) {
  const rawBody = await readRawBody(req);
  if (!rawBody.length) {
    return { rawBody, body: {} };
  }

  return {
    rawBody,
    body: JSON.parse(rawBody.toString("utf8")),
  };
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

export async function createRazorpayOrder({ amount, currency = "INR", receipt, notes = {} }) {
  if (!isRazorpayConfigured()) {
    throw new Error("Razorpay is not configured on the server.");
  }

  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: buildRazorpayAuthHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: Math.round(Number(amount) * 100),
      currency,
      receipt,
      notes,
    }),
  });

  return parseProviderResponse(response);
}

export async function getRazorpayResource(path) {
  if (!isRazorpayConfigured()) {
    throw new Error("Razorpay is not configured on the server.");
  }

  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: "GET",
    headers: {
      Authorization: buildRazorpayAuthHeader(),
      "Content-Type": "application/json",
    },
  });

  return parseProviderResponse(response);
}

export function verifyCheckoutSignature({ orderId, paymentId, signature }) {
  const expectedSignature = crypto
    .createHmac("sha256", RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  if (expectedSignature.length !== signature.length) {
    return false;
  }

  return crypto.timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(signature));
}

export function verifyWebhookSignature(rawBody, signature) {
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
