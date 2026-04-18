import {
  isRazorpayWebhookConfigured,
  methodNotAllowed,
  readJsonBody,
  sendJson,
  verifyWebhookSignature,
} from "../../_razorpay.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return methodNotAllowed(res, "POST");
  }

  try {
    if (!isRazorpayWebhookConfigured()) {
      return sendJson(res, 503, {
        error: "Razorpay webhook secret is not configured. Add RAZORPAY_WEBHOOK_SECRET.",
      });
    }

    const { rawBody, body } = await readJsonBody(req);
    const signature = req.headers["x-razorpay-signature"] || "";

    if (!verifyWebhookSignature(rawBody, String(signature))) {
      return sendJson(res, 400, { error: "Razorpay webhook signature verification failed." });
    }

    const eventName = String(body?.event || "");
    const payment = body?.payload?.payment?.entity || null;
    const order = body?.payload?.order?.entity || null;
    const orderId = payment?.order_id || order?.id || "";
    const invoiceId = payment?.notes?.invoice_id || order?.notes?.invoice_id || "";

    console.info("Vercel Razorpay webhook verified", {
      event: eventName,
      order_id: orderId,
      payment_id: payment?.id || "",
      invoice_id: invoiceId,
      status: payment?.status || order?.status || "",
    });

    // In a database-backed setup, persist this event and reconcile the matching invoice here.
    return sendJson(res, 200, {
      received: true,
      verified: true,
      provider: "razorpay",
      event: eventName,
      order_id: orderId,
      payment_id: payment?.id || "",
      invoice_id: invoiceId,
    });
  } catch (error) {
    console.error("Vercel Razorpay webhook error:", error);
    return sendJson(res, 500, { error: error.message || "Could not process Razorpay webhook." });
  }
}
