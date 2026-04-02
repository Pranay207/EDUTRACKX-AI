import {
  createStructuredResponse,
  readJsonBody,
  sendBadRequest,
  sendError,
  sendMethodNotAllowed,
  sendOk,
} from "../_lib/ai.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendMethodNotAllowed(res);
  }

  try {
    const { prompt, schema, systemPrompt } = await readJsonBody(req);

    if (!prompt || !schema) {
      return sendBadRequest(res, "Both prompt and schema are required.");
    }

    const result = await createStructuredResponse({ prompt, schema, systemPrompt });
    return sendOk(res, { result });
  } catch (error) {
    return sendError(res, error, "Structured AI request failed.");
  }
}
