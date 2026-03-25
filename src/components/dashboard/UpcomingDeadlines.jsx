import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, AlertTriangle } from "lucide-react";
import { format, differenceInDays, parseISO } from "date-fns";

export default function UpcomingDeadlines({ deadlines = [], subjects = [] }) {
  const getSubjectName = (subjectId) => {
    const subject = subjects.find(s => s.id === subjectId);
    return subject?.name || "Unknown";
  };

  const getDaysUntil = (dueDate) => {
    return differenceInDays(parseISO(dueDate), new Date());
  };

  const getUrgencyColor = (days) => {
    if (days < 0) return "bg-red-100 text-red-700 border-red-200";
    if (days === 0) return "bg-orange-100 text-orange-700 border-orange-200";
    if (days <= 3) return "bg-yellow-100 text-yellow-700 border-yellow-200";
    return "bg-blue-100 text-blue-700 border-blue-200";
  };

  return (
    <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
      <CardHeader>
        <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Clock className="w-5 h-5" />
          Upcoming Deadlines
        </CardTitle>
      </CardHeader>
      <CardContent>
        {deadlines.length === 0 ? (
          <div className="text-center py-8 text-slate-500">
            <Calendar className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No upcoming deadlines</p>
            <p className="text-sm">You're all caught up! 🎉</p>
          </div>
        ) : (
          <div className="space-y-3">
            {deadlines.map(assignment => {
              const daysUntil = getDaysUntil(assignment.due_date);
              
              return (
                <div 
                  key={assignment.id} 
                  className="p-4 rounded-lg border border-slate-200 hover:border-blue-300 transition-all duration-200 hover:shadow-md bg-white"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h4 className="font-semibold text-slate-900 text-sm mb-1">
                        {assignment.title}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {getSubjectName(assignment.subject_id)}
                      </p>
                    </div>
                    {daysUntil < 2 && (
                      <AlertTriangle className="w-4 h-4 text-orange-500" />
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className={getUrgencyColor(daysUntil)}>
                      {daysUntil < 0
                        ? `${Math.abs(daysUntil)} days overdue`
                        : daysUntil === 0
                        ? "Due today"
                        : `${daysUntil} days left`}
                    </Badge>
                    <span className="text-xs text-slate-500">
                      {format(parseISO(assignment.due_date), "MMM d, yyyy")}
                    </span>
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
