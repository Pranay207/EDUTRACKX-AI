import { GoogleGenerativeAI } from "@google/generative-ai";

const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const FALLBACK_MODEL_NAMES = String(process.env.GEMINI_MODEL_FALLBACKS || "")
  .split(",")
  .map((value) => String(value || "").trim())
  .filter(Boolean);
const GEMINI_MAX_ATTEMPTS = Math.max(1, Number(process.env.GEMINI_MAX_ATTEMPTS || 3));
const GEMINI_RETRY_DELAY_MS = Math.max(100, Number(process.env.GEMINI_RETRY_DELAY_MS || 800));

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  return new GoogleGenerativeAI(apiKey);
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

function buildSchemaInstruction(schema) {
  return `Return only valid JSON that matches this schema exactly:\n${JSON.stringify(schema, null, 2)}`;
}

function stripCodeFences(text) {
  return String(text || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function createModel({ modelName = MODEL_NAME, systemPrompt, generationConfig = {} } = {}) {
  const client = getClient();

  return client.getGenerativeModel({
    model: modelName,
    ...(systemPrompt ? { systemInstruction: systemPrompt } : {}),
    generationConfig: {
      temperature: 0.2,
      ...generationConfig,
    },
  });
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

async function getResponseText(result) {
  const response = await result.response;
  return response.text();
}

export async function createStructuredResponse({ prompt, schema, systemPrompt, inlineData }) {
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

export async function createTextResponse({ prompt, systemPrompt }) {
  const result = await generateGeminiContent({
    prompt,
    systemPrompt,
    generationConfig: { temperature: 0.4 },
  });

  return (await getResponseText(result)).trim();
}

function sendJson(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

export function sendMethodNotAllowed(res, allowed = "POST") {
  sendJson(res, 405, { error: `Method not allowed. Use ${allowed}.` });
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

export function sendError(res, error, fallbackMessage) {
  console.error(fallbackMessage, error);
  const response = getGeminiErrorResponse(error, fallbackMessage);
  sendJson(res, response.status, { error: response.message });
}

async function readRawBody(req) {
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
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return req.body;
  }

  const rawBody = await readRawBody(req);
  const text = rawBody.toString("utf8").trim();
  return text ? JSON.parse(text) : {};
}

function parsePartHeaders(headerBlock) {
  return headerBlock
    .split("\r\n")
    .filter(Boolean)
    .reduce((headers, line) => {
      const separatorIndex = line.indexOf(":");
      if (separatorIndex === -1) {
        return headers;
      }

      const name = line.slice(0, separatorIndex).trim().toLowerCase();
      const value = line.slice(separatorIndex + 1).trim();
      headers[name] = value;
      return headers;
    }, {});
}

function extractDispositionAttributes(disposition = "") {
  return disposition.split(";").reduce((attributes, piece) => {
    const [rawKey, rawValue] = piece.split("=");
    const key = rawKey?.trim()?.toLowerCase();

    if (!key || rawValue === undefined) {
      return attributes;
    }

    attributes[key] = rawValue.trim().replace(/^"|"$/g, "");
    return attributes;
  }, {});
}

export async function readMultipartForm(req) {
  const contentType = req.headers["content-type"] || "";
  const boundaryMatch = contentType.match(/boundary=(?:"([^\"]+)"|([^;]+))/i);

  if (!boundaryMatch) {
    throw new Error("Multipart boundary is missing.");
  }

  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const rawBody = await readRawBody(req);
  const bodyText = rawBody.toString("latin1");
  const form = { fields: {}, files: {} };

  for (const chunk of bodyText.split(`--${boundary}`)) {
    const trimmedChunk = chunk.trim();
    if (!trimmedChunk || trimmedChunk === "--") {
      continue;
    }

    const separatorIndex = chunk.indexOf("\r\n\r\n");
    if (separatorIndex === -1) {
      continue;
    }

    const headerBlock = chunk.slice(0, separatorIndex).trim();
    let contentBlock = chunk.slice(separatorIndex + 4);
    contentBlock = contentBlock.replace(/\r\n$/, "");

    const headers = parsePartHeaders(headerBlock);
    const disposition = headers["content-disposition"] || "";
    const attributes = extractDispositionAttributes(disposition);
    const fieldName = attributes.name;

    if (!fieldName) {
      continue;
    }

    if (attributes.filename) {
      const fileBuffer = Buffer.from(contentBlock, "latin1");
      form.files[fieldName] = {
        filename: attributes.filename,
        mimetype: headers["content-type"] || "application/octet-stream",
        buffer: fileBuffer,
      };
    } else {
      form.fields[fieldName] = contentBlock;
    }
  }

  return form;
}

export function buildInlineData(file) {
  return {
    inlineData: {
      mimeType: file.mimetype || "application/octet-stream",
      data: file.buffer.toString("base64"),
    },
  };
}

export function sendOk(res, body) {
  sendJson(res, 200, body);
}

export function sendBadRequest(res, message) {
  sendJson(res, 400, { error: message });
}
