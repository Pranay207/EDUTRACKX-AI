import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { entities } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Plus, Upload, TrendingUp, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import SubjectForm from "../components/subjects/SubjectForm";
import MarkForm from "../components/subjects/MarkForm";
import OCRUpload from "../components/subjects/OCRUpload";
import SubjectMarksChart from "../components/subjects/SubjectMarksChart";

export default function Subjects() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [showMarkForm, setShowMarkForm] = useState(false);
  const [showOCRUpload, setShowOCRUpload] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const queryClient = useQueryClient();
  const normalizedRole = String(user?.role || "student").toLowerCase();
  const isStudentView = normalizedRole === "student";

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => entities.Subject.list(),
    initialData: [],
  });

  const { data: marks = [] } = useQuery({
    queryKey: ["marks"],
    queryFn: () => entities.Mark.list("-date"),
    initialData: [],
  });

  const deleteSubjectMutation = useMutation({
    mutationFn: (id) => entities.Subject.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["subjects"] }),
  });

  const teacherManagedMarks = marks.filter(
    (mark) => String(mark.student_email || "").toLowerCase() === String(user?.email || "").toLowerCase()
  );
  const selfTrackedMarks = marks.filter((mark) => {
    const createdBy = String(mark.created_by || "").toLowerCase();
    return !mark.student_email && createdBy === String(user?.email || "").toLowerCase();
  });

  const getSubjectStats = (subjectId) => {
    const subjectMarks = marks.filter((mark) => mark.subject_id === subjectId);
    if (!subjectMarks.length) return { average: 0, total: 0, highest: 0 };

    const percentages = subjectMarks.map((mark) => (mark.max_marks ? (mark.marks_obtained / mark.max_marks) * 100 : 0));
    const average = percentages.reduce((sum, value) => sum + value, 0) / percentages.length;
    const highest = Math.max(...percentages);

    return {
      average: average.toFixed(1),
      total: subjectMarks.length,
      highest: highest.toFixed(1),
    };
  };

  const handleDeleteSubject = (id) => {
    if (window.confirm("Delete this subject?")) {
      deleteSubjectMutation.mutate(id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Subjects & Marks</h1>
          <p className="mt-1 text-slate-600">Teacher-added marks are view only. You can still add your own self-tracked marks.</p>
        </div>
        <div className="flex gap-3">
          <Button
            onClick={() => setShowOCRUpload(true)}
            variant="outline"
            className="border-purple-300 text-purple-700 hover:bg-purple-50"
          >
            <Upload className="mr-2 h-4 w-4" />
            OCR Upload
          </Button>
          <Button
            onClick={() => setShowSubjectForm(true)}
            className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Subject
          </Button>
        </div>
      </div>

      <Alert className="border-blue-200 bg-blue-50">
        <AlertDescription>
          Teacher marks linked with your email are read only here. Only your self-tracked marks can be changed.
        </AlertDescription>
      </Alert>

      {showSubjectForm ? <SubjectForm onClose={() => setShowSubjectForm(false)} /> : null}
      {showOCRUpload ? <OCRUpload subjects={subjects} onClose={() => setShowOCRUpload(false)} /> : null}

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-white/80">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Teacher Marks</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{teacherManagedMarks.length}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/80">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Self-tracked Marks</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{selfTrackedMarks.length}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/80">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Subjects</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{subjects.length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {subjects.map((subject) => {
          const stats = getSubjectStats(subject.id);

          return (
            <Card
              key={subject.id}
              className="cursor-pointer border-slate-200 bg-white/80 backdrop-blur-sm transition-all duration-300 hover:shadow-xl"
              onClick={() => {
                setSelectedSubject(subject);
                setShowMarkForm(true);
              }}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="mb-2 flex items-center gap-2">
                      <div className="h-3 w-3 rounded-full" style={{ backgroundColor: subject.color }} />
                      <CardTitle className="text-lg">{subject.name}</CardTitle>
                    </div>
                    <p className="text-sm text-slate-600">{subject.code}</p>
                    <Badge variant="secondary" className="mt-2 bg-blue-100 text-blue-700">
                      {subject.credits} Credits
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(event) => {
                      event.stopPropagation();
                      handleDeleteSubject(subject.id);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-lg bg-gradient-to-r from-green-50 to-emerald-50 p-3">
                    <div>
                      <p className="text-xs text-slate-600">Average Score</p>
                      <p className="text-2xl font-bold text-green-700">{stats.average}%</p>
                    </div>
                    <TrendingUp className="h-8 w-8 text-green-600" />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-blue-50 p-3">
                      <p className="text-xs text-slate-600">Assessments</p>
                      <p className="text-lg font-bold text-blue-700">{stats.total}</p>
                    </div>
                    <div className="rounded-lg bg-purple-50 p-3">
                      <p className="text-xs text-slate-600">Highest</p>
                      <p className="text-lg font-bold text-purple-700">{stats.highest}%</p>
                    </div>
                  </div>

                  {subject.teacher ? (
                    <p className="text-sm text-slate-600">
                      <span className="font-medium">Teacher:</span> {subject.teacher}
                    </p>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {showMarkForm && selectedSubject ? (
        <MarkForm
          subject={selectedSubject}
          onClose={() => {
            setShowMarkForm(false);
            setSelectedSubject(null);
          }}
          extraPayload={{}}
          filterMark={(mark) => mark.subject_id === selectedSubject.id}
          canCreate
          canDeleteMark={(mark) => !mark.student_email && String(mark.created_by || "").toLowerCase() === String(user?.email || "").toLowerCase()}
          readOnlyMessage="Teacher-added marks are displayed here, but only your self-tracked marks can be deleted."
          formTitle="Add Self-tracked Mark"
        />
      ) : null}

      {subjects.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {subjects.slice(0, 4).map((subject) => (
            <SubjectMarksChart key={subject.id} subject={subject} marks={marks.filter((mark) => mark.subject_id === subject.id)} />
          ))}
        </div>
      ) : null}

      {subjects.length === 0 ? (
        <Card className="p-12">
          <div className="text-center">
            <FileText className="mx-auto mb-4 h-16 w-16 text-slate-400" />
            <h3 className="mb-2 text-xl font-semibold text-slate-900">
              {isStudentView ? "No subjects yet" : "No Subjects Yet"}
            </h3>
            <p className="mb-4 text-slate-600">
              {isStudentView
                ? "Your subjects will show up here after you enroll in a course. You can also add a personal subject if you want to track marks yourself."
                : "Start by adding your first subject"}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {isStudentView ? (
                <Button onClick={() => navigate("/Enrollments")} variant="outline">
                  View Enrollments
                </Button>
              ) : null}
              <Button onClick={() => setShowSubjectForm(true)} className="bg-gradient-to-r from-blue-600 to-indigo-600">
                <Plus className="mr-2 h-4 w-4" />
                {isStudentView ? "Add Personal Subject" : "Add Your First Subject"}
              </Button>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
