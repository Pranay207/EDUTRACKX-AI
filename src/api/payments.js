const JSON_HEADERS = {
  "Content-Type": "application/json",
};

function parseErrorMessage(payload, fallback) {
  return payload?.error || payload?.message || fallback;
}

async function parseApiResponse(response, fallbackError) {
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(parseErrorMessage(payload, fallbackError));
  }

  return payload;
}

async function getJson(path, fallbackError) {
  const response = await fetch(path, {
    method: "GET",
    headers: JSON_HEADERS,
  });

  return parseApiResponse(response, fallbackError);
}

async function postJson(path, body, fallbackError) {
  const response = await fetch(path, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  });

  return parseApiResponse(response, fallbackError);
}

export async function getRazorpayConfig() {
  return getJson("/api/payments/razorpay/config", "Could not load Razorpay configuration.");
}

export async function createRazorpayOrder({ amount, currency = "INR", receipt, notes }) {
  const payload = await postJson(
    "/api/payments/razorpay/order",
    { amount, currency, receipt, notes },
    "Could not create Razorpay order."
  );

  return payload.order;
}

export async function verifyRazorpayPayment(paymentPayload) {
  return postJson(
    "/api/payments/razorpay/verify",
    paymentPayload,
    "Could not verify Razorpay payment."
  );
}

export async function loadRazorpayCheckoutScript() {
  if (typeof window === "undefined") {
    return false;
  }

  if (window.Razorpay) {
    return true;
  }

  const existing = document.querySelector('script[data-edutrackx-razorpay="true"]');
  if (existing) {
    return new Promise((resolve) => {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
    });
  }

  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.edutrackxRazorpay = "true";
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}
