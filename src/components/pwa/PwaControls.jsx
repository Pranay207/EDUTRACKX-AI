import React, { useState } from "react";
import { Download, RefreshCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabaseApi } from "@/api";
import { promptPwaInstall, usePwaStatus } from "@/lib/pwa";

export default function PwaControls() {
  const { isOnline, canInstall, isInstalled, pendingSyncCount, serviceWorkerReady } = usePwaStatus();
  const [isSyncing, setIsSyncing] = useState(false);
  const installLabel = isInstalled ? "App Installed" : "Install App";
  const installHint = isInstalled
    ? "EduTrackX is already installed on this device."
    : canInstall
      ? "Install EduTrackX for a faster app-like experience."
      : "Install becomes available when the deployed app meets browser PWA requirements.";

  async function handleInstall() {
    await promptPwaInstall();
  }

  async function handleSync() {
    try {
      setIsSyncing(true);
      await supabaseApi.offline.sync();
    } finally {
      setIsSyncing(false);
    }
  }

  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        {!isOnline ? (
          <Badge className="bg-amber-100 text-amber-700">
            <WifiOff className="mr-1 h-3 w-3" />
            Offline Mode
          </Badge>
        ) : null}
        {pendingSyncCount > 0 ? (
          <Badge className="bg-blue-100 text-blue-700">{pendingSyncCount} pending sync</Badge>
        ) : null}
        {isInstalled || serviceWorkerReady ? (
          <Badge className="bg-emerald-100 text-emerald-700">Ready offline</Badge>
        ) : null}
      </div>

      <p className="mt-3 text-xs leading-5 text-slate-500">
        Install EduTrackX for a full-screen mobile experience and keep recent data available even when the network drops.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={handleInstall} disabled={!canInstall || isInstalled}>
          <Download className="mr-2 h-4 w-4" />
          {installLabel}
        </Button>
        {isOnline && pendingSyncCount > 0 ? (
          <Button type="button" size="sm" variant="outline" onClick={handleSync} disabled={isSyncing}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} />
            {isSyncing ? "Syncing" : "Sync Now"}
          </Button>
        ) : null}
      </div>
      <p className="mt-2 text-[11px] leading-5 text-slate-500">{installHint}</p>
    </div>
  );
}
