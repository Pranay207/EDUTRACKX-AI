import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { calculateAttendancePercentage } from "@/lib/portalData";

export default function AttendanceChart({ attendance, subjects }) {
  const subjectData = subjects.map(subject => {
    const subjectAttendance = attendance.filter(a => a.subject_id === subject.id);
    const present = subjectAttendance.filter(
      (a) => a.status === "present" || a.status === "late" || a.status === "excused"
    ).length;
    const total = subjectAttendance.length;
    
    return {
      name: subject.name,
      percentage: total > 0 ? (calculateAttendancePercentage(subjectAttendance) ?? 0).toFixed(1) : 0,
      present,
      total,
      color: subject.color
    };
  }).filter(s => s.total > 0);

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg p-3 shadow-lg">
          <p className="font-semibold text-slate-900">{data.name}</p>
          <p className="text-sm text-slate-600">
            {data.present}/{data.total} classes
          </p>
          <p className="text-sm font-bold" style={{ color: data.color }}>
            {data.percentage}% attendance
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
      <CardHeader>
        <CardTitle className="text-lg font-bold">Subject-wise Attendance</CardTitle>
      </CardHeader>
      <CardContent>
        {subjectData.length > 0 ? (
          <>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={subjectData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percentage }) => `${name}: ${percentage}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="percentage"
                >
                  {subjectData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-4 space-y-2">
              {subjectData.map(subject => (
                <div key={subject.name} className="flex items-center justify-between p-2 rounded bg-slate-50">
                  <div className="flex items-center gap-2">
                    <div 
                      className="w-3 h-3 rounded-full" 
                      style={{ backgroundColor: subject.color }}
                    />
                    <span className="text-sm font-medium">{subject.name}</span>
                  </div>
                  <span className="text-sm font-bold">{subject.percentage}%</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="text-center py-12 text-slate-500">
            <p>No attendance data yet</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
