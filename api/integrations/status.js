import { getIntegrationStatus, methodNotAllowed, sendJson } from "../_integrations.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return methodNotAllowed(res, "GET");
  }

  return sendJson(res, 200, getIntegrationStatus());
}
