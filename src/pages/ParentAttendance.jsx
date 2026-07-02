import React from "react";
import { AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/AuthContext";
import {
  buildParentChildSnapshot,
  calculateAttendanceCounts,
  calculateAttendancePercentage,
  normalizeId,
  useAcademicEntities,
} from "@/lib/portalData";

export default function ParentAttendance() {
  const { user } = useAuth();
  const academic = useAcademicEntities();
  const child = buildParentChildSnapshot({ user, ...academic });

  if (!child.linked) {
    return (
      <Card className="bg-white/80 p-12 text-center">
        <CardTitle>Parent Attendance</CardTitle>
        <p className="mt-2 text-slate-600">Link a child to your account to view attendance.</p>
      </Card>
    );
  }

  const overallCounts = calculateAttendanceCounts(child.childAttendance);
  const recentDays = [...new Set(child.childAttendance.map((record) => String(record.date || "").slice(0, 10)))]
    .sort()
    .slice(-30);
  const lowAttendanceSubjects = child.childSubjects
    .map((subject) => {
      const subjectAttendance = child.childAttendance.filter(
        (record) => normalizeId(record.subject_id) === normalizeId(subject.id)
      );
      const attendancePercentage = calculateAttendancePercentage(subjectAttendance);

      if (attendancePercentage === null || attendancePercentage >= 75) {
        return null;
      }

      return {
        id: subject.id,
        name: subject.name,
        percentage: attendancePercentage,
      };
    })
    .filter(Boolean);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
          Parent Attendance
        </h1>
        <p className="mt-1 text-slate-600">Attendance by subject, calendar view, and low-attendance alerts.</p>
      </div>

      {lowAttendanceSubjects.length > 0 ? (
        <div className="space-y-3">
          {lowAttendanceSubjects.map((subject) => (
            <Alert key={subject.id} className="border-red-200 bg-red-50">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <AlertTitle>Attendance Below 75%</AlertTitle>
              <AlertDescription>
                {subject.name} is currently at {subject.percentage.toFixed(1)}% attendance.
              </AlertDescription>
            </Alert>
          ))}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-4">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Total Present</p>
            <p className="mt-1 text-3xl font-bold text-emerald-600">{overallCounts.present}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Total Absent</p>
            <p className="mt-1 text-3xl font-bold text-red-600">{overallCounts.absent}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Total Late</p>
            <p className="mt-1 text-3xl font-bold text-amber-600">{overallCounts.late}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Excused</p>
            <p className="mt-1 text-3xl font-bold text-blue-600">{overallCounts.excused}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Attendance by Subject</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {child.childSubjects.map((subject) => {
              const subjectAttendance = child.childAttendance.filter(
                (record) => normalizeId(record.subject_id) === normalizeId(subject.id)
              );
              const attendancePercentage = calculateAttendancePercentage(subjectAttendance);
              const tone =
                (attendancePercentage ?? 0) >= 85
                  ? "bg-emerald-100 text-emerald-700"
                  : (attendancePercentage ?? 0) >= 75
                    ? "bg-amber-100 text-amber-700"
                    : "bg-red-100 text-red-700";

              return (
                <div key={subject.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{subject.name}</p>
                      <p className="text-sm text-slate-500">{subjectAttendance.length} records</p>
                    </div>
                    <Badge className={tone}>{attendancePercentage?.toFixed(1) || "0.0"}%</Badge>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Monthly Calendar View</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-7 gap-2">
            {recentDays.map((day) => {
              const dayRecords = child.childAttendance.filter((record) => String(record.date || "").startsWith(day));
              const percentage = calculateAttendancePercentage(dayRecords) ?? 0;
              const color =
                percentage >= 85 ? "bg-emerald-100" : percentage >= 75 ? "bg-amber-100" : "bg-red-100";

              return (
                <div key={day} className={`rounded-lg p-3 text-center text-xs text-slate-700 ${color}`}>
                  <p className="font-semibold">{day.slice(8, 10)}</p>
                  <p>{percentage.toFixed(0)}%</p>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

