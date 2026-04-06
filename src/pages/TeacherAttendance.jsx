import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Save } from "lucide-react";
import { entities } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  attendanceBelongsToStudent,
  buildTeacherStudentRows,
  calculateAttendancePercentage,
  filterTeacherSubjects,
  normalizeId,
  useAcademicEntities,
} from "@/lib/portalData";

const STATUS_OPTIONS = ["present", "absent", "late", "excused"];

export default function TeacherAttendance() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { subjects, marks, attendance, enrollments } = useAcademicEntities();
  const teacherSubjects = filterTeacherSubjects(subjects, user);
  const [selectedSubjectId, setSelectedSubjectId] = useState(normalizeId(teacherSubjects[0]?.id));
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [statusMap, setStatusMap] = useState({});

  useEffect(() => {
    if (!teacherSubjects.length) {
      if (selectedSubjectId) {
        setSelectedSubjectId("");
      }
      return;
    }

    const hasSelectedSubject = teacherSubjects.some(
      (subject) => normalizeId(subject.id) === normalizeId(selectedSubjectId)
    );

    if (!hasSelectedSubject) {
      setSelectedSubjectId(normalizeId(teacherSubjects[0]?.id));
    }
  }, [selectedSubjectId, teacherSubjects]);

  useEffect(() => {
    setStatusMap({});
  }, [selectedDate, selectedSubjectId]);

  const selectedSubject =
    teacherSubjects.find((subject) => normalizeId(subject.id) === normalizeId(selectedSubjectId)) || teacherSubjects[0];
  const roster = useMemo(
    () =>
      buildTeacherStudentRows({
        subjects,
        teacherSubjects: selectedSubject ? [selectedSubject] : [],
        enrollments,
        marks,
        attendance,
      })
        .filter((student) => student.studentEmail || student.studentKey)
        .sort((left, right) => {
          const leftRoll = String(left.rollNumber || "");
          const rightRoll = String(right.rollNumber || "");
          if (leftRoll && rightRoll && leftRoll !== rightRoll) {
            return leftRoll.localeCompare(rightRoll, undefined, { numeric: true, sensitivity: "base" });
          }
          return String(left.studentName || "").localeCompare(String(right.studentName || ""), undefined, {
            sensitivity: "base",
          });
        }),
    [attendance, enrollments, marks, selectedSubject, subjects]
  );

  const existingRecords = attendance.filter(
    (record) =>
      normalizeId(record.subject_id) === normalizeId(selectedSubject?.id) &&
      String(record.date || "").startsWith(selectedDate)
  );

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSubject) return null;

      await Promise.all(
        roster.map((student) => {
          if (!student.studentEmail && !student.studentKey) {
            return null;
          }

          const status =
            statusMap[student.studentKey] ||
            existingRecords.find(
              (record) =>
                attendanceBelongsToStudent(record, student) &&
                normalizeId(record.subject_id) === normalizeId(selectedSubject.id)
            )?.status ||
            "present";

          const existingRecord = existingRecords.find(
            (record) =>
              attendanceBelongsToStudent(record, student) &&
              normalizeId(record.subject_id) === normalizeId(selectedSubject.id)
          );

          const payload = {
            subject_id: selectedSubject.id,
            date: selectedDate,
            status,
            student_email: student.studentEmail,
            student_name: student.studentName,
            student_id: student.studentKey,
          };

          if (existingRecord?.id) {
            return entities.AttendanceRecord.update(existingRecord.id, payload);
          }

          return entities.AttendanceRecord.create(payload);
        })
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      setStatusMap({});
    },
  });

  const monthlyRecords = attendance.filter(
    (record) => normalizeId(record.subject_id) === normalizeId(selectedSubject?.id)
  );
  const recentDays = [...new Set(monthlyRecords.map((record) => String(record.date || "").slice(0, 10)))]
    .sort()
    .slice(-28);
  const lowAttendanceStudents = roster.filter((student) => (student.attendancePercentage ?? 100) < 75);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
            Attendance Editor
          </h1>
          <p className="mt-1 text-slate-600">Mark or update daily attendance and monitor students below 75% attendance.</p>
        </div>
        <Button onClick={() => saveMutation.mutate()} disabled={!selectedSubject || saveMutation.isPending}>
          <Save className="mr-2 h-4 w-4" />
          {saveMutation.isPending ? "Saving..." : "Save Attendance"}
        </Button>
      </div>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Class Selection</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Select value={selectedSubjectId} onValueChange={setSelectedSubjectId}>
            <SelectTrigger>
              <SelectValue placeholder="Select subject" />
            </SelectTrigger>
            <SelectContent>
              {teacherSubjects.map((subject) => (
                <SelectItem key={subject.id} value={normalizeId(subject.id)}>
                  {subject.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
        </CardContent>
      </Card>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Mark Attendance</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!selectedSubject ? (
            <p className="text-sm text-slate-500">Select a subject to start marking attendance.</p>
          ) : null}
          {roster.map((student) => {
            const value =
              statusMap[student.studentKey] ||
              existingRecords.find((record) => attendanceBelongsToStudent(record, student))
                ?.status ||
              "present";

            return (
              <div
                key={student.studentKey}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div>
                  <p className="font-semibold text-slate-900">{student.studentName}</p>
                  <p className="text-sm text-slate-500">{student.studentEmail || "No email"}</p>
                  {student.rollNumber || student.className || student.sectionName ? (
                    <p className="text-xs text-slate-400">
                      {[student.rollNumber ? `Roll ${student.rollNumber}` : "", student.className, student.sectionName]
                        .filter(Boolean)
                        .join(" • ")}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {STATUS_OPTIONS.map((status) => (
                    <Button
                      key={status}
                      variant={value === status ? "default" : "outline"}
                      size="sm"
                      className="capitalize"
                      onClick={() =>
                        setStatusMap((current) => ({
                          ...current,
                          [student.studentKey]: status,
                        }))
                      }
                    >
                      {status}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
          {roster.length === 0 ? <p className="text-sm text-slate-500">No students found for this subject.</p> : null}
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-blue-600" />
              Monthly Class Heatmap
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-7 gap-2">
            {recentDays.map((day) => {
              const dayRecords = monthlyRecords.filter((record) => String(record.date || "").startsWith(day));
              const attendancePercentage = calculateAttendancePercentage(dayRecords) ?? 0;
              const color =
                attendancePercentage >= 85
                  ? "bg-emerald-100 text-emerald-700"
                  : attendancePercentage >= 75
                    ? "bg-amber-100 text-amber-700"
                    : "bg-red-100 text-red-700";

              return (
                <div key={day} className={`rounded-lg p-3 text-center text-xs ${color}`}>
                  <p className="font-semibold">{day.slice(8, 10)}</p>
                  <p>{attendancePercentage.toFixed(0)}%</p>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Students Below 75%</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {lowAttendanceStudents.length > 0 ? (
              lowAttendanceStudents.map((student) => (
                <div key={student.studentKey} className="rounded-xl border border-slate-200 p-4">
                  <p className="font-semibold text-slate-900">{student.studentName}</p>
                  <p className="text-sm text-slate-500">{student.subject?.name || "Unknown Subject"}</p>
                  <Badge className="mt-2 bg-red-100 text-red-700">
                    {student.attendancePercentage?.toFixed(1) ?? "N/A"}%
                  </Badge>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No attendance alerts for this class.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
