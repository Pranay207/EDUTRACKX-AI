import {
  deliverMessage,
  getIntegrationStatus,
  methodNotAllowed,
  normalizeDeviceCaptureEvent,
  persistAttendanceCaptureEvent,
  readJsonBody,
  sendJson,
  syncErpSis,
} from "../server/lib/integrationsApi.js";

function getAction(req) {
  const url = new URL(req.url || "/", "http://localhost");
  return String(url.searchParams.get("action") || "").trim().toLowerCase();
}

export default async function handler(req, res) {
  const action = getAction(req);

  if (req.method === "GET") {
    if (action === "status") {
      return sendJson(res, 200, getIntegrationStatus());
    }

    return methodNotAllowed(res, "POST");
  }

  if (req.method !== "POST") {
    return methodNotAllowed(res, "POST");
  }

  try {
    const { body } = await readJsonBody(req);

    if (action === "deliver") {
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
    }

    if (action === "erp-sync") {
      const result = await syncErpSis({ payload: body?.payload });
      return sendJson(res, 200, result);
    }

    if (action === "attendance-capture") {
      const event = normalizeDeviceCaptureEvent(body);
      const persistence = await persistAttendanceCaptureEvent(event);

      return sendJson(res, 200, {
        accepted: true,
        event,
        ...persistence,
      });
    }

    return sendJson(res, 400, { error: "Unknown integration action." });
  } catch (error) {
    console.error("Integration action error:", error);
    const statusCode = action === "attendance-capture" ? 400 : 500;
    return sendJson(res, statusCode, { error: error.message || "Could not complete the integration action." });
  }
}
