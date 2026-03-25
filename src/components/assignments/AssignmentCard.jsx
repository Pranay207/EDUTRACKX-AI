import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreVertical, Edit, Trash2, Clock, Flag, CheckCircle, Upload, MessageSquareText } from "lucide-react";
import { format, differenceInDays, parseISO } from "date-fns";
import { awardPoints } from "../gamification/GamificationHooks";

export default function AssignmentCard({
  assignment,
  subjects,
  onEdit,
  onDelete,
  onStatusChange,
  isStudentView = false,
  submission = null,
  onOpenSubmission = null,
}) {
  const subject = subjects.find(s => s.id === assignment.subject_id);
  const daysUntil = differenceInDays(parseISO(assignment.due_date), new Date());
  const assessmentType = String(assignment.assessment_type || "assignment").toLowerCase();
  const assessmentTypeLabel = assessmentType.charAt(0).toUpperCase() + assessmentType.slice(1);

  const statusColors = {
    pending: "bg-yellow-100 text-yellow-700 border-yellow-200",
    in_progress: "bg-blue-100 text-blue-700 border-blue-200",
    completed: "bg-green-100 text-green-700 border-green-200",
    submitted: "bg-purple-100 text-purple-700 border-purple-200",
    overdue: "bg-red-100 text-red-700 border-red-200"
  };

  const priorityColors = {
    low: "bg-gray-100 text-gray-700",
    medium: "bg-blue-100 text-blue-700",
    high: "bg-orange-100 text-orange-700",
    urgent: "bg-red-100 text-red-700"
  };

  const getStatusDisplay = () => {
    if (daysUntil < 0 && assignment.status !== "completed" && assignment.status !== "submitted") {
      return { status: "overdue", label: "Overdue" };
    }
    return { status: assignment.status, label: assignment.status.replace('_', ' ') };
  };

  const handleStatusChange = async (id, newStatus) => {
    onStatusChange(id, newStatus);
    
    // Award points when assignment is completed
    if (newStatus === "completed") {
      const pointsEarned = assignment.priority === "urgent" ? 100 : 
                          assignment.priority === "high" ? 75 : 
                          assignment.priority === "medium" ? 50 : 25;
      
      await awardPoints(
        "assignment_completed",
        pointsEarned,
        `Completed: ${assignment.title}`,
        id
      );
    }
  };

  const statusDisplay = getStatusDisplay();
  const reviewStatus = String(submission?.review_status || "").toLowerCase();
  const hasFeedback = Boolean(submission?.teacher_feedback || submission?.awarded_score !== undefined && submission?.awarded_score !== null);
  const submissionStatusLabel =
    reviewStatus === "reviewed"
      ? "Reviewed"
      : reviewStatus === "resubmitted"
        ? "Resubmitted"
        : submission
          ? "Submitted"
          : "Pending";
  const submissionStatusClass =
    reviewStatus === "reviewed"
      ? "bg-emerald-100 text-emerald-700 border-emerald-200"
      : submission
        ? "bg-blue-100 text-blue-700 border-blue-200"
        : "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <Card className="bg-white/80 backdrop-blur-sm border-slate-200 hover:shadow-lg transition-all duration-300">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              {subject && (
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: subject.color }}
                />
              )}
              <span className="text-sm font-medium text-slate-600">
                {subject?.name || "Unknown Subject"}
              </span>
            </div>
            <CardTitle className="text-lg leading-tight">{assignment.title}</CardTitle>
          </div>
          {isStudentView ? null : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEdit(assignment)}>
                  <Edit className="w-4 h-4 mr-2" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onDelete(assignment.id)} className="text-red-600">
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </CardHeader>

      <CardContent>
        {assignment.description && (
          <p className="text-sm text-slate-600 mb-4 line-clamp-2">
            {assignment.description}
          </p>
        )}

        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <Clock className="w-4 h-4 text-slate-400" />
            <span className="text-slate-600">
              Due: {format(parseISO(assignment.due_date), 'MMM d, yyyy')}
            </span>
            {daysUntil >= 0 ? (
              <Badge variant="outline" className="ml-auto">
                {daysUntil === 0 ? "Today" : `${daysUntil}d left`}
              </Badge>
            ) : (
              <Badge variant="outline" className="ml-auto bg-red-50 text-red-700 border-red-200">
                {Math.abs(daysUntil)}d overdue
              </Badge>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <Badge
              variant="outline"
              className={isStudentView ? "bg-indigo-100 text-indigo-700 border-indigo-200" : priorityColors[assignment.priority]}
            >
              {isStudentView ? assessmentTypeLabel : (
                <>
                  <Flag className="w-3 h-3 mr-1" />
                  {assignment.priority}
                </>
              )}
            </Badge>
            <Badge
              variant="outline"
              className={isStudentView ? submissionStatusClass : statusColors[statusDisplay.status]}
            >
              {isStudentView ? submissionStatusLabel : statusDisplay.label}
            </Badge>
          </div>

          {isStudentView ? (
            <div className="space-y-3 pt-2">
              {submission?.submitted_at ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                  <p className="font-medium text-slate-900">
                    Submitted on {format(new Date(submission.submitted_at), "MMM d, yyyy")}
                  </p>
                  {submission.awarded_score !== undefined && submission.awarded_score !== null ? (
                    <p className="mt-1">
                      Score: {submission.awarded_score}/{assignment.max_marks || 100}
                    </p>
                  ) : null}
                  {submission.reviewed_at ? (
                    <p className="mt-1 text-xs text-slate-500">
                      Reviewed on {format(new Date(submission.reviewed_at), "MMM d, yyyy")}
                    </p>
                  ) : null}
                  {submission.difficulty_rating ? (
                    <p className="mt-1 text-xs text-slate-500">
                      Difficulty: {submission.difficulty_rating}/5
                    </p>
                  ) : null}
                  {submission.time_taken_minutes ? (
                    <p className="mt-1 text-xs text-slate-500">
                      Time taken: {submission.time_taken_minutes} min
                    </p>
                  ) : null}
                  {hasFeedback ? (
                    <div className="mt-2 flex items-start gap-2">
                      <MessageSquareText className="mt-0.5 h-4 w-4 text-indigo-500" />
                      <p className="line-clamp-3">{submission.teacher_feedback || "Teacher review recorded."}</p>
                    </div>
                  ) : null}
                </div>
              ) : null}
              <Button
                size="sm"
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
                onClick={() => onOpenSubmission?.(assignment)}
              >
                <Upload className="mr-2 h-4 w-4" />
                {submission ? "Update Submission" : "Submit Assignment"}
              </Button>
            </div>
          ) : assignment.status !== "completed" && assignment.status !== "submitted" && (
            <div className="flex gap-2 pt-2">
              {assignment.status === "pending" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 text-blue-600 hover:bg-blue-50 border-blue-300"
                  onClick={() => handleStatusChange(assignment.id, "in_progress")}
                >
                  Start
                </Button>
              )}
              {assignment.status === "in_progress" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 text-green-600 hover:bg-green-50 border-green-300"
                  onClick={() => handleStatusChange(assignment.id, "completed")}
                >
                  <CheckCircle className="w-4 h-4 mr-1" />
                  Complete
                </Button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
