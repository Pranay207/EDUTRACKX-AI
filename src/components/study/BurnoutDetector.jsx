import React, { useMemo } from "react";
import { addDays, format, subDays } from "date-fns";
import { AlertTriangle, BatteryWarning, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getBurnoutSnapshot(studySessions = []) {
  const today = new Date();
  const sevenDayStart = subDays(today, 6);
  const fourteenDayStart = subDays(today, 13);

  const last7Days = studySessions.filter((session) => {
    const dateValue = new Date(session.date || session.created_date || "");
    return !Number.isNaN(dateValue.getTime()) && dateValue >= sevenDayStart;
  });

  const previous7Days = studySessions.filter((session) => {
    const dateValue = new Date(session.date || session.created_date || "");
    return !Number.isNaN(dateValue.getTime()) && dateValue >= fourteenDayStart && dateValue < sevenDayStart;
  });

  const currentMinutes = last7Days.reduce((sum, session) => sum + toNumber(session.duration_minutes), 0);
  const previousMinutes = previous7Days.reduce((sum, session) => sum + toNumber(session.duration_minutes), 0);

  const currentFocusSessions = last7Days.filter((session) => session.focus_score !== null && session.focus_score !== undefined);
  const previousFocusSessions = previous7Days.filter((session) => session.focus_score !== null && session.focus_score !== undefined);

  const currentFocus = currentFocusSessions.length
    ? currentFocusSessions.reduce((sum, session) => sum + toNumber(session.focus_score), 0) / currentFocusSessions.length
    : null;
  const previousFocus = previousFocusSessions.length
    ? previousFocusSessions.reduce((sum, session) => sum + toNumber(session.focus_score), 0) / previousFocusSessions.length
    : null;

  const daysWithStudy = new Set(
    last7Days.map((session) => String(session.date || "").slice(0, 10)).filter(Boolean)
  );

  const dailyMinutes = Array.from({ length: 7 }, (_, index) => {
    const day = format(addDays(sevenDayStart, index), "yyyy-MM-dd");
    const minutes = last7Days
      .filter((session) => String(session.date || "").slice(0, 10) === day)
      .reduce((sum, session) => sum + toNumber(session.duration_minutes), 0);

    return { day, minutes };
  });

  const zeroStudyDays = dailyMinutes.filter((entry) => entry.minutes === 0).length;
  const heavyDays = dailyMinutes.filter((entry) => entry.minutes >= 180).length;
  const currentHours = currentMinutes / 60;
  const previousHours = previousMinutes / 60;

  let score = 0;
  const signals = [];

  if (currentHours >= 18) {
    score += 40;
    signals.push("Very high study load in the last 7 days");
  } else if (currentHours >= 12) {
    score += 25;
    signals.push("High study load in the last 7 days");
  }

  if (heavyDays >= 4) {
    score += 20;
    signals.push("Too many heavy study days without enough recovery");
  } else if (heavyDays >= 2) {
    score += 10;
    signals.push("Several intense study days detected");
  }

  if (zeroStudyDays === 0) {
    score += 20;
    signals.push("No real recovery day in the last week");
  } else if (zeroStudyDays === 1) {
    score += 10;
    signals.push("Only one recovery day in the last week");
  }

  if (currentFocus !== null && previousFocus !== null && previousFocus - currentFocus >= 1.5) {
    score += 20;
    signals.push("Focus score is dropping noticeably");
  } else if (currentFocus !== null && currentFocus <= 5.5) {
    score += 15;
    signals.push("Average focus has been low recently");
  }

  if (previousHours > 0 && currentHours > previousHours * 1.4) {
    score += 10;
    signals.push("Workload jumped sharply compared to the previous week");
  }

  const normalizedScore = Math.min(100, score);

  let level = "low";
  if (normalizedScore >= 70) level = "high";
  else if (normalizedScore >= 40) level = "medium";

  const recommendations =
    level === "high"
      ? [
          "Schedule one light or rest day in the next 48 hours.",
          "Reduce long sessions and split them into shorter focused blocks.",
          "Prioritize weakest subjects only and defer lower-priority revision.",
        ]
      : level === "medium"
        ? [
            "Balance heavy sessions with a lighter review block tomorrow.",
            "Add a short recovery gap after every intense study block.",
            "Watch focus score trends for the next 3 days.",
          ]
        : [
            "Your balance looks healthy right now.",
            "Keep one recovery day each week to stay consistent.",
            "Continue tracking focus and session length.",
          ];

  return {
    score: normalizedScore,
    level,
    currentHours,
    previousHours,
    currentFocus,
    previousFocus,
    heavyDays,
    zeroStudyDays,
    signals,
    recommendations,
  };
}

export default function BurnoutDetector({ studySessions = [] }) {
  const snapshot = useMemo(() => getBurnoutSnapshot(studySessions), [studySessions]);

  const badgeClass =
    snapshot.level === "high"
      ? "bg-red-100 text-red-700"
      : snapshot.level === "medium"
        ? "bg-amber-100 text-amber-700"
        : "bg-emerald-100 text-emerald-700";

  const Icon = snapshot.level === "high" ? ShieldAlert : snapshot.level === "medium" ? AlertTriangle : BatteryWarning;

  return (
    <Card className="bg-white/80 border-slate-200 backdrop-blur-sm">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Icon className="h-5 w-5 text-rose-600" />
              Burnout Detector
            </CardTitle>
            <CardDescription>Tracks study load versus recovery patterns so you do not silently burn out.</CardDescription>
          </div>
          <Badge className={badgeClass}>{snapshot.level.toUpperCase()} RISK</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium text-slate-700">Burnout score</p>
            <p className="text-sm font-semibold text-slate-900">{snapshot.score}/100</p>
          </div>
          <Progress value={snapshot.score} className="h-3" />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Last 7 days</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{snapshot.currentHours.toFixed(1)}h</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Prev 7 days</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{snapshot.previousHours.toFixed(1)}h</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Heavy days</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{snapshot.heavyDays}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Recovery days</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{snapshot.zeroStudyDays}</p>
          </div>
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-900">Detected signals</p>
            <div className="space-y-2">
              {snapshot.signals.length > 0 ? (
                snapshot.signals.map((signal) => (
                  <div key={signal} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                    {signal}
                  </div>
                ))
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  No strong burnout signals right now.
                </div>
              )}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-slate-900">Recommended response</p>
            <div className="space-y-2">
              {snapshot.recommendations.map((recommendation) => (
                <div
                  key={recommendation}
                  className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-sm text-indigo-900"
                >
                  {recommendation}
                </div>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
