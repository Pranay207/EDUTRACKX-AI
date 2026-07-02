import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Award,
  BookOpen,
  Brain,
  Calendar,
  Filter,
  GraduationCap,
  Trophy,
  TrendingUp,
} from "lucide-react";
import { entities } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { normalizeId } from "@/lib/portalData";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import AIGradePredictor from "../components/gradebook/AIGradePredictor";
import TermGradeTable from "../components/gradebook/TermGradeTable";
import { buildSubjectRiskProfiles } from "@/lib/academicIntelligence";

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function calculatePercentage(mark) {
  const maxMarks = toNumber(mark?.max_marks);
  if (!maxMarks) return 0;
  return (toNumber(mark?.marks_obtained) / maxMarks) * 100;
}

function calculateSubjectAverage(subjectId, marks) {
  const subjectMarks = marks.filter((mark) => normalizeId(mark.subject_id) === normalizeId(subjectId));
  if (subjectMarks.length === 0) return null;

  const weightedScore = subjectMarks.reduce((sum, mark) => {
    const weight = toNumber(mark.weightage, 0);
    return sum + calculatePercentage(mark) * weight;
  }, 0);

  const totalWeight = subjectMarks.reduce((sum, mark) => sum + toNumber(mark.weightage, 0), 0);
  if (totalWeight > 0) {
    return weightedScore / totalWeight;
  }

  return subjectMarks.reduce((sum, mark) => sum + calculatePercentage(mark), 0) / subjectMarks.length;
}

function convertToGPA(percentage) {
  if (percentage >= 90) return 10;
  if (percentage >= 80) return 9;
  if (percentage >= 70) return 8;
  if (percentage >= 60) return 7;
  if (percentage >= 55) return 6;
  if (percentage >= 50) return 5;
  if (percentage >= 45) return 4;
  return 0;
}

