import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Award,
  BookOpen,
  Calendar,
  Edit,
  Plus,
  Trash2,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { format, isValid, parseISO } from "date-fns";

function DetailDivider() {
  return <span className="text-slate-400" aria-hidden="true">&middot;</span>;
}

export default function TermCard({
  term,
  isActive,
  enrollments,
  subjects,
  marks,
  termGPA,
  onEdit,
  onDelete,
  onEnroll,
  onDropEnrollment,
  onDeleteEnrollment,
}) {
  const normalizeId = (value) => (value === null || value === undefined ? "" : String(value));

  const getSubjectById = (subjectId) => subjects.find((subject) => normalizeId(subject.id) === normalizeId(subjectId));

  const getSubjectAverage = (subjectId) => {
    const subjectMarks = marks.filter((mark) => mark.subject_id === subjectId);
    if (subjectMarks.length === 0) return null;

    const avg =
      subjectMarks.reduce((sum, mark) => sum + (mark.marks_obtained / mark.max_marks) * 100, 0) /
      subjectMarks.length;

    return avg.toFixed(1);
  };

  const statusColors = {
    upcoming: "bg-blue-100 text-blue-700 border-blue-200",
    active: "bg-green-100 text-green-700 border-green-200",
    completed: "bg-slate-100 text-slate-700 border-slate-200",
  };

  const enrollmentStatusColors = {
    enrolled: "bg-blue-100 text-blue-700",
    dropped: "bg-red-100 text-red-700",
    completed: "bg-green-100 text-green-700",
  };

  const parseSafeDate = (value) => {
    if (!value) return null;
    const parsed = parseISO(value);
    return isValid(parsed) ? parsed : null;
  };

  const formatRange = () => {
    const start = parseSafeDate(term.start_date);
    const end = parseSafeDate(term.end_date);

    if (!start || !end) {
      return "Dates unavailable";
    }

    return `${format(start, "MMM d, yyyy")} - ${format(end, "MMM d, yyyy")}`;
  };

  return (
    <Card className={`${isActive ? "ring-2 ring-blue-500" : ""} border-slate-200 bg-white/80 backdrop-blur-sm`}>
      <CardHeader className="border-b">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="mb-2 flex items-center gap-3">
              <CardTitle className="text-xl">{term.name}</CardTitle>
              <Badge variant="outline" className={statusColors[term.status]}>
                {term.status}
              </Badge>
              {isActive ? <Badge className="bg-blue-600 text-white">Current Term</Badge> : null}
            </div>
            <div className="flex items-center gap-4 text-sm text-slate-600">
              <div className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {formatRange()}
              </div>
              {termGPA ? (
                <div className="flex items-center gap-1 font-semibold text-purple-700">
                  <Award className="h-4 w-4" />
                  Term GPA: {termGPA}
                </div>
              ) : null}
            </div>
            {term.description ? <p className="mt-2 text-sm text-slate-600">{term.description}</p> : null}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => onEdit(term)}>
              <Edit className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onDelete(term.id)}
              className="text-red-500 hover:text-red-700"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-semibold">
            <BookOpen className="h-5 w-5 text-blue-600" />
            Enrolled Courses ({enrollments.filter((enrollment) => enrollment.status === "enrolled").length})
          </h3>
          <Button size="sm" onClick={onEnroll} className="bg-gradient-to-r from-blue-600 to-indigo-600">
            <Plus className="mr-2 h-4 w-4" />
            Add Course
          </Button>
        </div>

        {enrollments.length === 0 ? (
          <div className="py-8 text-center text-slate-500">
            <BookOpen className="mx-auto mb-3 h-12 w-12 opacity-50" />
            <p className="text-sm">No courses enrolled yet</p>
            <Button size="sm" variant="outline" onClick={onEnroll} className="mt-3">
              Enroll in First Course
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {enrollments.map((enrollment) => {
              const subject = getSubjectById(enrollment.subject_id);
              if (!subject) return null;

              const average = getSubjectAverage(subject.id);

              return (
                <div
                  key={enrollment.id}
                  className="rounded-lg border border-slate-200 bg-white p-4 transition-all hover:border-blue-300"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="mb-2 flex items-center gap-3">
                        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: subject.color }} />
                        <h4 className="font-semibold text-slate-900">{subject.name}</h4>
                        <Badge variant="secondary" className={enrollmentStatusColors[enrollment.status]}>
                          {enrollment.status}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
                        <span>{subject.code}</span>
                        <DetailDivider />
                        <span>{subject.credits} credits</span>
                        {subject.class_name || subject.section_name ? (
                          <>
                            <DetailDivider />
                            <span>
                              {subject.class_name || "Class not set"} / {subject.section_name || "General"}
                            </span>
                          </>
                        ) : null}
                        {subject.teacher ? (
                          <>
                            <DetailDivider />
                            <span>{subject.teacher}</span>
                          </>
                        ) : null}
                      </div>
                      {average ? (
                        <div className="mt-2 flex items-center gap-2">
                          <TrendingUp className="h-4 w-4 text-green-600" />
                          <span className="text-sm font-semibold text-green-700">Current Average: {average}%</span>
                        </div>
                      ) : null}
                      {enrollment.final_grade ? (
                        <div className="mt-2 flex items-center gap-2">
                          <Award className="h-4 w-4 text-purple-600" />
                          <span className="text-sm font-semibold text-purple-700">
                            Final Grade: {enrollment.final_grade}
                          </span>
                        </div>
                      ) : null}
                    </div>
                    <div className="flex gap-2">
                      {enrollment.status === "enrolled" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onDropEnrollment(enrollment.id)}
                          className="text-orange-600 hover:text-orange-700"
                        >
                          <XCircle className="h-4 w-4" />
                        </Button>
                      ) : null}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onDeleteEnrollment(enrollment.id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-6 grid grid-cols-3 gap-3 border-t pt-6">
          <div className="rounded-lg bg-blue-50 p-3 text-center">
            <p className="text-2xl font-bold text-blue-700">
              {enrollments.filter((enrollment) => enrollment.status === "enrolled").length}
            </p>
            <p className="text-xs text-blue-600">Active</p>
          </div>
          <div className="rounded-lg bg-green-50 p-3 text-center">
            <p className="text-2xl font-bold text-green-700">
              {enrollments.filter((enrollment) => enrollment.status === "completed").length}
            </p>
            <p className="text-xs text-green-600">Completed</p>
          </div>
          <div className="rounded-lg bg-purple-50 p-3 text-center">
            <p className="text-2xl font-bold text-purple-700">
              {enrollments.reduce((sum, enrollment) => {
                const subject = getSubjectById(enrollment.subject_id);
                return sum + (subject?.credits || 0);
              }, 0)}
            </p>
            <p className="text-xs text-purple-600">Total Credits</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
