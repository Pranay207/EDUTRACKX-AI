import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { entities } from "@/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/AuthContext";
import {
  buildTeacherStudentDirectory,
  filterTeacherSubjects,
  useAcademicEntities,
} from "@/lib/portalData";
import { buildTeacherActionQueue } from "@/lib/teacherIntelligence";

const STATUS_COLORS = {
  "On Track": "bg-emerald-100 text-emerald-700",
  "At Risk": "bg-amber-100 text-amber-700",
  Critical: "bg-red-100 text-red-700",
};

export default function TeacherStudents() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { subjects, marks, attendance, enrollments, assignments } = useAcademicEntities();
  const [selectedKey, setSelectedKey] = useState("");
  const [noteText, setNoteText] = useState("");

  const teacherSubjects = filterTeacherSubjects(subjects, user);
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
  const selectedStudent = students.find((student) => student.studentKey === selectedKey);
  const actionQueue = buildTeacherActionQueue(students);
  const selectedAction = actionQueue.find((row) => row.student.studentKey === selectedKey) || null;

  const { data: teacherNotes = [] } = useQuery({
    queryKey: ["teacher-student-notes"],
    queryFn: () => entities.TeacherStudentNote.list("-created_date"),
    initialData: [],
  });

  const saveNoteMutation = useMutation({
    mutationFn: (payload) => entities.TeacherStudentNote.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-student-notes"] });
      setNoteText("");
    },
  });

  const scopedNotes = teacherNotes.filter(
    (note) =>
      String(note.teacher_email || "").toLowerCase() === String(user?.email || "").toLowerCase() &&
      String(note.student_key || "") === String(selectedKey || "")
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
          My Students
        </h1>
        <p className="mt-1 text-slate-600">Students enrolled in your subjects with attendance and marks summaries.</p>
      </div>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Student List</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead>
              <tr className="border-b border-slate-200 text-left text-sm text-slate-500">
                <th className="px-4 py-3 font-medium">Student</th>
                <th className="px-4 py-3 font-medium">Class</th>
                <th className="px-4 py-3 font-medium">Section</th>
                <th className="px-4 py-3 font-medium">Roll Number</th>
                <th className="px-4 py-3 font-medium">Attendance</th>
                <th className="px-4 py-3 font-medium">Avg Marks</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.studentKey} className="border-b border-slate-100">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{student.studentName}</p>
                    <p className="text-xs text-slate-500">{student.studentEmail || "No email"}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{student.className || "Not set"}</td>
                  <td className="px-4 py-3 text-slate-700">{student.sectionName || "General"}</td>
                  <td className="px-4 py-3 text-slate-700">{student.rollNumber || "Not set"}</td>
                  <td className="px-4 py-3 text-slate-700">{student.overallAttendance?.toFixed(1) ?? "N/A"}%</td>
                  <td className="px-4 py-3 text-slate-700">{student.overallAverage?.toFixed(1) ?? "N/A"}%</td>
                  <td className="px-4 py-3">
                    <Badge className={STATUS_COLORS[student.status]}>{student.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Button variant="outline" size="sm" onClick={() => setSelectedKey(student.studentKey)}>
                      View Breakdown
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {students.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No enrolled students were found for your subjects.</p>
          ) : null}
        </CardContent>
      </Card>

      {selectedStudent ? (
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Student Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-slate-500">Name</p>
                  <p className="font-semibold text-slate-900">{selectedStudent.studentName}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Email</p>
                  <p className="font-semibold text-slate-900">{selectedStudent.studentEmail || "Unavailable"}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Class</p>
                  <p className="font-semibold text-slate-900">{selectedStudent.className || "Not set"}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Section</p>
                  <p className="font-semibold text-slate-900">{selectedStudent.sectionName || "General"}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Roll Number</p>
                  <p className="font-semibold text-slate-900">{selectedStudent.rollNumber || "Not set"}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-blue-50 p-4 text-center">
                  <p className="text-2xl font-bold text-blue-700">{selectedStudent.totalMarkRecords}</p>
                  <p className="text-xs text-blue-600">Marks</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-4 text-center">
                  <p className="text-2xl font-bold text-emerald-700">{selectedStudent.totalAttendanceRecords}</p>
                  <p className="text-xs text-emerald-600">Attendance</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-4 text-center">
                  <p className="text-2xl font-bold text-amber-700">
                    {assignments.filter((assignment) => selectedStudent.subjects.some((row) => row.subject?.id === assignment.subject_id)).length}
                  </p>
                  <p className="text-xs text-amber-600">Assignments</p>
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm text-slate-500">Overall Attendance</p>
                <p className="text-3xl font-bold text-slate-900">{selectedStudent.overallAttendance?.toFixed(1) ?? "N/A"}%</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm text-slate-500">Overall Average</p>
                <p className="text-3xl font-bold text-slate-900">{selectedStudent.overallAverage?.toFixed(1) ?? "N/A"}%</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm text-slate-500">Current Status</p>
                <Badge className={`mt-2 ${STATUS_COLORS[selectedStudent.status]}`}>{selectedStudent.status}</Badge>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-semibold text-slate-900">Subject-wise Breakdown</h3>
              {selectedStudent.subjects.map((row) => (
                <div key={`${selectedStudent.studentKey}-${row.subject?.id}`} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{row.subject?.name || "Unknown Subject"}</p>
                      <p className="text-sm text-slate-500">{row.markCount} marks • {row.attendanceCount} attendance records</p>
                    </div>
                    <Badge className={STATUS_COLORS[row.status]}>{row.status}</Badge>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Attendance</p>
                      <p className="text-lg font-semibold text-slate-900">{row.attendancePercentage?.toFixed(1) ?? "N/A"}%</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Average Grade</p>
                      <p className="text-lg font-semibold text-slate-900">{row.averageMarks?.toFixed(1) ?? "N/A"}%</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
              <Card className="border border-slate-200 bg-slate-50">
                <CardHeader>
                  <CardTitle className="text-lg">Suggested Next Step</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-slate-700">
                    {selectedAction?.recommendation || "No immediate intervention suggestion for this student yet."}
                  </p>
                </CardContent>
              </Card>

              <Card className="border border-slate-200 bg-slate-50">
                <CardHeader>
                  <CardTitle className="text-lg">Teacher Notes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="teacherNote">Add a private note</Label>
                    <Textarea
                      id="teacherNote"
                      value={noteText}
                      onChange={(event) => setNoteText(event.target.value)}
                      placeholder="Participation, follow-up needed, parent call, behavior note, revision advice..."
                      rows={4}
                    />
                  </div>
                  <Button
                    onClick={() =>
                      saveNoteMutation.mutate({
                        teacher_email: user?.email || "",
                        student_key: selectedStudent.studentKey,
                        student_name: selectedStudent.studentName,
                        note: noteText.trim(),
                      })
                    }
                    disabled={!noteText.trim() || saveNoteMutation.isPending}
                  >
                    Save Note
                  </Button>

                  <div className="space-y-2">
                    {scopedNotes.length > 0 ? (
                      scopedNotes.map((note) => (
                        <div key={note.id} className="rounded-lg border border-slate-200 bg-white p-3">
                          <p className="text-xs text-slate-400">
                            {new Date(note.created_date || Date.now()).toLocaleString()}
                          </p>
                          <p className="mt-2 text-sm text-slate-700">{note.note}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-slate-500">No teacher notes for this student yet.</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
