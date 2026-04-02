import React from "react";
import { AlertTriangle, ArrowDownRight, BrainCircuit, Clock3, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

function getBadgeClass(riskLevel) {
  switch (riskLevel) {
    case "critical":
      return "bg-red-100 text-red-700";
    case "high":
      return "bg-orange-100 text-orange-700";
    case "medium":
      return "bg-amber-100 text-amber-700";
    default:
      return "bg-emerald-100 text-emerald-700";
  }
}

function getPanelIcon(riskLevel) {
  if (riskLevel === "critical") return ShieldAlert;
  if (riskLevel === "high") return AlertTriangle;
  return BrainCircuit;
}

export default function PredictiveFailurePanel({ profiles = [] }) {
  if (!profiles.length) return null;

  return (
    <Card className="border-red-100 bg-white/85 backdrop-blur-sm">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BrainCircuit className="h-5 w-5 text-rose-600" />
              Predictive Failure Detection
            </CardTitle>
            <p className="mt-1 text-sm text-slate-500">
              Danger scores blend marks, attendance, study-time trend, and upcoming exam pressure.
            </p>
          </div>
          <Badge className="bg-rose-100 text-rose-700">3-4 Week Window</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {profiles.slice(0, 4).map((profile) => {
          const Icon = getPanelIcon(profile.riskLevel);

          return (
            <div key={profile.subjectId} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Icon className="h-4 w-4 text-rose-600" />
                    <p className="font-semibold text-slate-900">{profile.subject.name}</p>
                    <Badge className={getBadgeClass(profile.riskLevel)}>
                      {profile.riskLevel.toUpperCase()} RISK
                    </Badge>
                    {profile.nextExam ? (
                      <Badge variant="outline" className="bg-slate-50">
                        {profile.nextExam.daysUntil}d to {profile.nextExam.title}
                      </Badge>
                    ) : null}
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-4">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs uppercase tracking-wide text-slate-500">Danger score</p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">{Math.round(profile.dangerScore)}/100</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs uppercase tracking-wide text-slate-500">Predicted final</p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">{profile.predictedFinal.toFixed(1)}%</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs uppercase tracking-wide text-slate-500">Attendance</p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">
                        {profile.attendancePercentage !== null ? `${profile.attendancePercentage.toFixed(1)}%` : "N/A"}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs uppercase tracking-wide text-slate-500">Study load</p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">{profile.totalStudyHours.toFixed(1)}h</p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="mb-2 flex items-center justify-between text-sm text-slate-600">
                      <span>Failure likelihood</span>
                      <span>{Math.round(profile.failLikelihood)}%</span>
                    </div>
                    <Progress value={profile.failLikelihood} className="h-3" />
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {profile.dangerReasons.map((reason) => (
                      <Badge key={reason} variant="outline" className="bg-white text-slate-600">
                        {reason}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="w-full rounded-2xl bg-rose-50 p-4 lg:max-w-xs">
                  <p className="text-sm font-semibold text-rose-900">What is driving the score</p>
                  <div className="mt-3 space-y-2 text-sm text-rose-900">
                    <div className="flex items-center justify-between">
                      <span>Marks pressure</span>
                      <span>{Math.round(profile.dangerBreakdown.marks)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Attendance pressure</span>
                      <span>{Math.round(profile.dangerBreakdown.attendance)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Study deficit</span>
                      <span>{Math.round(profile.dangerBreakdown.studyLoad)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Trend drop</span>
                      <span>{Math.round(profile.dangerBreakdown.trend)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Exam pressure</span>
                      <span>{Math.round(profile.dangerBreakdown.examPressure)}</span>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 rounded-xl border border-rose-100 bg-white p-3 text-sm text-slate-700">
                    <div className="flex items-center gap-2">
                      <Clock3 className="h-4 w-4 text-rose-600" />
                      <span>
                        {profile.nextExam
                          ? `Focus revision before ${profile.nextExam.due_date}.`
                          : "No exam date detected yet, but risk signals are active."}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <ArrowDownRight className="h-4 w-4 text-rose-600" />
                      <span>
                        {profile.markTrend < 0
                          ? `Recent marks are down ${Math.abs(profile.markTrend).toFixed(1)} points.`
                          : "Marks trend is stable or improving."}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
