import React, { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, FileBarChart, PencilLine, Users } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entities } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import MarkForm from "../components/subjects/MarkForm";
import {
  buildPerformanceDistribution,
  buildTeacherStudentDirectory,
  filterTeacherSubjects,
  getStudentScopedMarks,
  normalizeId,
  useAcademicEntities,
} from "@/lib/portalData";

export default function TeacherMarks() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { subjects, marks, attendance, enrollments } = useAcademicEntities();
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedStudentKey, setSelectedStudentKey] = useState("");
  const [showMarkForm, setShowMarkForm] = useState(false);

  const teacherSubjects = filterTeacherSubjects(subjects, user);
  const selectedSubject =
    teacherSubjects.find((subject) => normalizeId(subject.id) === normalizeId(selectedSubjectId)) || teacherSubjects[0];
  const students = useMemo(
    () =>
      buildTeacherStudentDirectory({
        subjects,
        teacherSubjects: selectedSubject ? [selectedSubject] : [],
        enrollments,
        marks,
        attendance,
      }),
    [subjects, teacherSubjects, selectedSubject, enrollments, marks, attendance]
  );
  const selectedStudent = students.find((student) => student.studentKey === selectedStudentKey) || students[0];
  const subjectMarks = selectedSubject
    ? selectedStudent?.studentEmail
      ? getStudentScopedMarks(marks, selectedSubject.id, selectedStudent.studentEmail)
      : marks.filter((mark) => normalizeId(mark.subject_id) === normalizeId(selectedSubject.id))
    : [];
  const classDistribution = buildPerformanceDistribution(
    selectedSubject ? marks.filter((mark) => normalizeId(mark.subject_id) === normalizeId(selectedSubject.id)) : []
  );

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.Mark.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["marks"] }),
  });

  const exportSummary = () => {
    if (!selectedSubject) return;

    const rows = subjectMarks.map((mark) =>
      [
        selectedStudent?.studentName || "",
        selectedStudent?.studentEmail || "",
        selectedSubject.name,
        mark.title,
        mark.exam_type,
        mark.marks_obtained,
        mark.max_marks,
        mark.weightage,
        mark.date,
      ].join(",")
    );

    const csv = ["Student,Student Email,Subject,Title,Exam Type,Marks Obtained,Max Marks,Weightage,Date", ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${selectedSubject.name.replace(/\s+/g, "-").toLowerCase()}-marks.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
            Teacher Marks
          </h1>
          <p className="mt-1 text-slate-600">Manage marks by student and subject, and review class distributions.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={exportSummary} disabled={!selectedSubject || !selectedStudent}>
            <Download className="mr-2 h-4 w-4" />
            Export Marks
          </Button>
          <Button onClick={() => setShowMarkForm(true)} disabled={!selectedSubject || !selectedStudent}>
            <PencilLine className="mr-2 h-4 w-4" />
            Add Mark
          </Button>
        </div>
      </div>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Select Subject and Student</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Select value={selectedSubjectId || normalizeId(selectedSubject?.id)} onValueChange={setSelectedSubjectId}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a subject" />
            </SelectTrigger>
            <SelectContent>
              {teacherSubjects.map((subject) => (
                <SelectItem key={subject.id} value={normalizeId(subject.id)}>
                  {subject.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedStudentKey || normalizeId(selectedStudent?.studentKey)} onValueChange={setSelectedStudentKey}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a student" />
            </SelectTrigger>
            <SelectContent>
              {students.map((student) => (
                <SelectItem key={student.studentKey} value={normalizeId(student.studentKey)}>
                  {student.studentName} {student.className ? `• ${student.className}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {selectedSubject ? (
        <>
          {showMarkForm && selectedStudent ? (
            <MarkForm
              subject={selectedSubject}
              onClose={() => setShowMarkForm(false)}
              extraPayload={{
                student_email: selectedStudent.studentEmail,
                student_name: selectedStudent.studentName,
                class_name: selectedStudent.className,
                roll_number: selectedStudent.rollNumber,
              }}
              filterMark={(mark) =>
                normalizeId(mark.subject_id) === normalizeId(selectedSubject.id) &&
                String(mark.student_email || "").toLowerCase() === String(selectedStudent.studentEmail || "").toLowerCase()
              }
              formTitle={`Add Mark for ${selectedStudent.studentName}`}
            />
          ) : null}

          <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <Card className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-blue-600" />
                  Students in {selectedSubject.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[760px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-sm text-slate-500">
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Class</th>
                      <th className="px-4 py-3">Attendance</th>
                      <th className="px-4 py-3">Average</th>
                      <th className="px-4 py-3">Marks Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((student) => {
                      const studentSubjectRow = student.subjects.find(
                        (row) => normalizeId(row.subject?.id) === normalizeId(selectedSubject.id)
                      );

                      return (
                        <tr key={student.studentKey} className="border-b border-slate-100">
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{student.studentName}</p>
                            <p className="text-xs text-slate-500">{student.studentEmail || "No email"}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{student.className || "Not set"}</td>
                          <td className="px-4 py-3 text-slate-700">{studentSubjectRow?.attendancePercentage?.toFixed(1) ?? "N/A"}%</td>
                          <td className="px-4 py-3 text-slate-700">{studentSubjectRow?.averageMarks?.toFixed(1) ?? "N/A"}%</td>
                          <td className="px-4 py-3 text-slate-700">{studentSubjectRow?.markCount ?? 0}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileBarChart className="h-5 w-5 text-indigo-600" />
                  Class Performance Distribution
                </CardTitle>
              </CardHeader>
              <CardContent className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={classDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="grade" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#6366F1" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>{selectedStudent ? `${selectedStudent.studentName}'s Marks` : "Existing Marks"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {subjectMarks.map((mark) => (
                <div key={mark.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
                  <div>
                    <p className="font-semibold text-slate-900">{mark.title}</p>
                    <p className="text-sm text-slate-500">
                      {mark.exam_type} • {mark.marks_obtained}/{mark.max_marks} • {mark.weightage || 0}% weight
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => deleteMutation.mutate(mark.id)}>
                    Delete
                  </Button>
                </div>
              ))}
              {subjectMarks.length === 0 ? <p className="text-sm text-slate-500">No marks recorded yet.</p> : null}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card className="p-12 text-center">
          <p className="text-slate-600">No teacher-owned subjects found for marks management.</p>
        </Card>
      )}
    </div>
  );
}

