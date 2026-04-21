import { useEffect, useState } from "react";
import { supabaseApi } from "@/api";
import { getOfflineQueueCount, subscribeOfflineQueue } from "@/lib/offlineSync";

const PWA_STATUS_EVENT = "edutrackx:pwa-status";
const PWA_CACHE_PREFIX = "edutrackx-";

let deferredInstallPrompt = null;
let serviceWorkerRegistration = null;
let pwaRegistered = false;

function isStandaloneMode() {
  if (typeof window === "undefined") {
    return false;
  }

  return Boolean(
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.navigator?.standalone
  );
}

function emitPwaStatus() {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(new CustomEvent(PWA_STATUS_EVENT));
}

export async function clearPwaArtifacts() {
  if (typeof window === "undefined") {
    return;
  }

  if ("serviceWorker" in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
    } catch (error) {
      console.warn("Failed to clear service worker registrations:", error);
    }
  }

  if ("caches" in window) {
    try {
      const cacheKeys = await caches.keys();
      await Promise.all(cacheKeys.filter((key) => key.startsWith(PWA_CACHE_PREFIX)).map((key) => caches.delete(key)));
    } catch (error) {
      console.warn("Failed to clear PWA caches:", error);
    }
  }

  deferredInstallPrompt = null;
  serviceWorkerRegistration = null;
  emitPwaStatus();
}

export function registerPwaFeatures() {
  if (typeof window === "undefined" || pwaRegistered) {
    return;
  }

  pwaRegistered = true;

  if (import.meta.env.DEV) {
    clearPwaArtifacts().catch((error) => {
      console.warn("Failed to reset development PWA state:", error);
    });
    return;
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    emitPwaStatus();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    emitPwaStatus();
  });

  window.addEventListener("online", () => {
    supabaseApi.offline.sync().catch(() => {});
    emitPwaStatus();
  });

  window.addEventListener("offline", emitPwaStatus);

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", async () => {
      try {
        serviceWorkerRegistration = await navigator.serviceWorker.register("/sw.js");
        emitPwaStatus();
      } catch (error) {
        console.error("Service worker registration failed:", error);
      }
    });
  }

  supabaseApi.offline.sync().catch(() => {});
}

export async function promptPwaInstall() {
  if (!deferredInstallPrompt) {
    return false;
  }

  deferredInstallPrompt.prompt();
  const choice = await deferredInstallPrompt.userChoice?.catch(() => null);
  if (choice?.outcome === "accepted") {
    deferredInstallPrompt = null;
  }

  emitPwaStatus();
  return choice?.outcome === "accepted";
}

function getPwaSnapshot() {
  return {
    isOnline: typeof navigator === "undefined" ? true : navigator.onLine,
    canInstall: Boolean(deferredInstallPrompt),
    isInstalled: isStandaloneMode(),
    pendingSyncCount: getOfflineQueueCount(),
    serviceWorkerReady: Boolean(serviceWorkerRegistration),
  };
}

export function usePwaStatus() {
  const [snapshot, setSnapshot] = useState(getPwaSnapshot);

  useEffect(() => {
    const refresh = () => setSnapshot(getPwaSnapshot());

    const unsubscribeOfflineQueue = subscribeOfflineQueue(refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    window.addEventListener(PWA_STATUS_EVENT, refresh);
    window.addEventListener("focus", refresh);

    return () => {
      unsubscribeOfflineQueue();
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
      window.removeEventListener(PWA_STATUS_EVENT, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return snapshot;
}
