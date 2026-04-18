import { deliverMessage, methodNotAllowed, readJsonBody, sendJson } from "../_integrations.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return methodNotAllowed(res, "POST");
  }

  try {
    const { body } = await readJsonBody(req);
    const result = await deliverMessage({
      channel: body?.channel,
      to: body?.to,
      title: body?.title,
      message: body?.message,
      html: body?.html,
    });

    return sendJson(res, 200, {
      delivered: result.status === "sent" || result.status === "queued" || result.status === "accepted",
      ...result,
    });
  } catch (error) {
    console.error("Integration delivery error:", error);
    return sendJson(res, 500, { error: error.message || "Could not deliver integration message." });
  }
}
