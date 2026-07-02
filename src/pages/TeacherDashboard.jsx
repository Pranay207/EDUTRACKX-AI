import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  AlertTriangle,
  BookOpen,
  PencilLine,
  CalendarCheck,
  Lightbulb,
  MessageSquareShare,
  NotebookPen,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { entities } from "@/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import StatsCard from "@/components/dashboard/StatsCard";
import UpcomingLiveClassBanner from "@/components/live-classes/UpcomingLiveClassBanner";
import { useAuth } from "@/lib/AuthContext";
import {
  buildClassAverageBySubject,
  buildTeacherStudentDirectory,
  filterTeacherSubjects,
  getTodayAttendanceSummary,
  normalizeId,
  useAcademicEntities,
} from "@/lib/portalData";
import { buildVirtualClassroomUrl, filterLiveClassesForRole, getUpcomingLiveClass } from "@/lib/liveClasses";
import {
  buildParentMessageDraft,
  buildClassPerformanceTimeline,
  buildRemedialGroups,
  buildStudentMomentum,
  buildTeacherActionQueue,
  buildTopicMasteryHeatmap,
  filterTeacherScopedMessages,
} from "@/lib/teacherIntelligence";

function getStatusBadgeClass(status) {
  if (status === "Critical") return "bg-red-100 text-red-700";
  if (status === "At Risk") return "bg-amber-100 text-amber-700";
  return "bg-emerald-100 text-emerald-700";
}

function getGroupColor(key) {
  switch (key) {
    case "foundation":
      return "bg-red-100 text-red-700";
    case "guided":
      return "bg-amber-100 text-amber-700";
    case "watchlist":
      return "bg-blue-100 text-blue-700";
    default:
      return "bg-emerald-100 text-emerald-700";
  }
}

function getMasteryColor(level) {
  switch (level) {
    case "weak":
      return "bg-red-100 text-red-700 border-red-200";
    case "watch":
      return "bg-amber-100 text-amber-700 border-amber-200";
    default:
      return "bg-emerald-100 text-emerald-700 border-emerald-200";
  }
}

