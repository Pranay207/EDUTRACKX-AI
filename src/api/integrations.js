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
    body: JSON.stringify(body || {}),
  });

  return parseApiResponse(response, fallbackError);
}

export async function getIntegrationStatus() {
  return getJson("/api/integrations/status", "Could not load integration status.");
}

export async function deliverMessage({ channel, to, title, message, html }) {
  return postJson(
    "/api/integrations/deliver",
    { channel, to, title, message, html },
    "Could not deliver the message through this integration."
  );
}

export async function syncErpSis({ payload } = {}) {
  return postJson("/api/integrations/erp-sync", { payload }, "Could not sync ERP/SIS data.");
}

export async function captureAttendanceDeviceEvent(payload) {
  return postJson(
    "/api/integrations/attendance-capture",
    payload,
    "Could not submit device attendance capture."
  );
}
