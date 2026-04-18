import {
  getRazorpayResource,
  isRazorpayConfigured,
  methodNotAllowed,
  readJsonBody,
  sendJson,
  verifyCheckoutSignature,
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
  } catch (error) {
    console.error("Vercel Razorpay verification error:", error);
    return sendJson(res, 500, { error: error.message || "Could not verify Razorpay payment." });
  }
}
