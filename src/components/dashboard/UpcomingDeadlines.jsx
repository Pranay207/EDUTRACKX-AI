import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, AlertTriangle } from "lucide-react";
import { format, differenceInDays, parseISO } from "date-fns";

export default function UpcomingDeadlines({ deadlines = [], subjects = [] }) {
  const getSubjectName = (subjectId) => {
    const subject = subjects.find((s) => s.id === subjectId);
    return subject?.name || "Unknown";
  };

  const getDaysUntil = (dueDate) => differenceInDays(parseISO(dueDate), new Date());

  const getUrgencyColor = (days) => {
    if (days < 0) return "bg-red-100 text-red-700 border-red-200";
    if (days === 0) return "bg-orange-100 text-orange-700 border-orange-200";
    if (days <= 3) return "bg-yellow-100 text-yellow-700 border-yellow-200";
    return "bg-blue-100 text-blue-700 border-blue-200";
  };

  return (
    <Card className="border-slate-200 bg-white/85 backdrop-blur-sm">
      <CardHeader className="pb-2 sm:pb-4">
        <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
          <Clock className="h-5 w-5" />
          Upcoming Deadlines
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4 sm:px-6 sm:pb-6">
        {deadlines.length === 0 ? (
          <div className="py-8 text-center text-slate-500">
            <Calendar className="mx-auto mb-3 h-12 w-12 opacity-50" />
            <p>No upcoming deadlines</p>
            <p className="text-sm">You're all caught up!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {deadlines.map((assignment) => {
              const daysUntil = getDaysUntil(assignment.due_date);

              return (
                <div
                  key={assignment.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 transition-all duration-200 hover:border-blue-300 hover:shadow-md"
                >
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-semibold text-slate-900 sm:text-[15px]">{assignment.title}</h4>
                      <p className="mt-1 text-xs text-slate-500">{getSubjectName(assignment.subject_id)}</p>
                    </div>
                    {daysUntil < 2 ? <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-orange-500" /> : null}
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <Badge variant="outline" className={`w-fit ${getUrgencyColor(daysUntil)}`}>
                      {daysUntil < 0
                        ? `${Math.abs(daysUntil)} days overdue`
                        : daysUntil === 0
                          ? "Due today"
                          : `${daysUntil} days left`}
                    </Badge>
                    <span className="text-xs text-slate-500">{format(parseISO(assignment.due_date), "MMM d, yyyy")}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
