import {
  createRazorpayOrder,
  getRazorpayPublicConfig,
  getRazorpayResource,
  isRazorpayConfigured,
  isRazorpayWebhookConfigured,
  methodNotAllowed,
  readJsonBody,
  sendJson,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from "../../server/lib/razorpayApi.js";

export const config = {
  api: {
    bodyParser: false,
  },
};

function getAction(req) {
  const url = new URL(req.url || "/", "http://localhost");
  return String(url.searchParams.get("action") || "").trim().toLowerCase();
}

export default async function handler(req, res) {
  const action = getAction(req);

  if (req.method === "GET") {
    if (action === "config") {
      return sendJson(res, 200, getRazorpayPublicConfig());
    }

    return methodNotAllowed(res, "POST");
  }

  if (req.method !== "POST") {
    return methodNotAllowed(res, "POST");
  }

  try {
    if (action === "order") {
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
    }

    if (action === "verify") {
      if (!isRazorpayConfigured()) {
        return sendJson(res, 503, {
          error: "Razorpay is not configured on the server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
        });
      }

      const { body } = await readJsonBody(req);
      const razorpayOrderId = String(body?.razorpay_order_id || "").trim();
      const razorpayPaymentId = String(body?.razorpay_payment_id || "").trim();
      const razorpaySignature = String(body?.razorpay_signature || "").trim();

      if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        return sendJson(res, 400, {
          error: "Razorpay payment verification requires order, payment, and signature values.",
        });
      }

      if (
        !verifyCheckoutSignature({
          orderId: razorpayOrderId,
          paymentId: razorpayPaymentId,
          signature: razorpaySignature,
        })
      ) {
        return sendJson(res, 400, { error: "Razorpay signature verification failed." });
      }

      const payment = await getRazorpayResource(`/payments/${razorpayPaymentId}`);

      if (payment.order_id !== razorpayOrderId) {
        return sendJson(res, 400, { error: "Razorpay payment does not belong to the verified order." });
      }

      if (!(payment.captured || payment.status === "captured")) {
        return sendJson(res, 409, {
          error: "Razorpay payment is verified but not captured yet. Check payment capture settings or wait for webhook confirmation.",
          paymentStatus: payment.status,
        });
      }

      return sendJson(res, 200, {
        verified: true,
        provider: "razorpay",
        payment: {
          order_id: razorpayOrderId,
          payment_id: razorpayPaymentId,
          signature: razorpaySignature,
          amount: payment.amount,
          currency: payment.currency,
          method: payment.method,
          status: payment.status,
          captured: Boolean(payment.captured),
          email: payment.email || "",
          contact: payment.contact || "",
        },
      });
    }

    if (action === "webhook") {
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

      return sendJson(res, 200, {
        received: true,
        verified: true,
        provider: "razorpay",
        event: eventName,
        order_id: orderId,
        payment_id: payment?.id || "",
        invoice_id: invoiceId,
      });
    }

    return sendJson(res, 400, { error: "Unknown Razorpay action." });
  } catch (error) {
    console.error("Vercel Razorpay action error:", error);
    return sendJson(res, 500, { error: error.message || "Could not complete the Razorpay action." });
  }
}
