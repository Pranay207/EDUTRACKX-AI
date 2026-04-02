import React, { useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { Brain, Calendar, Clock3, Loader2, Sparkles, Target } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/lib/AuthContext";
import { buildSmartExamSchedule, buildSubjectRiskProfiles } from "@/lib/academicIntelligence";

const DEFAULT_CONFIG = {
  weekdayHours: 2,
  weekendHours: 4,
  weekdayStartTime: "18:00",
  weekendStartTime: "09:00",
  reminderEnabled: false,
};

function getStorageKey(email, suffix) {
  return `edutrackx_${suffix}_${email || "student"}`;
}

function loadStoredJson(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function AIStudyPlan({
  subjects,
  marks,
  studySessions,
  assignments,
  assignmentSubmissions,
}) {
  const { user } = useAuth();
  const storageEmail = user?.email || "student";
  const configKey = getStorageKey(storageEmail, "exam_scheduler_config");
  const planKey = getStorageKey(storageEmail, "exam_scheduler_plan");
  const timeoutsRef = useRef([]);

  const [config, setConfig] = useState(() => loadStoredJson(configKey, DEFAULT_CONFIG));
  const [plan, setPlan] = useState(() => loadStoredJson(planKey, null));
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState(null);

  const subjectProfiles = useMemo(
    () =>
      buildSubjectRiskProfiles({
        subjects,
        marks,
        attendance: [],
        studySessions,
        assignments,
        assignmentSubmissions,
      }),
    [assignmentSubmissions, assignments, marks, studySessions, subjects]
  );

  const examProfiles = subjectProfiles.filter((profile) => profile.nextExam);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(configKey, JSON.stringify(config));
  }, [config, configKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (plan) {
      window.localStorage.setItem(planKey, JSON.stringify(plan));
    } else {
      window.localStorage.removeItem(planKey);
    }
  }, [plan, planKey]);

  useEffect(() => {
    timeoutsRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId));
    timeoutsRef.current = [];

    if (!config.reminderEnabled || !plan || typeof window === "undefined" || !("Notification" in window)) {
      return undefined;
    }

    if (Notification.permission !== "granted") {
      return undefined;
    }

    const now = new Date();
    const todayKey = format(now, "yyyy-MM-dd");
    const todaysPlan = plan.dailyPlans?.find((day) => day.date === todayKey);
    if (!todaysPlan) return undefined;

    todaysPlan.sessions.forEach((session) => {
      const startLabel = String(session.time || "").split(" - ")[0];
      const start = new Date(`${todayKey} ${startLabel}`);
      if (Number.isNaN(start.getTime())) return;

      const reminderAt = start.getTime() - 15 * 60 * 1000;
      const delay = reminderAt - Date.now();
      if (delay <= 0) return;

      const timeoutId = window.setTimeout(() => {
        new Notification("Upcoming study block", {
          body: `${session.subject} starts at ${startLabel}. Focus: ${session.focus}`,
        });
      }, delay);

      timeoutsRef.current.push(timeoutId);
    });

    return () => {
      timeoutsRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId));
      timeoutsRef.current = [];
    };
  }, [config.reminderEnabled, plan]);

  const generatePlan = async () => {
    if (!examProfiles.length) {
      setError("No upcoming exams were detected in the next 30 days. Add exam-type assignments with due dates first.");
      return;
    }

    setLoading(true);
    setError(null);
    setStatusMessage("");

    try {
      const nextPlan = buildSmartExamSchedule({
        subjectProfiles: examProfiles,
        config,
        startDate: new Date(),
      });

      setPlan({
        ...nextPlan,
        generatedAt: new Date().toISOString(),
        reminderEnabled: config.reminderEnabled,
      });

      setStatusMessage("Smart exam timetable generated from your weakest subjects, available time, and exam dates.");
    } catch (generationError) {
      console.error("Error generating exam schedule:", generationError);
      setError("Failed to generate the exam revision timetable. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const enableReminders = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setError("Browser reminders are not supported here.");
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      setConfig((current) => ({ ...current, reminderEnabled: true }));
      setStatusMessage("Browser reminders are enabled. The planner will remind you before today's study blocks.");
    } else {
      setError("Notification permission was not granted.");
    }
  };

  return (
    <Card className="border-purple-200 bg-gradient-to-br from-purple-50 to-blue-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-2xl font-bold">
          <Brain className="h-6 w-6 text-purple-600" />
          Smart Exam Scheduler
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-2xl border border-purple-100 bg-white/80 p-5">
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-purple-600" />
              <p className="font-semibold text-slate-900">Planner Inputs</p>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Set your real available time and the scheduler will allocate revision around upcoming exams.
            </p>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="weekdayHours">Weekday study hours</Label>
                <Input
                  id="weekdayHours"
                  type="number"
                  min="1"
                  max="8"
                  step="0.5"
                  value={config.weekdayHours}
                  onChange={(event) => setConfig((current) => ({ ...current, weekdayHours: event.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="weekendHours">Weekend study hours</Label>
                <Input
                  id="weekendHours"
                  type="number"
                  min="1"
                  max="12"
                  step="0.5"
                  value={config.weekendHours}
                  onChange={(event) => setConfig((current) => ({ ...current, weekendHours: event.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="weekdayStartTime">Weekday start time</Label>
                <Input
                  id="weekdayStartTime"
                  type="time"
                  value={config.weekdayStartTime}
                  onChange={(event) => setConfig((current) => ({ ...current, weekdayStartTime: event.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="weekendStartTime">Weekend start time</Label>
                <Input
                  id="weekendStartTime"
                  type="time"
                  value={config.weekendStartTime}
                  onChange={(event) => setConfig((current) => ({ ...current, weekendStartTime: event.target.value }))}
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="font-medium text-slate-900">Reminder mode</p>
                <p className="text-sm text-slate-500">Send browser reminders 15 minutes before today's planned blocks.</p>
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  checked={Boolean(config.reminderEnabled)}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      enableReminders();
                    } else {
                      setConfig((current) => ({ ...current, reminderEnabled: false }));
                    }
                  }}
                />
                {!config.reminderEnabled ? (
                  <Button type="button" variant="outline" onClick={enableReminders}>
                    Enable
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Button
                type="button"
                onClick={generatePlan}
                disabled={loading}
                className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Calendar className="mr-2 h-4 w-4" />}
                Generate Revision Timetable
              </Button>
              <Button type="button" variant="outline" onClick={() => setPlan(null)} disabled={!plan || loading}>
                Clear Saved Plan
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-blue-100 bg-white/80 p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-blue-600" />
              <p className="font-semibold text-slate-900">Detected Exam Priorities</p>
            </div>
            <div className="mt-4 space-y-3">
              {examProfiles.length > 0 ? (
                examProfiles.map((profile) => (
                  <div key={profile.subjectId} className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-slate-900">{profile.subject.name}</p>
                      <Badge className="bg-rose-100 text-rose-700">{Math.round(profile.dangerScore)}/100 danger</Badge>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">
                      {profile.nextExam?.title} on {profile.nextExam?.due_date} with difficulty {profile.difficultyScore.toFixed(1)}/5
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                      <Badge variant="outline">{profile.nextExam?.daysUntil} days left</Badge>
                      <Badge variant="outline">
                        Avg marks {profile.averageMarks !== null ? `${profile.averageMarks.toFixed(1)}%` : "N/A"}
                      </Badge>
                      <Badge variant="outline">{profile.totalStudyHours.toFixed(1)}h studied</Badge>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                  <p className="font-semibold text-slate-900">No exam dates detected</p>
                  <p className="mt-2 text-sm text-slate-500">
                    Add assignments marked as quiz, test, exam, midterm, or final with due dates in the next 30 days.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {statusMessage ? (
          <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
            <AlertDescription>{statusMessage}</AlertDescription>
          </Alert>
        ) : null}

        {plan ? (
          <div className="space-y-6">
            <div className="rounded-2xl border border-purple-200 bg-gradient-to-r from-purple-100 to-blue-100 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-purple-700">Weekly Goal</p>
                  <p className="mt-1 text-lg font-semibold text-purple-950">{plan.weeklyGoal}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge className="bg-purple-200 text-purple-900">{plan.totalHoursRecommended} hours planned</Badge>
                  <Badge className="bg-blue-100 text-blue-800">
                    Generated {new Date(plan.generatedAt).toLocaleDateString()}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
              <Card className="border-slate-200 bg-white/80">
                <CardHeader>
                  <CardTitle className="text-lg">Revision Allocation</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {plan.prioritizedSubjects?.map((row) => (
                    <div key={row.subject} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-slate-900">{row.subject}</p>
                        <Badge className="bg-indigo-100 text-indigo-700">{row.recommendedHours}h planned</Badge>
                      </div>
                      <p className="mt-2 text-sm text-slate-600">
                        {row.examTitle} {row.daysUntil !== null ? `in ${row.daysUntil} days` : "upcoming soon"}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                        <Badge variant="outline">Danger {row.dangerScore}/100</Badge>
                        <Badge variant="outline">Difficulty {row.difficultyScore}/5</Badge>
                        {row.averageMarks !== null ? <Badge variant="outline">Avg {row.averageMarks}%</Badge> : null}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="space-y-4">
                {plan.dailyPlans?.map((day) => (
                  <Card key={day.date} className="border-slate-200 bg-white/80">
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <CardTitle className="text-lg">
                          {day.day} <span className="text-sm font-normal text-slate-500">({day.date})</span>
                        </CardTitle>
                        <Badge variant="outline" className="bg-slate-50">
                          <Clock3 className="mr-1 h-3 w-3" />
                          {(day.totalMinutes / 60).toFixed(1)}h
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {day.sessions.length > 0 ? (
                        day.sessions.map((session) => (
                          <div key={`${day.date}-${session.subject}-${session.sessionIndex}`} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="font-semibold text-slate-900">{session.subject}</p>
                                <p className="text-sm text-slate-500">{session.time}</p>
                              </div>
                              <Badge
                                className={
                                  session.priority === "high"
                                    ? "bg-red-100 text-red-700"
                                    : session.priority === "medium"
                                      ? "bg-amber-100 text-amber-700"
                                      : "bg-emerald-100 text-emerald-700"
                                }
                              >
                                {session.priority} priority
                              </Badge>
                            </div>
                            <p className="mt-2 text-sm text-slate-600">{session.focus}</p>
                            <p className="mt-2 text-xs uppercase tracking-wide text-slate-500">
                              {session.duration} minutes
                            </p>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
                          Light day or recovery block. Keep this open for catch-up or rest.
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            <Card className="border-blue-200 bg-white/80">
              <CardHeader>
                <CardTitle className="text-lg">Scheduler Tips</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {plan.tips?.map((tip) => (
                  <div key={tip} className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                    {tip}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
