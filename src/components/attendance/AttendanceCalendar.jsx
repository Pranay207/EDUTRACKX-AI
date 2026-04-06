import React, { useState } from "react";
import { entities, auth, appLogs } from "@/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronLeft, ChevronRight, CheckCircle2, XCircle, Clock, MinusCircle, CalendarDays, AlertTriangle } from "lucide-react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameDay, isToday, isFuture } from "date-fns";

const RECORD_STATUS_CONFIG = {
  present:  { label: "Present",  color: "bg-green-500",  light: "bg-green-100 text-green-700 border-green-300",  icon: CheckCircle2 },
  absent:   { label: "Absent",   color: "bg-red-500",    light: "bg-red-100 text-red-700 border-red-300",         icon: XCircle },
  late:     { label: "Late",     color: "bg-yellow-500", light: "bg-yellow-100 text-yellow-700 border-yellow-300", icon: Clock },
  excused:  { label: "Excused",  color: "bg-blue-500",   light: "bg-blue-100 text-blue-700 border-blue-300",      icon: MinusCircle },
};

const DAY_STATUS_CONFIG = {
  ...RECORD_STATUS_CONFIG,
  full_absent: {
    label: "Full-day Absent",
    color: "bg-yellow-500",
    light: "bg-yellow-100 text-yellow-700 border-yellow-300",
    icon: AlertTriangle,
  },
};

