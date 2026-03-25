
import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { Clock, Target, Flame, Award } from "lucide-react";
import { format, startOfWeek, endOfWeek, eachDayOfInterval, parseISO } from "date-fns";

export default function StudyStats({ studySessions, subjects, mode = "full" }) {
  const getTotalHours = () => {
    const total = studySessions.reduce((sum, s) => sum + s.duration_minutes, 0);
    return (total / 60).toFixed(1);
  };

  const getAverageFocus = () => {
    const sessionsWithFocus = studySessions.filter(s => s.focus_score);
    if (sessionsWithFocus.length === 0) return 0;
    const avg = sessionsWithFocus.reduce((sum, s) => sum + s.focus_score, 0) / sessionsWithFocus.length;
    return avg.toFixed(1);
  };

  const getWeeklyData = () => {
    const weekStart = startOfWeek(new Date());
    const weekEnd = endOfWeek(new Date());
    const days = eachDayOfInterval({ start: weekStart, end: weekEnd });

    return days.map(day => {
      const dayStr = format(day, 'yyyy-MM-dd');
      const daySessions = studySessions.filter(s => s.date === dayStr);
      const totalMinutes = daySessions.reduce((sum, s) => sum + s.duration_minutes, 0);
      
      return {
        day: format(day, 'EEE'),
        hours: (totalMinutes / 60).toFixed(1)
      };
    });
  };

  const getSubjectData = () => {
    return subjects.map(subject => {
      const subjectSessions = studySessions.filter(s => s.subject_id === subject.id);
      const totalMinutes = subjectSessions.reduce((sum, s) => sum + s.duration_minutes, 0);
      
      return {
        name: subject.name,
        hours: (totalMinutes / 60).toFixed(1),
        color: subject.color
      };
    }).filter(s => parseFloat(s.hours) > 0);
  };

  if (mode === "compact") {
    return (
      <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
        <CardHeader>
          <CardTitle className="text-lg">Quick Stats</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 rounded-lg bg-gradient-to-r from-purple-50 to-blue-50">
            <div className="flex items-center gap-2 mb-1">
              <Clock className="w-4 h-4 text-purple-600" />
              <p className="text-sm text-slate-600">Total Study Time</p>
            </div>
            <p className="text-2xl font-bold text-purple-700">{getTotalHours()}h</p>
          </div>
          
          <div className="p-4 rounded-lg bg-gradient-to-r from-green-50 to-emerald-50">
            <div className="flex items-center gap-2 mb-1">
              <Target className="w-4 h-4 text-green-600" />
              <p className="text-sm text-slate-600">Avg Focus Score</p>
            </div>
            <p className="text-2xl font-bold text-green-700">{getAverageFocus()}/10</p>
          </div>

          <div className="p-4 rounded-lg bg-gradient-to-r from-orange-50 to-amber-50">
            <div className="flex items-center gap-2 mb-1">
              <Flame className="w-4 h-4 text-orange-600" />
              <p className="text-sm text-slate-600">Total Sessions</p>
            </div>
            <p className="text-2xl font-bold text-orange-700">{studySessions.length}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* Weekly Progress */}
      <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
        <CardHeader>
          <CardTitle>This Week's Study Time</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={getWeeklyData()}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="day" stroke="#64748B" />
              <YAxis stroke="#64748B" />
              <Tooltip />
              <Line 
                type="monotone" 
                dataKey="hours" 
                stroke="#8B5CF6" 
                strokeWidth={3}
                dot={{ fill: '#8B5CF6', r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Subject Distribution */}
      <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
        <CardHeader>
          <CardTitle>Study Time by Subject</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={getSubjectData()}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" stroke="#64748B" style={{ fontSize: '12px' }} />
              <YAxis stroke="#64748B" />
              <Tooltip />
              <Bar dataKey="hours" radius={[8, 8, 0, 0]}>
                {getSubjectData().map((entry, index) => (
                  <Bar key={index} dataKey="hours" fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}