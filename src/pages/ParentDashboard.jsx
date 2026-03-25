import React from "react";
import { AlertTriangle, BookOpen, Clock3, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import StatsCard from "@/components/dashboard/StatsCard";
import { useAuth } from "@/lib/AuthContext";
import {
  calculateAttendanceCounts,
  buildParentChildSnapshot,
  calculateAttendancePercentage,
  calculateAveragePercentage,
  getGradePoint,
  getRiskStatus,
  useAcademicEntities,
} from "@/lib/portalData";

export default function ParentDashboard() {
  const { user } = useAuth();
  const academic = useAcademicEntities();
  const child = buildParentChildSnapshot({ user, ...academic });
  const attendancePercentage = calculateAttendancePercentage(child.childAttendance);
  const attendanceCounts = calculateAttendanceCounts(child.childAttendance);
  const averageMarks = calculateAveragePercentage(child.childMarks);
  const weeklyStudyHours = Math.floor(
    child.childStudySessions
      .filter((session) => {
        const sessionDate = new Date(session.date || session.created_date || "");
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        return sessionDate >= sevenDaysAgo;
      })
      .reduce((sum, session) => sum + (session.duration_minutes || 0), 0) / 60
  );
  const activeAlerts = child.childAlerts.filter((alert) => !alert.is_dismissed);
  const assignmentsDue = child.childAssignments.filter((assignment) => assignment.status !== "completed");
  const lowAttendanceSubjects = child.childSubjects
    .map((subject) => {
      const subjectAttendance = child.childAttendance.filter((record) => String(record.subject_id) === String(subject.id));
      const percentage = calculateAttendancePercentage(subjectAttendance);

      if (percentage === null || percentage >= 75) {
        return null;
      }

      return {
        id: subject.id,
        name: subject.name,
        percentage,
      };
    })
    .filter(Boolean);
  const urgentBanners = [
    ...activeAlerts.map((alert) => ({
      id: alert.id,
      title: alert.title || "Risk alert",
      body: alert.message || "A new academic risk alert needs attention.",
      severity: alert.severity || "high",
    })),
    ...lowAttendanceSubjects.map((subject) => ({
      id: `attendance-${subject.id}`,
      title: "Low attendance warning",
      body: `${subject.name} attendance is ${subject.percentage.toFixed(1)}%.`,
      severity: subject.percentage < 60 ? "critical" : "medium",
    })),
  ].slice(0, 4);

  if (!child.linked) {
    return (
      <Card className="border-dashed border-slate-300 bg-white/80 p-12 text-center">
        <CardTitle className="mb-3 text-2xl">Parent Dashboard</CardTitle>
        <p className="text-slate-600">
          No child is linked to this parent account yet. Add `child_email` to the parent account metadata to connect a
          student profile.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
          Parent Dashboard
        </h1>
        <p className="mt-1 text-slate-600">A read-only overview of your child's academic progress and risk alerts.</p>
      </div>

      {urgentBanners.length > 0 ? (
        <div className="space-y-3">
          {urgentBanners.map((banner) => (
            <Alert
              key={banner.id}
              className={
                banner.severity === "critical"
                  ? "border-red-200 bg-red-50"
                  : "border-amber-200 bg-amber-50"
              }
            >
              <AlertTriangle
                className={banner.severity === "critical" ? "h-4 w-4 text-red-600" : "h-4 w-4 text-amber-600"}
              />
              <AlertTitle>{banner.title}</AlertTitle>
              <AlertDescription>{banner.body}</AlertDescription>
            </Alert>
          ))}
        </div>
      ) : null}

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Child Overview</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div>
            <p className="text-sm text-slate-500">Child Name</p>
            <p className="font-semibold text-slate-900">{child.childName}</p>
          </div>
          <div>
            <p className="text-sm text-slate-500">Class / Term</p>
            <p className="font-semibold text-slate-900">{child.childClassLabel}</p>
          </div>
          <div>
            <p className="text-sm text-slate-500">Roll Number</p>
            <p className="font-semibold text-slate-900">{user?.child_roll_number || "Not set"}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          title="Attendance"
          value={`${attendancePercentage?.toFixed(1) || "0.0"}%`}
          subtitle={`${getRiskStatus(attendancePercentage, averageMarks)} - ${attendanceCounts.present}/${attendanceCounts.total || 0} present`}
          icon={BookOpen}
          color="from-emerald-500 to-teal-600"
        />
        <StatsCard
          title="Current GPA"
          value={getGradePoint(averageMarks)?.toFixed(1) || "N/A"}
          subtitle={`${averageMarks?.toFixed(1) || "0.0"}% average`}
          icon={FileText}
          color="from-blue-500 to-indigo-600"
        />
        <StatsCard
          title="Study Hours"
          value={weeklyStudyHours}
          subtitle="This week"
          icon={Clock3}
          color="from-purple-500 to-indigo-600"
        />
        <StatsCard
          title="Assignments Due"
          value={assignmentsDue.length}
          subtitle={`${child.childSubjects.length} subjects enrolled`}
          icon={AlertTriangle}
          color="from-amber-500 to-orange-600"
        />
      </div>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Quick Stats</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Subjects Enrolled</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{child.childSubjects.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Assignments Due</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{assignmentsDue.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Current Status</p>
            <div className="mt-2">
              <Badge
                className={
                  (attendancePercentage ?? 0) >= 75 && (averageMarks ?? 0) >= 50
                    ? "bg-emerald-100 text-emerald-700"
                    : (attendancePercentage ?? 0) >= 60 && (averageMarks ?? 0) >= 40
                      ? "bg-amber-100 text-amber-700"
                      : "bg-red-100 text-red-700"
                }
              >
                {getRiskStatus(attendancePercentage, averageMarks)}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
