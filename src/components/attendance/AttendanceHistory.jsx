import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trash2 } from "lucide-react";
import { format, parseISO } from "date-fns";

export default function AttendanceHistory({ attendance, subjects, onDelete, readOnly = false }) {
  const getSubjectName = (subjectId) => {
    const subject = subjects.find(s => s.id === subjectId);
    return subject?.name || "Unknown";
  };

  const getSubjectColor = (subjectId) => {
    const subject = subjects.find(s => s.id === subjectId);
    return subject?.color || "#3B82F6";
  };

  const statusColors = {
    present: "bg-green-100 text-green-700 border-green-200",
    absent: "bg-red-100 text-red-700 border-red-200",
    late: "bg-orange-100 text-orange-700 border-orange-200",
    excused: "bg-blue-100 text-blue-700 border-blue-200"
  };

  return (
    <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
      <CardHeader>
        <CardTitle className="text-lg font-bold">Recent Attendance</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 max-h-[500px] overflow-y-auto">
          {attendance.slice(0, 20).map(record => (
            <div 
              key={record.id}
              className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white hover:shadow-md transition-all"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <div 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: getSubjectColor(record.subject_id) }}
                  />
                  <span className="font-semibold text-slate-900">
                    {getSubjectName(record.subject_id)}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className="text-slate-600">
                    {format(parseISO(record.date), 'MMM d, yyyy')}
                  </span>
                  <Badge variant="outline" className={statusColors[record.status]}>
                    {record.status}
                  </Badge>
                </div>
              </div>
              {!readOnly && onDelete ? (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onDelete(record.id)}
                >
                  <Trash2 className="w-4 h-4 text-red-500" />
                </Button>
              ) : null}
            </div>
          ))}
          {attendance.length === 0 && (
            <div className="text-center py-12 text-slate-500">
              <p>No attendance records yet</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
