import {
  buildInlineData,
  createStructuredResponse,
  readMultipartForm,
  sendBadRequest,
  sendError,
  sendMethodNotAllowed,
  sendOk,
} from "../_lib/ai.js";

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendMethodNotAllowed(res);
  }

  try {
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
  } catch (error) {
    return sendError(res, error, "File extraction failed.");
  }
}
