import React, { useMemo, useState } from "react";
import { entities } from "@/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Plus, Calendar as CalendarIcon, Filter } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/AuthContext";
import AssignmentForm from "../components/assignments/AssignmentForm";
import AssignmentCard from "../components/assignments/AssignmentCard";
import AssignmentCalendar from "../components/assignments/AssignmentCalendar";
import AssignmentSubmissionDialog from "../components/assignments/AssignmentSubmissionDialog";

export default function Assignments() {
  const { user } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [filterStatus, setFilterStatus] = useState("all");
  const [viewMode, setViewMode] = useState("list");
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [showSubmissionDialog, setShowSubmissionDialog] = useState(false);

  const queryClient = useQueryClient();
  const normalizedRole = String(user?.role || "student").toLowerCase();
  const isStudentView = normalizedRole !== "admin";
  const normalizedStudentEmail = String(user?.email || "").toLowerCase();

  const { data: assignments = [] } = useQuery({
    queryKey: ['assignments'],
    queryFn: () => entities.Assignment.list('-due_date'),
    initialData: [],
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: () => entities.Subject.list(),
    initialData: [],
  });

  const { data: enrollments = [] } = useQuery({
    queryKey: ["enrollments"],
    queryFn: () => entities.Enrollment.list(),
    initialData: [],
  });

  const { data: submissions = [] } = useQuery({
    queryKey: ["assignment-submissions"],
    queryFn: () => entities.AssignmentSubmission.list("-submitted_at"),
    initialData: [],
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => entities.Assignment.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.Assignment.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
    },
  });

  const handleEdit = (assignment) => {
    setEditingAssignment(assignment);
    setShowForm(true);
  };

  const handleOpenSubmission = (assignment) => {
    setSelectedAssignment(assignment);
    setShowSubmissionDialog(true);
  };

  const handleStatusChange = (id, newStatus) => {
    updateMutation.mutate({ id, data: { status: newStatus } });
  };

  const handleDelete = (id) => {
    if (window.confirm("Delete this assignment?")) {
      deleteMutation.mutate(id);
    }
  };

  const enrolledSubjectIds = useMemo(() => {
    if (!isStudentView || !normalizedStudentEmail) {
      return new Set();
    }

    return new Set(
      enrollments
        .filter((enrollment) => {
          const ownerEmail = String(
            enrollment.student_email || enrollment.studentEmail || enrollment.created_by || ""
          ).toLowerCase();
          return ownerEmail === normalizedStudentEmail && enrollment.status !== "dropped";
        })
        .map((enrollment) => String(enrollment.subject_id))
    );
  }, [enrollments, isStudentView, normalizedStudentEmail]);

  const visibleAssignments = useMemo(() => {
    if (!isStudentView) {
      return assignments;
    }

    if (!enrolledSubjectIds.size) {
      return [];
    }

    return assignments.filter((assignment) => enrolledSubjectIds.has(String(assignment.subject_id)));
  }, [assignments, enrolledSubjectIds, isStudentView]);

  const studentSubmissions = useMemo(
    () =>
      submissions.filter((submission) => {
        const ownerEmail = String(
          submission.student_email || submission.studentEmail || submission.created_by || ""
        ).toLowerCase();
        return ownerEmail === normalizedStudentEmail;
      }),
    [normalizedStudentEmail, submissions]
  );

  const submissionMap = useMemo(
    () =>
      new Map(
        studentSubmissions.map((submission) => [String(submission.assignment_id), submission])
      ),
    [studentSubmissions]
  );

  const filteredAssignments = filterStatus === "all"
    ? visibleAssignments
    : visibleAssignments.filter((assignment) => {
        if (!isStudentView) {
          return assignment.status === filterStatus;
        }

        const submission = submissionMap.get(String(assignment.id));
        if (filterStatus === "pending") {
          return !submission;
        }
        if (filterStatus === "submitted") {
          return Boolean(submission) && String(submission.review_status || "").toLowerCase() !== "reviewed";
        }
        if (filterStatus === "reviewed") {
          return String(submission?.review_status || "").toLowerCase() === "reviewed";
        }
        return true;
      });

  const statusCounts = {
    all: visibleAssignments.length,
    pending: isStudentView
      ? visibleAssignments.filter((assignment) => !submissionMap.has(String(assignment.id))).length
      : visibleAssignments.filter(a => a.status === "pending").length,
    in_progress: isStudentView
      ? visibleAssignments.filter((assignment) => {
          const submission = submissionMap.get(String(assignment.id));
          return Boolean(submission) && String(submission.review_status || "").toLowerCase() !== "reviewed";
        }).length
      : visibleAssignments.filter(a => a.status === "in_progress").length,
    completed: isStudentView
      ? visibleAssignments.filter((assignment) => String(submissionMap.get(String(assignment.id))?.review_status || "").toLowerCase() === "reviewed").length
      : visibleAssignments.filter(a => a.status === "completed" || a.status === "submitted").length,
  };

  const visibleSubjects = isStudentView ? subjects.filter((subject) => enrolledSubjectIds.has(String(subject.id))) : subjects;

  const selectedSubject = visibleSubjects.find(
    (subject) => String(subject.id) === String(selectedAssignment?.subject_id)
  );
  const selectedSubmission = selectedAssignment ? submissionMap.get(String(selectedAssignment.id)) || null : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-blue-700">
            {isStudentView ? "My Assignments" : "Assignments & Tasks"}
          </h1>
          <p className="text-slate-600 mt-1">
            {isStudentView
              ? "Upload your work, track review status, and read teacher feedback."
              : "Track and manage your academic assignments"}
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant={viewMode === "list" ? "default" : "outline"}
            onClick={() => setViewMode("list")}
          >
            <Filter className="w-4 h-4 mr-2" />
            List
          </Button>
          <Button
            variant={viewMode === "calendar" ? "default" : "outline"}
            onClick={() => setViewMode("calendar")}
          >
            <CalendarIcon className="w-4 h-4 mr-2" />
            Calendar
          </Button>
          {isStudentView ? null : (
            <Button
              onClick={() => {
                setEditingAssignment(null);
                setShowForm(true);
              }}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
            >
              <Plus className="w-4 h-4 mr-2" />
              New Assignment
            </Button>
          )}
        </div>
      </div>

      {/* Form Modal */}
      {showForm && (
        <AssignmentForm
          assignment={editingAssignment}
          subjects={visibleSubjects}
          onClose={() => {
            setShowForm(false);
            setEditingAssignment(null);
          }}
        />
      )}

      {showSubmissionDialog && selectedAssignment && selectedSubject ? (
        <AssignmentSubmissionDialog
          open={showSubmissionDialog}
          onOpenChange={setShowSubmissionDialog}
          assignment={selectedAssignment}
          subject={selectedSubject}
          existingSubmission={selectedSubmission}
        />
      ) : null}

      {viewMode === "list" ? (
        <>
          {/* Filter Tabs */}
          <Card className="p-4 bg-white/80 backdrop-blur-sm border-slate-200">
            <Tabs value={filterStatus} onValueChange={setFilterStatus}>
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="all">
                  All ({statusCounts.all})
                </TabsTrigger>
                <TabsTrigger value="pending">
                  Pending ({statusCounts.pending})
                </TabsTrigger>
                <TabsTrigger value="in_progress">
                  {isStudentView ? "Submitted" : "In Progress"} ({statusCounts.in_progress})
                </TabsTrigger>
                <TabsTrigger value="completed">
                  {isStudentView ? "Reviewed" : "Completed"} ({statusCounts.completed})
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </Card>

          {/* Assignments Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAssignments.map(assignment => (
              <AssignmentCard
                key={assignment.id}
                assignment={assignment}
                subjects={visibleSubjects}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onStatusChange={handleStatusChange}
                isStudentView={isStudentView}
                submission={submissionMap.get(String(assignment.id)) || null}
                onOpenSubmission={handleOpenSubmission}
              />
            ))}
          </div>

          {filteredAssignments.length === 0 && (
            <Card className="p-12 text-center">
              <p className="text-slate-600">
                {isStudentView
                  ? enrolledSubjectIds.size
                    ? "No assignments found for your enrolled subjects."
                    : "You are not enrolled in any courses yet, so there are no assignments to show."
                  : "No assignments found"}
              </p>
              {isStudentView && !enrolledSubjectIds.size ? (
                <Button onClick={() => (window.location.href = "/Enrollments")} variant="outline" className="mt-4">
                  View Enrollments
                </Button>
              ) : null}
              {isStudentView ? null : (
                <Button
                  onClick={() => setShowForm(true)}
                  variant="outline"
                  className="mt-4"
                >
                  Add Your First Assignment
                </Button>
              )}
            </Card>
          )}
        </>
      ) : (
        <AssignmentCalendar assignments={visibleAssignments} subjects={visibleSubjects} />
      )}
    </div>
  );
}



