import "dotenv/config";
import express from "express";
import multer from "multer";
import { GoogleGenerativeAI } from "@google/generative-ai";

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const port = Number(process.env.AI_SERVER_PORT || 8787);

if (!process.env.GEMINI_API_KEY) {
  console.warn("GEMINI_API_KEY is not set. AI endpoints will fail until you provide it.");
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-2.5-flash";

app.use(express.json({ limit: "5mb" }));

function buildSchemaInstruction(schema) {
  return `Return only valid JSON that matches this schema exactly:\n${JSON.stringify(schema, null, 2)}`;
}

function stripCodeFences(text) {
  return text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function createModel(systemPrompt, generationConfig = {}) {
  return genAI.getGenerativeModel({
    model: MODEL_NAME,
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

async function createStructuredResponse({ prompt, schema, systemPrompt, inlineData }) {
  const model = createModel(systemPrompt, {
    responseMimeType: "application/json",
  });

  const parts = [
    {
      text: `${prompt}\n\n${buildSchemaInstruction(schema)}`,
    },
    ...(inlineData ? [inlineData] : []),
  ];

  const result = await model.generateContent(parts);
  const rawText = stripCodeFences(await getResponseText(result));

  if (!rawText) {
    throw new Error("Gemini returned an empty structured response.");
  }

  return JSON.parse(rawText);
}

async function createTextResponse({ prompt, systemPrompt }) {
  const model = createModel(systemPrompt, { temperature: 0.4 });
  const result = await model.generateContent(prompt);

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

app.get("/api/ai/health", (_req, res) => {
  res.json({ ok: true });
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
    return res.status(500).json({ error: error.message || "Structured AI request failed." });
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
    return res.status(500).json({ error: error.message || "Text AI request failed." });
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
    return res.status(500).json({ error: error.message || "File extraction failed." });
  }
});

app.listen(port, () => {
  console.log(`AI server listening on http://localhost:${port}`);
});
