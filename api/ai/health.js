import { sendMethodNotAllowed, sendOk } from "../_lib/ai.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return sendMethodNotAllowed(res);
  }

  return sendOk(res, { ok: true });
}
