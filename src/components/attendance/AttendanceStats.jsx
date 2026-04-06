import React from "react";
import StatsCard from "../dashboard/StatsCard";
import { Calendar, CheckCircle, XCircle, Clock } from "lucide-react";
import { calculateAttendancePercentage } from "@/lib/portalData";

export default function AttendanceStats({ attendance, subjects }) {
  const calculateStats = () => {
    const total = attendance.length;
    const present = attendance.filter(a => a.status === "present" || a.status === "late" || a.status === "excused").length;
    const absent = attendance.filter(a => a.status === "absent").length;
    const late = attendance.filter(a => a.status === "late").length;
    
    const presentPercentage = calculateAttendancePercentage(attendance)?.toFixed(1) || 0;
    
    return { total, present, absent, late, presentPercentage };
  };

  const getWorstAttendanceSubject = () => {
    if (subjects.length === 0) return null;
    
    const subjectStats = subjects.map(subject => {
      const subjectAttendance = attendance.filter(a => a.subject_id === subject.id);
      const total = subjectAttendance.length;
      const percentage = total > 0 ? calculateAttendancePercentage(subjectAttendance) ?? 100 : 100;
      
      return { subject, percentage, total };
    }).filter(s => s.total > 0);

    if (subjectStats.length === 0) return null;
    
    const worst = subjectStats.reduce((min, curr) => 
      curr.percentage < min.percentage ? curr : min
    );

    return worst;
  };

  const stats = calculateStats();
  const worstSubject = getWorstAttendanceSubject();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      <StatsCard
        title="Overall Attendance"
        value={`${stats.presentPercentage}%`}
        subtitle={`${stats.present} of ${stats.total} classes`}
        icon={CheckCircle}
        color="green"
        trend={stats.presentPercentage >= 75 ? 5 : -3}
      />
      <StatsCard
        title="Present"
        value={stats.present}
        subtitle="Total present days"
        icon={CheckCircle}
        color="blue"
      />
      <StatsCard
        title="Absent"
        value={stats.absent}
        subtitle="Total absent days"
        icon={XCircle}
        color="red"
      />
      <StatsCard
        title="Late Arrivals"
        value={stats.late}
        subtitle="Times arrived late"
        icon={Clock}
        color="orange"
      />
    </div>
  );
}