export default function Gradebook() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedTerm, setSelectedTerm] = useState("all");
  const [showPredictor, setShowPredictor] = useState(false);
  const normalizedRole = String(user?.role || "student").toLowerCase();
  const isStudentView = normalizedRole === "student";
  const userEmail = lower(user?.email);

  const { data: terms = [] } = useQuery({
    queryKey: ["terms"],
    queryFn: () => entities.Term.list("-start_date"),
    initialData: [],
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => entities.Subject.list(),
    initialData: [],
  });

  const { data: enrollments = [] } = useQuery({
    queryKey: ["enrollments"],
    queryFn: () => entities.Enrollment.list(),
    initialData: [],
  });

  const { data: marks = [] } = useQuery({
    queryKey: ["marks"],
    queryFn: () => entities.Mark.list("-date"),
    initialData: [],
  });

  const visibleEnrollments = enrollments.filter((enrollment) => {
    if (String(enrollment.status || "").toLowerCase() === "dropped") {
      return false;
    }

    if (!isStudentView) {
      return true;
    }

    return lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by) === userEmail;
  });

  const visibleSubjectIds = new Set(visibleEnrollments.map((enrollment) => normalizeId(enrollment.subject_id)));
  const visibleTermIds = new Set(visibleEnrollments.map((enrollment) => normalizeId(enrollment.term_id)));
  const visibleSubjects = subjects.filter((subject) => visibleSubjectIds.has(normalizeId(subject.id)));
  const visibleMarks = isStudentView
    ? marks.filter((mark) => {
        if (!visibleSubjectIds.has(normalizeId(mark.subject_id))) {
          return false;
        }

        const studentOwner = lower(mark.student_email || mark.studentEmail);
        const createdBy = lower(mark.created_by);

        if (studentOwner) {
          return studentOwner === userEmail;
        }

        if (createdBy) {
          return createdBy === userEmail;
        }

        return true;
      })
    : marks.filter((mark) => visibleSubjectIds.has(normalizeId(mark.subject_id)));

  const calculateTermGPA = (termId) => {
    const termEnrollments = visibleEnrollments.filter((enrollment) => normalizeId(enrollment.term_id) === normalizeId(termId));
    if (termEnrollments.length === 0) return null;

    let totalWeightedPoints = 0;
    let totalCredits = 0;

    termEnrollments.forEach((enrollment) => {
      const subject = visibleSubjects.find((entry) => normalizeId(entry.id) === normalizeId(enrollment.subject_id));
      if (!subject) return;

      const averagePercentage = calculateSubjectAverage(subject.id, visibleMarks);
      if (averagePercentage === null) return;

      const credits = toNumber(subject.credits, 0);
      totalWeightedPoints += convertToGPA(averagePercentage) * credits;
      totalCredits += credits;
    });

    return totalCredits > 0 ? (totalWeightedPoints / totalCredits).toFixed(2) : null;
  };

  const calculateCumulativeGPA = () => {
    const uniqueTermIds = [...new Set(visibleEnrollments.map((enrollment) => normalizeId(enrollment.term_id)))];
    let totalWeightedPoints = 0;
    let totalCredits = 0;

    uniqueTermIds.forEach((termId) => {
      visibleEnrollments
        .filter((enrollment) => normalizeId(enrollment.term_id) === normalizeId(termId))
        .forEach((enrollment) => {
          const subject = visibleSubjects.find((entry) => normalizeId(entry.id) === normalizeId(enrollment.subject_id));
          if (!subject) return;

          const averagePercentage = calculateSubjectAverage(subject.id, visibleMarks);
          if (averagePercentage === null) return;

          const credits = toNumber(subject.credits, 0);
          totalWeightedPoints += convertToGPA(averagePercentage) * credits;
          totalCredits += credits;
        });
    });

    return totalCredits > 0 ? (totalWeightedPoints / totalCredits).toFixed(2) : "N/A";
  };

  const termsWithEnrollments = terms.filter((term) => visibleTermIds.has(normalizeId(term.id)));

  const displayedTerms =
    selectedTerm === "all"
      ? termsWithEnrollments
      : termsWithEnrollments.filter((term) => normalizeId(term.id) === normalizeId(selectedTerm));

  const cumulativeGPA = calculateCumulativeGPA();
  const totalCredits = visibleEnrollments.reduce((sum, enrollment) => {
    const subject = visibleSubjects.find((entry) => normalizeId(entry.id) === normalizeId(enrollment.subject_id));
    return sum + toNumber(subject?.credits, 0);
  }, 0);

  const subjectRiskProfiles = buildSubjectRiskProfiles({
    subjects: visibleSubjects,
    marks: visibleMarks,
    attendance: [],
    studySessions: [],
    assignments: [],
    assignmentSubmissions: [],
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-3xl font-bold text-blue-700">Gradebook</h1>
          <p className="mt-1 text-slate-600">Track enrolled courses, assessments, and term-wise grade points.</p>
        </div>

        <Button
          onClick={() => setShowPredictor(true)}
          className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
        >
          <Brain className="mr-2 h-4 w-4" />
          AI Grade Predictor
        </Button>
      </div>

      {showPredictor ? (
        <AIGradePredictor
          subjects={visibleSubjects}
          marks={visibleMarks}
          enrollments={visibleEnrollments}
          terms={termsWithEnrollments}
          onClose={() => setShowPredictor(false)}
        />
      ) : null}

      <div className="grid gap-4 md:grid-cols-4">
        <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50">
          <CardContent className="p-6 text-center">
            <Trophy className="mx-auto mb-3 h-10 w-10 text-blue-600" />
            <p className="text-3xl font-bold text-blue-700">{cumulativeGPA}</p>
            <p className="text-sm text-blue-600">Cumulative CGPA</p>
          </CardContent>
        </Card>

        <Card className="border-cyan-200 bg-gradient-to-br from-cyan-50 to-blue-50">
          <CardContent className="p-6 text-center">
            <BookOpen className="mx-auto mb-3 h-10 w-10 text-cyan-600" />
            <p className="text-3xl font-bold text-cyan-700">{totalCredits}</p>
            <p className="text-sm text-cyan-600">Enrolled Credits</p>
          </CardContent>
        </Card>

        <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50 to-green-50">
          <CardContent className="p-6 text-center">
            <Award className="mx-auto mb-3 h-10 w-10 text-emerald-600" />
            <p className="text-3xl font-bold text-emerald-700">{visibleMarks.length}</p>
            <p className="text-sm text-emerald-600">Total Assessments</p>
          </CardContent>
        </Card>

        <Card className="border-indigo-200 bg-gradient-to-br from-indigo-50 to-slate-50">
          <CardContent className="p-6 text-center">
            <Calendar className="mx-auto mb-3 h-10 w-10 text-indigo-600" />
            <p className="text-3xl font-bold text-indigo-700">{termsWithEnrollments.length}</p>
            <p className="text-sm text-indigo-600">Academic Terms</p>
          </CardContent>
        </Card>
      </div>

      {subjectRiskProfiles.length > 0 ? (
        <Card className="border-rose-200 bg-gradient-to-br from-rose-50 to-orange-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-rose-900">
              <Brain className="h-5 w-5" />
              Danger Score by Subject
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {subjectRiskProfiles.slice(0, 6).map((profile) => (
              <div key={profile.subjectId} className="rounded-2xl border border-rose-100 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{profile.subject.name}</p>
                    <p className="text-sm text-slate-500">Predicted final {profile.predictedFinal.toFixed(1)}%</p>
                  </div>
                  <Badge
                    className={
                      profile.riskLevel === "critical"
                        ? "bg-red-100 text-red-700"
                        : profile.riskLevel === "high"
                          ? "bg-orange-100 text-orange-700"
                          : profile.riskLevel === "medium"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-emerald-100 text-emerald-700"
                    }
                  >
                    {profile.dangerScore.toFixed(0)}/100
                  </Badge>
                </div>
                <div className="mt-3 text-sm text-slate-600">
                  {profile.dangerReasons[0] || "No major warning signal detected."}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card className="border-slate-200 bg-white/80 backdrop-blur-sm">
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-600" />
              <span className="text-sm font-medium text-slate-700">Filter by Term:</span>
            </div>

            <Select value={selectedTerm} onValueChange={setSelectedTerm}>
              <SelectTrigger className="w-full lg:w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Terms</SelectItem>
                {termsWithEnrollments.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {displayedTerms.length === 0 ? (
        <Card className="p-12 text-center">
          <GraduationCap className="mx-auto mb-4 h-16 w-16 text-slate-400" />
          <h3 className="mb-2 text-xl font-semibold text-slate-900">No enrolled courses yet</h3>
          <p className="text-slate-600">
            {isStudentView
              ? "Your gradebook will appear here after you enroll in a course and your teachers start adding marks."
              : "Create a term and enroll in subjects first. The gradebook will group them here automatically."}
          </p>
          {isStudentView ? (
            <Button onClick={() => navigate("/Enrollments")} className="mt-4 bg-gradient-to-r from-blue-600 to-indigo-600">
              View Enrollments
            </Button>
          ) : null}
        </Card>
      ) : (
        <div className="space-y-6">
          {displayedTerms.map((term) => {
            const termEnrollments = visibleEnrollments.filter((enrollment) => normalizeId(enrollment.term_id) === normalizeId(term.id));
            const courseCount = termEnrollments.length;
            const termCredits = termEnrollments.reduce((sum, enrollment) => {
              const subject = visibleSubjects.find((entry) => normalizeId(entry.id) === normalizeId(enrollment.subject_id));
              return sum + toNumber(subject?.credits, 0);
            }, 0);
            const termGPA = calculateTermGPA(term.id);

            return (
              <Card key={term.id} className="border-slate-200 bg-white/85 shadow-sm backdrop-blur-sm">
                <CardHeader className="border-b bg-gradient-to-r from-slate-50 to-indigo-50">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <CardTitle className="mb-2 text-xl">{term.name}</CardTitle>
                      <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
                        <Badge variant="outline" className="bg-blue-100 text-blue-700">
                          {term.status || "active"}
                        </Badge>
                        <span>{courseCount} courses</span>
                        <span>-</span>
                        <span>{termCredits} credits</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="mb-1 text-sm text-slate-600">Term CGPA</div>
                      <div className="flex items-center justify-end gap-2 text-3xl font-bold text-blue-700">
                        {termGPA || "N/A"}
                        {termGPA ? <TrendingUp className="h-6 w-6" /> : null}
                      </div>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-6">
                  <TermGradeTable enrollments={termEnrollments} subjects={visibleSubjects} marks={visibleMarks} />
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
