import {
  createTextResponse,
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
    const { prompt, systemPrompt } = await readJsonBody(req);

    if (!prompt) {
      return sendBadRequest(res, "Prompt is required.");
    }

    const result = await createTextResponse({ prompt, systemPrompt });
    return sendOk(res, { result });
  } catch (error) {
    return sendError(res, error, "Text AI request failed.");
  }
}