export default function AttendanceCalendar({ attendance, subjects, readOnly = false }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [selectedDay, setSelectedDay] = useState(null);
  const [markingDate, setMarkingDate] = useState(null);
  const [markingStatus, setMarkingStatus] = useState("present");
  const [markingSubject, setMarkingSubject] = useState("");

  const queryClient = useQueryClient();

  const saveMutation = useMutation({
    mutationFn: (data) => entities.AttendanceRecord.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      setMarkingDate(null);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => entities.AttendanceRecord.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      setMarkingDate(null);
    },
  });

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startDayOfWeek = getDay(monthStart); // 0 = Sunday

  const filteredAttendance = selectedSubject === "all"
    ? attendance
    : attendance.filter(a => a.subject_id === selectedSubject);

  const getRecordsForDay = (day) => {
    return filteredAttendance.filter(a => isSameDay(new Date(a.date), day));
  };

  const getDayStatus = (day) => {
    const records = getRecordsForDay(day);
    if (records.length === 0) return null;
    // If multiple subjects, show mixed or dominant status
    if (records.every(r => r.status === "present")) return "present";
    if (records.every(r => r.status === "absent")) return "full_absent";
    if (records.some(r => r.status === "absent")) return "absent";
    if (records.some(r => r.status === "late")) return "late";
    if (records.some(r => r.status === "excused")) return "excused";
    return "present";
  };

  const handleDayClick = (day) => {
    if (isFuture(day)) return;
    setSelectedDay(day);
  };

  const handleMarkAttendance = (day) => {
    setMarkingDate(day);
    setMarkingStatus("present");
    setMarkingSubject(subjects[0]?.id || "");
    setSelectedDay(null);
  };

  const handleSaveMark = () => {
    if (!markingSubject) return;
    const dateStr = format(markingDate, 'yyyy-MM-dd');
    // Check if record exists for this subject+date
    const existing = attendance.find(
      a => a.subject_id === markingSubject && isSameDay(new Date(a.date), markingDate)
    );
    if (existing) {
      updateMutation.mutate({ id: existing.id, data: { status: markingStatus } });
    } else {
      saveMutation.mutate({ subject_id: markingSubject, date: dateStr, status: markingStatus });
    }
  };

  const prevMonth = () => setCurrentMonth(d => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const nextMonth = () => setCurrentMonth(d => new Date(d.getFullYear(), d.getMonth() + 1, 1));

  // Summary for current month
  const monthRecords = filteredAttendance.filter(a => {
    const d = new Date(a.date);
    return d.getMonth() === currentMonth.getMonth() && d.getFullYear() === currentMonth.getFullYear();
  });
  const monthStats = {
    present: monthRecords.filter(r => r.status === "present").length,
    absent: monthRecords.filter(r => r.status === "absent").length,
    late: monthRecords.filter(r => r.status === "late").length,
    excused: monthRecords.filter(r => r.status === "excused").length,
  };

  return (
    <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
      <CardHeader className="border-b">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-blue-600" />
            Monthly Attendance Calendar
          </CardTitle>
          <Select value={selectedSubject} onValueChange={setSelectedSubject}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {subjects.map(s => (
                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>

      <CardContent className="pt-6 space-y-4">
        {/* Month Navigation */}
        <div className="flex items-center justify-between">
          <Button variant="outline" size="icon" onClick={prevMonth}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <h3 className="text-xl font-bold text-slate-900">
            {format(currentMonth, 'MMMM yyyy')}
          </h3>
          <Button variant="outline" size="icon" onClick={nextMonth}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {/* Monthly Stats */}
        <div className="grid grid-cols-4 gap-2">
          {Object.entries(RECORD_STATUS_CONFIG).map(([key, cfg]) => (
            <div key={key} className={`p-2 rounded-lg border text-center ${cfg.light}`}>
              <div className="text-xl font-bold">{monthStats[key]}</div>
              <div className="text-xs">{cfg.label}</div>
            </div>
          ))}
        </div>

        {/* Day Headers */}
        <div className="grid grid-cols-7 gap-1">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
            <div key={d} className="text-center text-xs font-semibold text-slate-500 py-2">{d}</div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1">
          {/* Empty cells before month start */}
          {Array.from({ length: startDayOfWeek }).map((_, i) => (
            <div key={`empty-${i}`} />
          ))}

          {daysInMonth.map(day => {
            const status = getDayStatus(day);
            const records = getRecordsForDay(day);
            const future = isFuture(day);
            const todayFlag = isToday(day);
            const selected = selectedDay && isSameDay(selectedDay, day);
            const cfg = status ? DAY_STATUS_CONFIG[status] : null;

            return (
              <button
                key={day.toISOString()}
                onClick={() => handleDayClick(day)}
                disabled={future}
                className={`
                  relative rounded-xl p-1 aspect-square flex flex-col items-center justify-center transition-all
                  ${future ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer hover:scale-105'}
                  ${todayFlag ? 'ring-2 ring-blue-500 ring-offset-1' : ''}
                  ${selected ? 'ring-2 ring-purple-500 ring-offset-1' : ''}
                  ${cfg ? cfg.color + ' text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}
                `}
              >
                <span className="text-sm font-semibold">{format(day, 'd')}</span>
                {records.length > 1 && (
                  <span className="text-[9px] font-bold opacity-80">{records.length}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-3 pt-2">
          {Object.entries(DAY_STATUS_CONFIG).map(([key, cfg]) => (
            <div key={key} className="flex items-center gap-1.5">
              <div className={`w-3 h-3 rounded-full ${cfg.color}`} />
              <span className="text-xs text-slate-600">{cfg.label}</span>
            </div>
          ))}
        </div>

        {/* Day Detail Panel */}
        {selectedDay && !markingDate && (
          <div className="border rounded-xl p-4 bg-slate-50 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-slate-900">
                {format(selectedDay, 'EEEE, MMMM d, yyyy')}
              </h4>
              {!readOnly ? (
                <Button size="sm" onClick={() => handleMarkAttendance(selectedDay)}
                  className="bg-gradient-to-r from-blue-600 to-indigo-600 text-xs">
                  + Mark Attendance
                </Button>
              ) : null}
            </div>
            {getRecordsForDay(selectedDay).length === 0 ? (
              <p className="text-sm text-slate-500">No attendance records for this day.</p>
            ) : (
              <div className="space-y-2">
                {getRecordsForDay(selectedDay).map(record => {
                  const subject = subjects.find(s => s.id === record.subject_id);
                  const cfg = RECORD_STATUS_CONFIG[record.status];
                  return (
                    <div key={record.id} className="flex items-center justify-between p-2 bg-white rounded-lg border">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: subject?.color }} />
                        <span className="text-sm font-medium">{subject?.name || "Unknown"}</span>
                      </div>
                      <Badge variant="outline" className={`text-xs ${cfg?.light}`}>
                        {cfg?.label}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Mark Attendance Panel */}
        {!readOnly && markingDate && (
          <div className="border-2 border-blue-200 rounded-xl p-4 bg-blue-50 space-y-3">
            <h4 className="font-semibold text-slate-900">
              Mark Attendance - {format(markingDate, "MMMM d, yyyy")}
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-700 mb-1 block">Subject</label>
                <Select value={markingSubject} onValueChange={setMarkingSubject}>
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map(s => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 mb-1 block">Status</label>
                <div className="flex gap-1 flex-wrap">
                  {Object.entries(RECORD_STATUS_CONFIG).map(([key, cfg]) => (
                    <button
                      key={key}
                      onClick={() => setMarkingStatus(key)}
                      className={`px-2 py-1 rounded-lg text-xs font-semibold border transition-all ${
                        markingStatus === key ? cfg.color + ' text-white border-transparent' : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {cfg.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setMarkingDate(null)}>Cancel</Button>
              <Button size="sm" onClick={handleSaveMark}
                disabled={!markingSubject || saveMutation.isPending || updateMutation.isPending}
                className="bg-gradient-to-r from-blue-600 to-indigo-600">
                {saveMutation.isPending || updateMutation.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
