import React, { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, BookOpen, CalendarCheck, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import StatsCard from "@/components/dashboard/StatsCard";
import { useAuth } from "@/lib/AuthContext";
import {
  buildClassAverageBySubject,
  buildTeacherStudentDirectory,
  filterTeacherSubjects,
  getTodayAttendanceSummary,
  normalizeId,
  useAcademicEntities,
} from "@/lib/portalData";

export default function TeacherDashboard() {
  const { user } = useAuth();
  const { subjects, marks, attendance, assignments, enrollments, gradingResults } = useAcademicEntities();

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
        subtitle: teacherSubjects.find((subject) => normalizeId(subject.id) === normalizeId(record.subject_id))?.name || "Unknown Subject",
        meta: record.date || record.created_date,
      })),
    ...gradingResults
      .filter((result) => teacherSubjectIds.includes(normalizeId(result.subject_id)))
      .slice(0, 4)
      .map((result) => ({
        id: result.id,
        title: `AI graded ${result.created_by || "a submission"}`,
        subtitle: teacherSubjects.find((subject) => normalizeId(subject.id) === normalizeId(result.subject_id))?.name || "Unknown Subject",
        meta: result.grading_date || result.created_date,
      })),
  ]
    .sort((left, right) => String(right.meta || "").localeCompare(String(left.meta || "")))
    .slice(0, 6);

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
        <p className="mt-1 text-slate-600">Overview of your classes, at-risk students, attendance, and recent activity.</p>
      </div>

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
          title="Today's Classes"
          value={teacherSubjects.length}
          subtitle={`${todayAttendance.total} attendance records today`}
          icon={CalendarCheck}
          color="from-emerald-500 to-teal-600"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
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
            <CardTitle>At-Risk Students</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {atRiskStudents.length > 0 ? (
              atRiskStudents.slice(0, 6).map((student) => (
                <div key={student.studentKey} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{student.studentName}</p>
                      <p className="text-sm text-slate-500">{student.className || "Class not set"}</p>
                    </div>
                    <Badge className={student.status === "Critical" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}>
                      {student.status}
                    </Badge>
                  </div>
                  <div className="mt-3 flex gap-4 text-xs text-slate-500">
                    <span>Attendance: {student.overallAttendance?.toFixed(1) ?? "N/A"}%</span>
                    <span>Avg marks: {student.overallAverage?.toFixed(1) ?? "N/A"}%</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-600">No at-risk students detected in your current subject set.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Today's Attendance Summary</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-4">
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
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Recent Activity Feed</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentActivity.length > 0 ? (
              recentActivity.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-200 p-4">
                  <p className="font-semibold text-slate-900">{item.title}</p>
                  <p className="text-sm text-slate-500">{item.subtitle}</p>
                  <p className="mt-1 text-xs text-slate-400">{item.meta || "Recent"}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-600">No recent activity found for your subjects yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
