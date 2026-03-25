import React from "react";
import { useQuery } from "@tanstack/react-query";
import { entities } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { Alert, AlertDescription } from "@/components/ui/alert";
import AttendanceStats from "../components/attendance/AttendanceStats";
import AttendanceChart from "../components/attendance/AttendanceChart";
import AttendanceHistory from "../components/attendance/AttendanceHistory";
import AttendanceCalendar from "../components/attendance/AttendanceCalendar";

export default function Attendance() {
  const { user } = useAuth();

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => entities.Subject.list(),
    initialData: [],
  });

  const { data: attendance = [] } = useQuery({
    queryKey: ["attendance"],
    queryFn: () => entities.AttendanceRecord.list("-date"),
    initialData: [],
  });

  const studentAttendance = attendance.filter((record) => {
    const recordEmail = String(record.student_email || record.created_by || "").toLowerCase();
    return recordEmail === String(user?.email || "").toLowerCase();
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Attendance Tracking</h1>
        <p className="mt-1 text-slate-600">View-only attendance records for your classes.</p>
      </div>

      <Alert className="border-blue-200 bg-blue-50">
        <AlertDescription>Attendance is marked by your teacher.</AlertDescription>
      </Alert>

      <AttendanceStats attendance={studentAttendance} subjects={subjects} />
      <AttendanceCalendar attendance={studentAttendance} subjects={subjects} readOnly />

      <div className="grid gap-6 lg:grid-cols-2">
        <AttendanceChart attendance={studentAttendance} subjects={subjects} />
        <AttendanceHistory attendance={studentAttendance} subjects={subjects} readOnly />
      </div>
    </div>
  );
}
