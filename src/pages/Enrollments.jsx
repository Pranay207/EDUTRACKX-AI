import React, { useState } from "react";
import { entities, auth, appLogs } from "@/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  GraduationCap, Plus, Calendar, BookOpen, 
  TrendingUp, Award, Clock, CheckCircle, XCircle 
} from "lucide-react";
import { isValid, isWithinInterval, parseISO } from "date-fns";
import EnrollmentForm from "../components/enrollments/EnrollmentForm";
import TermForm from "../components/enrollments/TermForm";
import TermCard from "../components/enrollments/TermCard";

export default function Enrollments() {
  const { user } = useAuth();
  const normalizeId = (value) => (value === null || value === undefined ? "" : String(value));
  const parseSafeDate = (value) => {
    if (!value) return null;
    const parsed = parseISO(value);
    return isValid(parsed) ? parsed : null;
  };
  const [showTermForm, setShowTermForm] = useState(false);
  const [showEnrollmentForm, setShowEnrollmentForm] = useState(false);
  const [editingTerm, setEditingTerm] = useState(null);
  const [selectedTerm, setSelectedTerm] = useState(null);

  const queryClient = useQueryClient();
  const isAdmin = String(user?.role || "").toLowerCase() === "admin";

  const { data: terms = [] } = useQuery({
    queryKey: ['terms'],
    queryFn: () => entities.Term.list('-start_date'),
    initialData: [],
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: () => entities.Subject.list(),
    initialData: [],
  });

  const { data: enrollments = [] } = useQuery({
    queryKey: ['enrollments'],
    queryFn: () => entities.Enrollment.list(),
    initialData: [],
  });

  const { data: marks = [] } = useQuery({
    queryKey: ['marks'],
    queryFn: () => entities.Mark.list('-date'),
    initialData: [],
  });

  const deleteTermMutation = useMutation({
    mutationFn: async (id) => {
      const relatedEnrollments = enrollments.filter(
        (enrollment) => normalizeId(enrollment.term_id) === normalizeId(id)
      );

      if (relatedEnrollments.length > 0) {
        await Promise.all(relatedEnrollments.map((enrollment) => entities.Enrollment.delete(enrollment.id)));
      }

      return entities.Term.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['terms'] });
      queryClient.invalidateQueries({ queryKey: ['enrollments'] });
    },
    onError: (error) => {
      alert(error?.message || "Unable to delete this term right now.");
    },
  });

  const updateEnrollmentMutation = useMutation({
    mutationFn: ({ id, data }) => entities.Enrollment.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enrollments'] });
    },
    onError: (error) => {
      alert(error?.message || "Unable to update this enrollment right now.");
    },
  });

  const deleteEnrollmentMutation = useMutation({
    mutationFn: (id) => entities.Enrollment.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enrollments'] });
    },
    onError: (error) => {
      alert(error?.message || "Unable to delete this enrollment right now.");
    },
  });

  // Get current active term
  const activeTerm = terms.find(term => {
    if (term.status === "active") return true;
    const now = new Date();
    const start = parseSafeDate(term.start_date);
    const end = parseSafeDate(term.end_date);
    if (!start || !end) return false;
    return isWithinInterval(now, { start, end });
  });

  const visibleTerms = isAdmin
    ? terms
    : terms.filter((term) =>
        enrollments.some((enrollment) => normalizeId(enrollment.term_id) === normalizeId(term.id))
      );

  const activeVisibleTerm = visibleTerms.find(
    (term) => normalizeId(term.id) === normalizeId(activeTerm?.id)
  );

  const getEnrollmentsForTerm = (termId) => {
    return enrollments.filter(e => normalizeId(e.term_id) === normalizeId(termId));
  };

  const getSubjectById = (subjectId) => {
    return subjects.find(s => normalizeId(s.id) === normalizeId(subjectId));
  };

  const calculateTermGPA = (termId) => {
    const termEnrollments = enrollments.filter(e => 
      normalizeId(e.term_id) === normalizeId(termId) && e.status === "completed" && e.gpa_points
    );
    
    if (termEnrollments.length === 0) return null;

    const totalCredits = termEnrollments.reduce((sum, e) => {
      const subject = getSubjectById(e.subject_id);
      return sum + (subject?.credits || 0);
    }, 0);

    const weightedGPA = termEnrollments.reduce((sum, e) => {
      const subject = getSubjectById(e.subject_id);
      return sum + (e.gpa_points * (subject?.credits || 0));
    }, 0);

    return totalCredits > 0 ? (weightedGPA / totalCredits).toFixed(2) : null;
  };

  const handleEditTerm = (term) => {
    setEditingTerm(term);
    setShowTermForm(true);
  };

  const handleDeleteTerm = (id) => {
    const termEnrollments = enrollments.filter(e => normalizeId(e.term_id) === normalizeId(id));
    if (termEnrollments.length > 0) {
      if (!window.confirm("This term has enrollments. Deleting it will also delete all enrollments. Continue?")) {
        return;
      }
    } else {
      if (!window.confirm("Delete this term?")) return;
    }
    deleteTermMutation.mutate(id);
  };

  const handleDropEnrollment = (id) => {
    if (window.confirm("Drop this course?")) {
      updateEnrollmentMutation.mutate({ id, data: { status: "dropped" } });
    }
  };

  const handleDeleteEnrollment = (id) => {
    if (window.confirm("Delete this enrollment?")) {
      deleteEnrollmentMutation.mutate(id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
            Course Enrollments
          </h1>
          <p className="text-gray-600 mt-1">
            {isAdmin ? "Manage academic terms and course enrollments" : "View and manage your course enrollments"}
          </p>
        </div>
        <div className="flex gap-3">
          {isAdmin ? (
            <Button
              onClick={() => {
                setEditingTerm(null);
                setShowTermForm(true);
              }}
              variant="outline"
              className="border-purple-300 text-purple-700 hover:bg-purple-50"
            >
              <Calendar className="w-4 h-4 mr-2" />
              Add Term
            </Button>
          ) : null}
          <Button
            onClick={() => {
              if (terms.length === 0) {
                alert("Please create a term first");
                return;
              }
              setShowEnrollmentForm(true);
            }}
            className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
          >
            <Plus className="w-4 h-4 mr-2" />
            Enroll in Course
          </Button>
        </div>
      </div>

      {/* Forms */}
      {showTermForm && (
        <TermForm
          term={editingTerm}
          onClose={() => {
            setShowTermForm(false);
            setEditingTerm(null);
          }}
        />
      )}

      {showEnrollmentForm && (
        <EnrollmentForm
          terms={terms}
          subjects={subjects}
          enrollments={enrollments}
          preSelectedTerm={selectedTerm}
          onClose={() => {
            setShowEnrollmentForm(false);
            setSelectedTerm(null);
          }}
        />
      )}

      {/* Active Term Alert */}
      {activeVisibleTerm && (
        <Alert className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-300">
          <GraduationCap className="w-4 h-4 text-blue-600" />
          <AlertDescription>
            <span className="font-semibold">Current Term: {activeVisibleTerm.name}</span>
            {" "}• {getEnrollmentsForTerm(activeVisibleTerm.id).filter(e => e.status === "enrolled").length} active enrollments
          </AlertDescription>
        </Alert>
      )}

      {/* Terms Grid */}
      {isAdmin && terms.length === 0 ? (
        <Card className="p-12 text-center">
          <Calendar className="w-16 h-16 mx-auto mb-4 text-slate-400" />
          <h3 className="text-xl font-semibold text-slate-900 mb-2">No Terms Yet</h3>
          <p className="text-slate-600 mb-4">
            Create your first academic term to start enrolling in courses
          </p>
          <Button
            onClick={() => setShowTermForm(true)}
            className="bg-gradient-to-r from-purple-600 to-blue-600"
          >
            <Calendar className="w-4 h-4 mr-2" />
            Create First Term
          </Button>
        </Card>
      ) : !isAdmin && enrollments.length === 0 ? (
        <Card className="p-12 text-center">
          <GraduationCap className="w-16 h-16 mx-auto mb-4 text-slate-400" />
          <h3 className="text-xl font-semibold text-slate-900 mb-2">No Enrollments Yet</h3>
          <p className="text-slate-600 mb-4">
            Your account is new, so no courses are attached yet. Enroll in a course to start seeing your term details.
          </p>
          <Button
            onClick={() => {
              if (terms.length === 0) {
                alert("No academic term has been created yet. Please contact your admin.");
                return;
              }
              setShowEnrollmentForm(true);
            }}
            className="bg-gradient-to-r from-blue-600 to-indigo-600"
          >
            <Plus className="w-4 h-4 mr-2" />
            Enroll in First Course
          </Button>
        </Card>
      ) : (
        <div className="space-y-6">
          {visibleTerms.map(term => {
            const termEnrollments = getEnrollmentsForTerm(term.id);
            const activeEnrollments = termEnrollments.filter(e => e.status === "enrolled");
            const completedEnrollments = termEnrollments.filter(e => e.status === "completed");
            const termGPA = calculateTermGPA(term.id);
            const isActive = activeVisibleTerm?.id === term.id;

            return (
              <TermCard
                key={term.id}
                term={term}
                isActive={isActive}
                enrollments={termEnrollments}
                subjects={subjects}
                marks={marks}
                termGPA={termGPA}
                onEdit={handleEditTerm}
                onDelete={handleDeleteTerm}
                onEnroll={() => {
                  setSelectedTerm(term.id);
                  setShowEnrollmentForm(true);
                }}
                onDropEnrollment={handleDropEnrollment}
                onDeleteEnrollment={handleDeleteEnrollment}
              />
            );
          })}
        </div>
      )}

      {/* Overall Statistics */}
      {enrollments.length > 0 && (
        <div className="grid md:grid-cols-4 gap-4">
          <Card className="bg-gradient-to-br from-blue-50 to-cyan-50 border-blue-200">
            <CardContent className="p-6 text-center">
              <BookOpen className="w-10 h-10 mx-auto mb-3 text-blue-600" />
              <p className="text-3xl font-bold text-blue-700">
                {enrollments.filter(e => e.status === "enrolled").length}
              </p>
              <p className="text-sm text-blue-600">Active Enrollments</p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
            <CardContent className="p-6 text-center">
              <CheckCircle className="w-10 h-10 mx-auto mb-3 text-green-600" />
              <p className="text-3xl font-bold text-green-700">
                {enrollments.filter(e => e.status === "completed").length}
              </p>
              <p className="text-sm text-green-600">Completed Courses</p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-50 to-pink-50 border-purple-200">
            <CardContent className="p-6 text-center">
              <Award className="w-10 h-10 mx-auto mb-3 text-purple-600" />
              <p className="text-3xl font-bold text-purple-700">
                {visibleTerms.length}
              </p>
              <p className="text-sm text-purple-600">Total Terms</p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-orange-50 to-red-50 border-orange-200">
            <CardContent className="p-6 text-center">
              <TrendingUp className="w-10 h-10 mx-auto mb-3 text-orange-600" />
              <p className="text-3xl font-bold text-orange-700">
                {(() => {
                  const completedTerms = visibleTerms.filter(t => {
                    const gpa = calculateTermGPA(t.id);
                    return gpa !== null;
                  });
                  
                  if (completedTerms.length === 0) return "N/A";
                  
                  const avgGPA = completedTerms.reduce((sum, t) => {
                    return sum + parseFloat(calculateTermGPA(t.id));
                  }, 0) / completedTerms.length;
                  
                  return avgGPA.toFixed(2);
                })()}
              </p>
              <p className="text-sm text-orange-600">Cumulative GPA</p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
