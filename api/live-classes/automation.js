import { methodNotAllowed, sendJson } from "../../server/lib/integrationsApi.js";
import { runLiveClassAutomation, shouldAllowAutomationRequest } from "../../server/lib/liveClassAutomation.js";

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    return methodNotAllowed(res, "GET");
  }

  try {
    if (!shouldAllowAutomationRequest(req)) {
      return sendJson(res, 401, { error: "Unauthorized live-class automation request." });
    }

    const result = await runLiveClassAutomation({ now: new Date() });
    return sendJson(res, 200, {
      ...result,
      secured: Boolean(String(process.env.CRON_SECRET || "").trim()),
    });
  } catch (error) {
    console.error("Live class automation error:", error);
    return sendJson(res, 500, { error: error.message || "Could not run live-class automation." });
  }
}
