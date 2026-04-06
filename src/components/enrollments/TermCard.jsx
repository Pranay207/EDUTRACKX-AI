import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Calendar, Edit, Trash2, Plus, Award, 
  BookOpen, CheckCircle, XCircle, TrendingUp 
} from "lucide-react";
import { format, isValid, parseISO } from "date-fns";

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
  onDeleteEnrollment
}) {
  const normalizeId = (value) => (value === null || value === undefined ? "" : String(value));

  const getSubjectById = (subjectId) => {
    return subjects.find(s => normalizeId(s.id) === normalizeId(subjectId));
  };

  const getSubjectAverage = (subjectId) => {
    const subjectMarks = marks.filter(m => m.subject_id === subjectId);
    if (subjectMarks.length === 0) return null;
    
    const avg = subjectMarks.reduce((sum, m) => 
      sum + (m.marks_obtained / m.max_marks * 100), 0
    ) / subjectMarks.length;
    
    return avg.toFixed(1);
  };

  const statusColors = {
    upcoming: "bg-blue-100 text-blue-700 border-blue-200",
    active: "bg-green-100 text-green-700 border-green-200",
    completed: "bg-slate-100 text-slate-700 border-slate-200"
  };

  const enrollmentStatusColors = {
    enrolled: "bg-blue-100 text-blue-700",
    dropped: "bg-red-100 text-red-700",
    completed: "bg-green-100 text-green-700"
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
    <Card className={`${isActive ? 'ring-2 ring-blue-500' : ''} bg-white/80 backdrop-blur-sm border-slate-200`}>
      <CardHeader className="border-b">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <CardTitle className="text-xl">{term.name}</CardTitle>
              <Badge variant="outline" className={statusColors[term.status]}>
                {term.status}
              </Badge>
              {isActive && (
                <Badge className="bg-blue-600 text-white">
                  Current Term
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-4 text-sm text-slate-600">
              <div className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                {formatRange()}
              </div>
              {termGPA && (
                <div className="flex items-center gap-1 font-semibold text-purple-700">
                  <Award className="w-4 h-4" />
                  Term GPA: {termGPA}
                </div>
              )}
            </div>
            {term.description && (
              <p className="text-sm text-slate-600 mt-2">{term.description}</p>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onEdit(term)}
            >
              <Edit className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onDelete(term.id)}
              className="text-red-500 hover:text-red-700"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-600" />
            Enrolled Courses ({enrollments.filter(e => e.status === "enrolled").length})
          </h3>
          <Button
            size="sm"
            onClick={onEnroll}
            className="bg-gradient-to-r from-blue-600 to-indigo-600"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Course
          </Button>
        </div>

        {enrollments.length === 0 ? (
          <div className="text-center py-8 text-slate-500">
            <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">No courses enrolled yet</p>
            <Button
              size="sm"
              variant="outline"
              onClick={onEnroll}
              className="mt-3"
            >
              Enroll in First Course
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {enrollments.map(enrollment => {
              const subject = getSubjectById(enrollment.subject_id);
              if (!subject) return null;
              
              const average = getSubjectAverage(subject.id);

              return (
                <div
                  key={enrollment.id}
                  className="p-4 rounded-lg border border-slate-200 hover:border-blue-300 transition-all bg-white"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <div 
                          className="w-3 h-3 rounded-full" 
                          style={{ backgroundColor: subject.color }}
                        />
                        <h4 className="font-semibold text-slate-900">{subject.name}</h4>
                        <Badge variant="secondary" className={enrollmentStatusColors[enrollment.status]}>
                          {enrollment.status}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-slate-600">
                        <span>{subject.code}</span>
                        <span>•</span>
                        <span>{subject.credits} credits</span>
                        {(subject.class_name || subject.section_name) && (
                          <>
                            <span>â€¢</span>
                            <span>{subject.class_name || "Class not set"} / {subject.section_name || "General"}</span>
                          </>
                        )}
                        {subject.teacher && (
                          <>
                            <span>•</span>
                            <span>{subject.teacher}</span>
                          </>
                        )}
                      </div>
                      {average && (
                        <div className="mt-2 flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-green-600" />
                          <span className="text-sm font-semibold text-green-700">
                            Current Average: {average}%
                          </span>
                        </div>
                      )}
                      {enrollment.final_grade && (
                        <div className="mt-2 flex items-center gap-2">
                          <Award className="w-4 h-4 text-purple-600" />
                          <span className="text-sm font-semibold text-purple-700">
                            Final Grade: {enrollment.final_grade}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {enrollment.status === "enrolled" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onDropEnrollment(enrollment.id)}
                          className="text-orange-600 hover:text-orange-700"
                        >
                          <XCircle className="w-4 h-4" />
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onDeleteEnrollment(enrollment.id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Term Statistics */}
        <div className="grid grid-cols-3 gap-3 mt-6 pt-6 border-t">
          <div className="text-center p-3 rounded-lg bg-blue-50">
            <p className="text-2xl font-bold text-blue-700">
              {enrollments.filter(e => e.status === "enrolled").length}
            </p>
            <p className="text-xs text-blue-600">Active</p>
          </div>
          <div className="text-center p-3 rounded-lg bg-green-50">
            <p className="text-2xl font-bold text-green-700">
              {enrollments.filter(e => e.status === "completed").length}
            </p>
            <p className="text-xs text-green-600">Completed</p>
          </div>
          <div className="text-center p-3 rounded-lg bg-purple-50">
            <p className="text-2xl font-bold text-purple-700">
              {enrollments.reduce((sum, e) => {
                const subject = getSubjectById(e.subject_id);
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
