import { methodNotAllowed, readJsonBody, sendJson, syncErpSis } from "../_integrations.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return methodNotAllowed(res, "POST");
  }

  try {
    const { body } = await readJsonBody(req);
    const result = await syncErpSis({ payload: body?.payload });
    return sendJson(res, 200, result);
  } catch (error) {
    console.error("ERP/SIS sync error:", error);
    return sendJson(res, 500, { error: error.message || "Could not sync ERP/SIS data." });
  }
}
