import {
  methodNotAllowed,
  normalizeDeviceCaptureEvent,
  persistAttendanceCaptureEvent,
  readJsonBody,
  sendJson,
} from "../_integrations.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return methodNotAllowed(res, "POST");
  }

  try {
    const { body } = await readJsonBody(req);
    const event = normalizeDeviceCaptureEvent(body);
    const persistence = await persistAttendanceCaptureEvent(event);

    return sendJson(res, 200, {
      accepted: true,
      event,
      ...persistence,
    });
  } catch (error) {
    console.error("Device attendance capture error:", error);
    return sendJson(res, 400, { error: error.message || "Could not accept attendance capture event." });
  }
}
