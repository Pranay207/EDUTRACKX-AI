import {
  buildInlineData,
  createStructuredResponse,
  createTextResponse,
  readJsonBody,
  readMultipartForm,
  sendBadRequest,
  sendError,
  sendMethodNotAllowed,
  sendOk,
} from "../server/lib/aiApi.js";

export const config = {
  api: {
    bodyParser: false,
  },
};

function getAction(req) {
  const url = new URL(req.url || "/", "http://localhost");
  return String(url.searchParams.get("action") || "").trim().toLowerCase();
}

export default async function handler(req, res) {
  const action = getAction(req);

  if (req.method === "GET") {
    if (action === "health") {
      return sendOk(res, { ok: true });
    }

    return sendMethodNotAllowed(res, "POST");
  }

  if (req.method !== "POST") {
    return sendMethodNotAllowed(res, "POST");
  }

  try {
    if (action === "structured") {
      const { prompt, schema, systemPrompt } = await readJsonBody(req);

      if (!prompt || !schema) {
        return sendBadRequest(res, "Both prompt and schema are required.");
      }

      const result = await createStructuredResponse({ prompt, schema, systemPrompt });
      return sendOk(res, { result });
    }

    if (action === "text") {
      const { prompt, systemPrompt } = await readJsonBody(req);

      if (!prompt) {
        return sendBadRequest(res, "Prompt is required.");
      }

      const result = await createTextResponse({ prompt, systemPrompt });
      return sendOk(res, { result });
    }

    if (action === "extract-file") {
      const { files, fields } = await readMultipartForm(req);
      const file = files.file;
      const prompt = fields.prompt;
      const schema = JSON.parse(fields.schema || "{}");
      const systemPrompt = fields.systemPrompt;

      if (!file) {
        return sendBadRequest(res, "A file is required.");
      }

      if (!prompt || !schema) {
        return sendBadRequest(res, "Prompt and schema are required.");
      }

      const result = await createStructuredResponse({
        prompt,
        schema,
        systemPrompt,
        inlineData: buildInlineData(file),
      });

      return sendOk(res, { result, status: "success", output: result });
    }

    return sendBadRequest(res, "Unknown AI action.");
  } catch (error) {
    return sendError(res, error, "AI request failed.");
  }
}
