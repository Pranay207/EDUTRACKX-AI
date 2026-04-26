import React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  Clock3,
  FileText,
  MessageSquareShare,
  ShieldAlert,
  Sparkles,
  Target,
  Video,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import StatsCard from "@/components/dashboard/StatsCard";
import { entities } from "@/api";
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
import {
  buildVirtualClassroomUrl,
  filterLiveClassesForRole,
  getUpcomingLiveClass,
  hasRecording,
  formatLiveClassDateTime,
  getLiveClassCountdownLabel,
  getLiveClassRuntimeStatus,
  sortLiveClassesByStart,
} from "@/lib/liveClasses";
import {
  buildParentActionList,
  buildParentExamReadiness,
  buildParentFriendlySummary,
} from "@/lib/parentIntelligence";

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
  const examReadiness = buildParentExamReadiness(child);
  const parentActions = buildParentActionList({ child, examReadiness });
  const parentSummary = buildParentFriendlySummary({
    child,
    averageMarks,
    attendancePercentage,
    examReadiness,
  });
  const { data: parentMessages = [] } = useQuery({
    queryKey: ["parent-communication-log"],
    queryFn: () => entities.ParentCommunicationLog.list("-created_date"),
    initialData: [],
  });
  const { data: liveClasses = [] } = useQuery({
    queryKey: ["live-classes"],
    queryFn: () => entities.LiveClass.list("-created_date"),
    initialData: [],
  });
  const { data: classAttendance = [] } = useQuery({
    queryKey: ["class-attendance"],
    queryFn: () => entities.ClassAttendance.list("-created_date"),
    initialData: [],
  });
  const communicationHistory = parentMessages.filter(
    (message) =>
      String(message.parent_email || "").toLowerCase() === String(user?.email || "").toLowerCase() ||
      String(message.student_email || "").toLowerCase() === String(child.childEmail || "").toLowerCase()
  );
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
  const parentLiveClasses = sortLiveClassesByStart(
    filterLiveClassesForRole({
      liveClasses,
      role: "parent",
      user,
      subjects: academic.subjects,
      enrollments: academic.enrollments,
    })
  );
  const upcomingLiveClass = getUpcomingLiveClass(parentLiveClasses, new Date());
  const onlineClassHistory = parentLiveClasses
    .map((liveClass) => {
      const attendanceEntry = classAttendance.find(
        (entry) =>
          String(entry.class_id || "") === String(liveClass.id || "") &&
          String(entry.student_email || "").toLowerCase() === String(child.childEmail || "").toLowerCase()
      );

      return {
        id: liveClass.id,
        topic: liveClass.topic || liveClass.subject_name || "Online class",
        subject: liveClass.subject_name || "Subject",
        status: String(attendanceEntry?.status || "pending").toLowerCase(),
        recordingAvailable: hasRecording(liveClass),
      };
    })
    .slice(-5)
    .reverse();
  const completedOnlineClassHistory = onlineClassHistory.filter((item) => item.status !== "pending");
  const onlineAttendanceRate = completedOnlineClassHistory.length
    ? Math.round(
        (completedOnlineClassHistory.filter((item) => item.status === "present" || item.status === "late").length /
          completedOnlineClassHistory.length) *
          100
      )
    : null;
  const recordingCount = parentLiveClasses.filter((liveClass) => hasRecording(liveClass)).length;
  const nextClassLabel = upcomingLiveClass ? getLiveClassCountdownLabel(upcomingLiveClass, new Date()) : "No live class scheduled";
  const nextClassStatus = upcomingLiveClass ? getLiveClassRuntimeStatus(upcomingLiveClass, new Date()) : "scheduled";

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

      {upcomingLiveClass ? (
        <Card className="overflow-hidden border-slate-200/80 bg-white/90 shadow-[0_22px_70px_rgba(15,23,42,0.08)] backdrop-blur-sm">
          <CardContent className="grid gap-6 p-6 xl:grid-cols-[1.1fr_0.9fr] xl:items-center">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-2 text-indigo-700">
                <Sparkles className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-[0.28em]">Parent class tracker</span>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">Read-only live class view</p>
                <h2 className="mt-3 max-w-2xl text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
                  See the class, attendance, and recording without entering the teaching room.
                </h2>
                <p className="mt-4 max-w-2xl text-base leading-8 text-slate-600">
                  EduTrackX keeps the parent experience focused on monitoring. Your child joins from the student portal, while you follow the schedule, status, and recording from here.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button asChild className="rounded-full bg-slate-950 px-5 py-3 text-white hover:bg-slate-800">
                  <Link to={buildVirtualClassroomUrl(upcomingLiveClass)}>Open class tracker</Link>
                </Button>
                <Button asChild variant="outline" className="rounded-full border-slate-200 bg-white px-5 py-3 text-slate-700 hover:bg-slate-50">
                  <Link to={buildVirtualClassroomUrl(upcomingLiveClass)}>View session details</Link>
                </Button>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-[1.25rem] border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Next class</p>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{nextClassLabel}</p>
                  <p className="text-xs text-slate-500">{upcomingLiveClass.subject_name || "Subject"} - {formatLiveClassDateTime(upcomingLiveClass)}</p>
                </div>
                <div className="rounded-[1.25rem] border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Recording</p>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{recordingCount > 0 ? "Available sessions" : "No recording yet"}</p>
                  <p className="text-xs text-slate-500">{recordingCount} classes have recordings ready</p>
                </div>
                <div className="rounded-[1.25rem] border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Attendance</p>
                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    {onlineAttendanceRate === null ? "Waiting for class" : `${onlineAttendanceRate}% online attendance`}
                  </p>
                  <p className="text-xs text-slate-500">Recorded from live class participation</p>
                </div>
              </div>
            </div>

            <div className="rounded-[2rem] border border-slate-800 bg-slate-950 p-5 text-white shadow-[0_18px_50px_rgba(15,23,42,0.22)]">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/35">Upcoming session</p>
                  <h3 className="mt-2 text-2xl font-black leading-tight">{upcomingLiveClass.topic || upcomingLiveClass.subject_name || "Online class"}</h3>
                  <p className="mt-2 text-sm leading-7 text-white/60">
                    {upcomingLiveClass.subject_name || "Subject"} - {formatLiveClassDateTime(upcomingLiveClass)}
                  </p>
                </div>
                <Badge className="border-0 bg-white/10 text-white">{nextClassStatus}</Badge>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <CalendarDays className="h-4 w-4 text-cyan-300" />
                  <p className="mt-3 text-xs uppercase tracking-[0.24em] text-white/35">Date</p>
                  <p className="mt-1 text-sm font-semibold text-white">{upcomingLiveClass.scheduled_date || "Not set"}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <Video className="h-4 w-4 text-emerald-300" />
                  <p className="mt-3 text-xs uppercase tracking-[0.24em] text-white/35">Mode</p>
                  <p className="mt-1 text-sm font-semibold text-white">Read-only parent view</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <Clock3 className="h-4 w-4 text-fuchsia-300" />
                  <p className="mt-3 text-xs uppercase tracking-[0.24em] text-white/35">Time</p>
                  <p className="mt-1 text-sm font-semibold text-white">{nextClassLabel}</p>
                </div>
              </div>

              <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/35">Parent note</p>
                <p className="mt-2 text-sm leading-7 text-white/68">
                  This view keeps the classroom private. Teachers control the live room, students join from their portal, and parents only review the schedule, attendance, and recording.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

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

      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-600" />
              Parent-Friendly AI Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-blue-50 to-indigo-50 p-5">
              <p className="leading-7 text-slate-700">{parentSummary}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-amber-600" />
              Suggested Parent Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {parentActions.length > 0 ? (
              parentActions.map((action) => (
                <div key={action.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{action.title}</p>
                      <p className="mt-2 text-sm text-slate-600">{action.body}</p>
                    </div>
                    <Badge className={action.priority === "high" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}>
                      {action.priority}
                    </Badge>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No urgent parent action is needed right now.</p>
            )}
          </CardContent>
        </Card>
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

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Online Class History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {onlineClassHistory.length > 0 ? (
            onlineClassHistory.map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{item.topic}</p>
                    <p className="text-sm text-slate-500">{item.subject}</p>
                  </div>
                  <div className="flex gap-2">
                    <Badge
                      className={
                        item.status === "present"
                          ? "bg-emerald-100 text-emerald-700"
                          : item.status === "late"
                            ? "bg-amber-100 text-amber-700"
                            : item.status === "absent"
                              ? "bg-red-100 text-red-700"
                              : "bg-slate-100 text-slate-700"
                      }
                    >
                      {item.status}
                    </Badge>
                    <Badge className={item.recordingAvailable ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-700"}>
                      {item.recordingAvailable ? "Recording ready" : "No recording"}
                    </Badge>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">No online class attendance has been recorded for your child yet.</p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-rose-600" />
              Exam Readiness
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {examReadiness.length > 0 ? (
              examReadiness.map((item) => (
                <div key={item.exam.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{item.exam.title}</p>
                      <p className="text-sm text-slate-500">{item.exam.due_date} • {item.exam.daysUntil} days left</p>
                    </div>
                    <Badge
                      className={
                        item.level === "ready"
                          ? "bg-emerald-100 text-emerald-700"
                          : item.level === "watch"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-red-100 text-red-700"
                      }
                    >
                      {item.readinessScore.toFixed(0)}%
                    </Badge>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-3 text-sm text-slate-600">
                    <div>Marks: {item.averageMarks?.toFixed(1) ?? "N/A"}%</div>
                    <div>Attendance: {item.attendance?.toFixed(1) ?? "N/A"}%</div>
                    <div>Study hours: {item.weeklyStudyHours.toFixed(1)}h</div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No upcoming exam-type assignments are visible yet.</p>
            )}
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquareShare className="h-5 w-5 text-blue-600" />
              Teacher Communication History
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {communicationHistory.length > 0 ? (
              communicationHistory.slice(0, 6).map((message) => (
                <div key={message.id} className="rounded-xl border border-slate-200 p-4">
                  <p className="font-semibold text-slate-900">{message.subject_name || "Teacher update"}</p>
                  <p className="mt-2 text-sm text-slate-600">{message.message}</p>
                  <p className="mt-2 text-xs text-slate-400">
                    {new Date(message.created_date || Date.now()).toLocaleString()}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No teacher-parent communication history is available yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
