import {
  createRazorpayOrder,
  isRazorpayConfigured,
  methodNotAllowed,
  readJsonBody,
  sendJson,
} from "../../_razorpay.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return methodNotAllowed(res, "POST");
  }

  try {
    if (!isRazorpayConfigured()) {
      return sendJson(res, 503, {
        error: "Razorpay is not configured on the server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
      });
    }

    const { body } = await readJsonBody(req);
    const amount = Number(body?.amount);
    const currency = String(body?.currency || "INR").trim().toUpperCase();
    const receipt = String(body?.receipt || `fee-${Date.now()}`).trim();
    const notes = body?.notes && typeof body.notes === "object" ? body.notes : {};

    if (!Number.isFinite(amount) || amount <= 0) {
      return sendJson(res, 400, { error: "A valid amount is required to create an online payment order." });
    }

    const order = await createRazorpayOrder({ amount, currency, receipt, notes });
    return sendJson(res, 200, { order, provider: "razorpay" });
  } catch (error) {
    console.error("Vercel Razorpay order creation error:", error);
    return sendJson(res, 500, { error: error.message || "Could not create Razorpay order." });
  }
}