export default function TeacherDashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { subjects, marks, attendance, assignments, enrollments, gradingResults, assignmentSubmissions } = useAcademicEntities();
  const [selectedStudentKey, setSelectedStudentKey] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [customParentMessage, setCustomParentMessage] = useState("");
  const [reflectionText, setReflectionText] = useState("");

  const teacherSubjects = filterTeacherSubjects(subjects, user);
  const teacherSubjectIds = teacherSubjects.map((subject) => normalizeId(subject.id));

  const students = useMemo(
    () =>
      buildTeacherStudentDirectory({
        subjects,
        teacherSubjects,
        enrollments,
        marks,
        attendance,
      }),
    [subjects, teacherSubjects, enrollments, marks, attendance]
  );

  const classAverages = buildClassAverageBySubject(
    teacherSubjects,
    marks.filter((mark) => teacherSubjectIds.includes(normalizeId(mark.subject_id)))
  );
  const atRiskStudents = students.filter((student) => student.status !== "On Track");
  const todayAttendance = getTodayAttendanceSummary(attendance, teacherSubjectIds);
  const recentActivity = [
    ...attendance
      .filter((record) => teacherSubjectIds.includes(normalizeId(record.subject_id)))
      .slice(0, 4)
      .map((record) => ({
        id: record.id,
        title: `Attendance marked for ${record.student_email || record.student_name || "student"}`,
        subtitle:
          teacherSubjects.find((subject) => normalizeId(subject.id) === normalizeId(record.subject_id))?.name ||
          "Unknown Subject",
        meta: record.date || record.created_date,
      })),
    ...gradingResults
      .filter((result) => teacherSubjectIds.includes(normalizeId(result.subject_id)))
      .slice(0, 4)
      .map((result) => ({
        id: result.id,
        title: `AI graded ${result.created_by || "a submission"}`,
        subtitle:
          teacherSubjects.find((subject) => normalizeId(subject.id) === normalizeId(result.subject_id))?.name ||
          "Unknown Subject",
        meta: result.grading_date || result.created_date,
      })),
  ]
    .sort((left, right) => String(right.meta || "").localeCompare(String(left.meta || "")))
    .slice(0, 6);

  const remedialGroups = buildRemedialGroups(students);
  const momentumRows = buildStudentMomentum(students);
  const topImprovers = momentumRows.filter((student) => student.label === "improving").slice(0, 4);
  const silentStrugglers = momentumRows
    .filter((student) => student.label !== "improving" && student.status !== "On Track")
    .sort((left, right) => (left.momentum ?? 0) - (right.momentum ?? 0))
    .slice(0, 4);
  const actionQueue = buildTeacherActionQueue(students).slice(0, 6);
  const selectedAction = actionQueue.find((row) => row.student.studentKey === selectedStudentKey) || actionQueue[0] || null;
  const topicMasteryRows = buildTopicMasteryHeatmap({
    gradingResults,
    teacherSubjectIds,
    subjects: teacherSubjects,
  }).slice(0, 12);
  const classPerformanceTimeline = buildClassPerformanceTimeline({
    teacherSubjects,
    marks,
    attendance,
    assignments,
    assignmentSubmissions,
  });

  const { data: parentMessages = [] } = useQuery({
    queryKey: ["parent-communication-log"],
    queryFn: () => entities.ParentCommunicationLog.list("-created_date"),
    initialData: [],
  });

  const { data: lessonReflections = [] } = useQuery({
    queryKey: ["lesson-reflections"],
    queryFn: () => entities.LessonReflection.list("-created_date"),
    initialData: [],
  });

  const { data: teacherInterventions = [] } = useQuery({
    queryKey: ["teacher-interventions"],
    queryFn: () => entities.TeacherIntervention.list("-created_date"),
    initialData: [],
  });
  const { data: liveClasses = [] } = useQuery({
    queryKey: ["live-classes"],
    queryFn: () => entities.LiveClass.list("-created_date"),
    initialData: [],
  });

  const sendParentMessageMutation = useMutation({
    mutationFn: (payload) => entities.ParentCommunicationLog.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parent-communication-log"] });
      setCustomParentMessage("");
      setParentEmail("");
    },
  });

  const saveReflectionMutation = useMutation({
    mutationFn: (payload) => entities.LessonReflection.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lesson-reflections"] });
      setReflectionText("");
    },
  });

  const queueInterventionMutation = useMutation({
    mutationFn: (payload) => entities.TeacherIntervention.create(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["teacher-interventions"] }),
  });

  const scopedParentMessages = filterTeacherScopedMessages(parentMessages, user?.email).slice(0, 6);
  const scopedReflections = lessonReflections
    .filter((row) => String(row.teacher_email || row.created_by || "").toLowerCase() === String(user?.email || "").toLowerCase())
    .slice(0, 5);
  const scopedInterventions = teacherInterventions
    .filter((row) => String(row.teacher_email || row.created_by || "").toLowerCase() === String(user?.email || "").toLowerCase())
    .slice(0, 6);
  const teacherLiveClasses = useMemo(
    () =>
      filterLiveClassesForRole({
        liveClasses,
        role: "teacher",
        user,
        subjects,
        enrollments,
      }),
    [liveClasses, user, subjects, enrollments]
  );
  const upcomingLiveClass = useMemo(
    () => getUpcomingLiveClass(teacherLiveClasses, new Date()),
    [teacherLiveClasses]
  );

  const parentDraft = selectedAction
    ? buildParentMessageDraft(selectedAction.student, parentEmail, selectedAction.topConcern)
    : null;
  const draftMessage = customParentMessage || parentDraft?.message || "";

  if (teacherSubjects.length === 0) {
    return (
      <Card className="border-dashed border-slate-300 bg-white/80 p-12 text-center">
        <CardTitle className="mb-3 text-2xl">Teacher Dashboard</CardTitle>
        <p className="text-slate-600">No subjects are linked to this teacher via `subject.teacher_email` yet.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-3xl font-bold text-transparent">
          Teacher Dashboard
        </h1>
        <p className="mt-1 text-slate-600">
          Intervention-ready overview with remedial groups, topic mastery, parent outreach, and class insight signals.
        </p>
      </div>

      {upcomingLiveClass ? (
        <UpcomingLiveClassBanner
          liveClass={upcomingLiveClass}
          title="Your next online class"
          description="Open the EduTrackX control room and start the class from one place."
          actionLabel="Open Control Room"
          actionUrl={buildVirtualClassroomUrl(upcomingLiveClass)}
        />
      ) : null}

      <Card className="border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50">
        <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-semibold text-slate-900">Need to correct attendance for a class?</p>
            <p className="text-sm text-slate-600">
              Open the attendance editor to update a subject roster for any selected day.
            </p>
          </div>
          <Button asChild>
            <Link to="/TeacherAttendance">
              <PencilLine className="mr-2 h-4 w-4" />
              Edit Attendance
            </Link>
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          title="Total Students"
          value={students.length}
          subtitle={`${teacherSubjects.length} subject${teacherSubjects.length === 1 ? "" : "s"}`}
          icon={Users}
          color="from-indigo-500 to-violet-600"
        />
        <StatsCard
          title="Class Avg Grade"
          value={`${(classAverages.reduce((sum, item) => sum + item.average, 0) / (classAverages.length || 1)).toFixed(1)}%`}
          subtitle="Across your subjects"
          icon={BookOpen}
          color="from-blue-500 to-indigo-600"
        />
        <StatsCard
          title="At-Risk Students"
          value={atRiskStudents.length}
          subtitle="Attendance < 75% or avg < 50%"
          icon={AlertTriangle}
          color="from-amber-500 to-orange-600"
        />
        <StatsCard
          title="Interventions Queued"
          value={scopedInterventions.length}
          subtitle={`${todayAttendance.total} attendance records today`}
          icon={ShieldAlert}
          color="from-emerald-500 to-teal-600"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Class Average by Subject</CardTitle>
          </CardHeader>
          <CardContent className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classAverages}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Bar dataKey="average" fill="#6366F1" radius={[10, 10, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Class Intervention Center</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {actionQueue.length > 0 ? (
              actionQueue.map((row) => (
                <div key={row.student.studentKey} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{row.student.studentName}</p>
                      <p className="text-sm text-slate-500">
                        {row.topConcern?.subject?.name || "General check-in"} • {row.student.status}
                      </p>
                    </div>
                    <Badge className={getStatusBadgeClass(row.student.status)}>{row.student.status}</Badge>
                  </div>
                  <p className="mt-3 text-sm text-slate-600">{row.recommendation}</p>
                  <div className="mt-3 flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedStudentKey(row.student.studentKey)}
                    >
                      Use in Parent Outreach
                    </Button>
                    <Button
                      size="sm"
                      onClick={() =>
                        queueInterventionMutation.mutate({
                          teacher_email: user?.email || "",
                          student_email: row.student.studentEmail || "",
                          student_name: row.student.studentName,
                          subject_name: row.topConcern?.subject?.name || "",
                          priority_score: row.priorityScore,
                          recommendation: row.recommendation,
                        })
                      }
                    >
                      Queue Action
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-600">No intervention targets detected yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Class Performance Timeline</CardTitle>
        </CardHeader>
        <CardContent className="h-[340px]">
          {classPerformanceTimeline.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={classPerformanceTimeline}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Line type="monotone" dataKey="averageMarks" stroke="#4F46E5" strokeWidth={3} name="Marks %" />
                <Line type="monotone" dataKey="attendanceRate" stroke="#059669" strokeWidth={3} name="Attendance %" />
                <Line
                  type="monotone"
                  dataKey="assignmentCompletion"
                  stroke="#EA580C"
                  strokeWidth={3}
                  name="Assignment completion %"
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              Weekly class trend will appear once marks, attendance, and assignment activity accumulate.
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Auto Remedial Grouping</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {remedialGroups.map((group) => (
              <div key={group.key} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-slate-900">{group.title}</p>
                  <Badge className={getGroupColor(group.key)}>{group.students.length}</Badge>
                </div>
                <p className="mt-2 text-sm text-slate-500">{group.description}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {group.students.length > 0 ? (
                    group.students.slice(0, 6).map((student) => (
                      <Badge key={student.studentKey} variant="outline" className="bg-white text-slate-600">
                        {student.studentName}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-slate-400">No students in this band</span>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Top Improvers and Silent Strugglers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                <p className="font-medium text-slate-900">Top Improvers</p>
              </div>
              <div className="space-y-2">
                {topImprovers.length > 0 ? (
                  topImprovers.map((student) => (
                    <div key={student.studentKey} className="rounded-xl border border-slate-200 p-3">
                      <p className="font-semibold text-slate-900">{student.studentName}</p>
                      <p className="text-sm text-slate-500">Momentum +{student.momentum.toFixed(1)} points</p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No strong improver trend yet.</p>
                )}
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-red-600" />
                <p className="font-medium text-slate-900">Silent Strugglers</p>
              </div>
              <div className="space-y-2">
                {silentStrugglers.length > 0 ? (
                  silentStrugglers.map((student) => (
                    <div key={student.studentKey} className="rounded-xl border border-slate-200 p-3">
                      <p className="font-semibold text-slate-900">{student.studentName}</p>
                      <p className="text-sm text-slate-500">
                        {student.status} • momentum {student.momentum.toFixed(1)} points
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No hidden decline signal detected right now.</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-amber-600" />
              Topic Mastery Heatmap
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {topicMasteryRows.length > 0 ? (
              topicMasteryRows.map((row) => (
                <div key={row.key} className={`rounded-xl border p-4 ${getMasteryColor(row.level)}`}>
                  <p className="font-semibold">{row.topic}</p>
                  <p className="text-sm opacity-80">{row.subjectName}</p>
                  <p className="mt-2 text-2xl font-bold">{row.averageScore.toFixed(1)}%</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-600">
                Topic mastery will appear once AI grading results contain topic performance data.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarCheck className="h-5 w-5 text-blue-600" />
              Attendance and Activity Signals
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-4">
              {[
                ["Present", todayAttendance.present, "text-emerald-600"],
                ["Absent", todayAttendance.absent, "text-red-600"],
                ["Late", todayAttendance.late, "text-amber-600"],
                ["Excused", todayAttendance.excused, "text-blue-600"],
              ].map(([label, value, color]) => (
                <div key={label} className="rounded-xl bg-slate-50 p-4 text-center">
                  <p className={`text-3xl font-bold ${color}`}>{value}</p>
                  <p className="mt-1 text-sm text-slate-500">{label}</p>
                </div>
              ))}
            </div>
            <div className="space-y-3">
              {recentActivity.length > 0 ? (
                recentActivity.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-200 p-4">
                    <p className="font-semibold text-slate-900">{item.title}</p>
                    <p className="text-sm text-slate-500">{item.subtitle}</p>
                    <p className="mt-1 text-xs text-slate-400">{item.meta || "Recent"}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-600">No recent teacher activity found yet.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquareShare className="h-5 w-5 text-indigo-600" />
              Parent Communication Panel
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="selectedStudent">Student</Label>
                <select
                  id="selectedStudent"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={selectedAction?.student.studentKey || ""}
                  onChange={(event) => setSelectedStudentKey(event.target.value)}
                >
                  <option value="">Select a student</option>
                  {actionQueue.map((row) => (
                    <option key={row.student.studentKey} value={row.student.studentKey}>
                      {row.student.studentName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="parentEmail">Parent email</Label>
                <Input
                  id="parentEmail"
                  value={parentEmail}
                  onChange={(event) => setParentEmail(event.target.value)}
                  placeholder="parent@example.com"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="parentMessage">Message draft</Label>
              <Textarea
                id="parentMessage"
                value={draftMessage}
                onChange={(event) => setCustomParentMessage(event.target.value)}
                rows={7}
                placeholder="Select a student to generate a parent update draft."
              />
            </div>
            <Button
              onClick={() =>
                sendParentMessageMutation.mutate({
                  teacher_email: user?.email || "",
                  student_name: selectedAction?.student.studentName || "",
                  student_email: selectedAction?.student.studentEmail || "",
                  parent_email: parentEmail,
                  message: draftMessage,
                  subject_name: selectedAction?.topConcern?.subject?.name || "",
                })
              }
              disabled={!selectedAction || !parentEmail || !draftMessage.trim() || sendParentMessageMutation.isPending}
            >
              Send to Communication Log
            </Button>
            <div className="space-y-2">
              {scopedParentMessages.length > 0 ? (
                scopedParentMessages.map((message) => (
                  <div key={message.id} className="rounded-xl border border-slate-200 p-3">
                    <p className="font-semibold text-slate-900">{message.student_name || "Parent update"}</p>
                    <p className="text-sm text-slate-500">{message.parent_email || "No parent email"}</p>
                    <p className="mt-2 text-sm text-slate-600 line-clamp-3">{message.message}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No parent communication drafts saved yet.</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <NotebookPen className="h-5 w-5 text-purple-600" />
              Lesson Reflection Tracker
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="lessonReflection">Reflection</Label>
              <Textarea
                id="lessonReflection"
                value={reflectionText}
                onChange={(event) => setReflectionText(event.target.value)}
                rows={7}
                placeholder="What was taught today, what students struggled with, and what needs revisiting next class?"
              />
            </div>
            <Button
              onClick={() =>
                saveReflectionMutation.mutate({
                  teacher_email: user?.email || "",
                  reflection: reflectionText.trim(),
                  subject_count: teacherSubjects.length,
                })
              }
              disabled={!reflectionText.trim() || saveReflectionMutation.isPending}
            >
              Save Reflection
            </Button>
            <div className="space-y-2">
              {scopedReflections.length > 0 ? (
                scopedReflections.map((reflection) => (
                  <div key={reflection.id} className="rounded-xl border border-slate-200 p-3">
                    <p className="text-xs text-slate-400">
                      {new Date(reflection.created_date || reflection.updated_date || Date.now()).toLocaleString()}
                    </p>
                    <p className="mt-2 text-sm text-slate-700">{reflection.reflection}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No lesson reflections saved yet.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

