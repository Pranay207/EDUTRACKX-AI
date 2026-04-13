const LOCAL_PROFILE_KEY = "edutrackx_profile";
const OFFLINE_QUEUE_PREFIX = "edutrackx_offline_queue_";
const OFFLINE_QUEUE_EVENT = "edutrackx:offline-queue-updated";

function hasStorage() {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

function safeParse(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

export function sanitizeOfflineOwnerKey(value, fallback = "guest-user") {
  const normalized = String(value || fallback).trim().toLowerCase();
  return normalized.replace(/[^a-z0-9_-]/g, "_");
}

export function getOfflineOwnerKeyFromProfile(profile = null) {
  if (!hasStorage()) {
    return "guest-user";
  }

  const storedProfile = profile || safeParse(window.localStorage.getItem(LOCAL_PROFILE_KEY), {});
  return sanitizeOfflineOwnerKey(storedProfile?.id || storedProfile?.email || storedProfile?.role, "guest-user");
}

export function getOfflineQueueKey(ownerKey = getOfflineOwnerKeyFromProfile()) {
  return `${OFFLINE_QUEUE_PREFIX}${sanitizeOfflineOwnerKey(ownerKey)}`;
}

export function readOfflineQueue(ownerKey = getOfflineOwnerKeyFromProfile()) {
  if (!hasStorage()) return [];
  return safeParse(window.localStorage.getItem(getOfflineQueueKey(ownerKey)), []);
}

export function writeOfflineQueue(ownerKey = getOfflineOwnerKeyFromProfile(), queue = []) {
  if (!hasStorage()) return;
  const normalizedOwnerKey = sanitizeOfflineOwnerKey(ownerKey);
  window.localStorage.setItem(getOfflineQueueKey(normalizedOwnerKey), JSON.stringify(queue));
  window.dispatchEvent(
    new CustomEvent(OFFLINE_QUEUE_EVENT, {
      detail: {
        ownerKey: normalizedOwnerKey,
        count: queue.length,
      },
    })
  );
}

export function getOfflineQueueCount(ownerKey = getOfflineOwnerKeyFromProfile()) {
  return readOfflineQueue(ownerKey).length;
}

export function subscribeOfflineQueue(listener) {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handleEvent = () => {
    listener();
  };

  window.addEventListener(OFFLINE_QUEUE_EVENT, handleEvent);
  window.addEventListener("storage", handleEvent);

  return () => {
    window.removeEventListener(OFFLINE_QUEUE_EVENT, handleEvent);
    window.removeEventListener("storage", handleEvent);
  };
}
