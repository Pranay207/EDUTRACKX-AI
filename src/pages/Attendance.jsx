import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { entities } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { normalizeStudentIdentity } from "@/lib/portalData";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import AttendanceStats from "../components/attendance/AttendanceStats";
import AttendanceChart from "../components/attendance/AttendanceChart";
import AttendanceHistory from "../components/attendance/AttendanceHistory";
import AttendanceCalendar from "../components/attendance/AttendanceCalendar";
import {
  collectBrowserAttendanceProof,
  createAttendanceCheckin,
  listAttendanceCheckins,
  listAttendanceSessions,
  validateAttendanceCode,
} from "@/lib/liveAttendance";

export default function Attendance() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [liveCode, setLiveCode] = useState("");
  const [checkInMessage, setCheckInMessage] = useState("");
  const [isCheckingIn, setIsCheckingIn] = useState(false);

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

  const { data: enrollments = [] } = useQuery({
    queryKey: ["enrollments"],
    queryFn: () => entities.Enrollment.list(),
    initialData: [],
  });

  const normalizedStudentEmail = normalizeStudentIdentity(user?.email);
  const normalizedStudentId = String(user?.student_id || user?.studentId || user?.id || "").trim().toLowerCase();
  const normalizedRollNumber = String(user?.roll_number || user?.rollNumber || "").trim().toLowerCase();

  const studentEnrollments = useMemo(
    () =>
      enrollments.filter((enrollment) => {
        const enrollmentEmail = normalizeStudentIdentity(enrollment.student_email || enrollment.created_by);
        const enrollmentId = String(enrollment.student_id || enrollment.created_by_id || "");
        const enrollmentRollNumber = String(enrollment.roll_number || enrollment.rollNumber || "").trim().toLowerCase();
        const studentEmailAlias = normalizedStudentEmail.includes("@") ? normalizedStudentEmail.split("@")[0] : normalizedStudentEmail;
        const enrollmentEmailAlias = enrollmentEmail.includes("@") ? enrollmentEmail.split("@")[0] : enrollmentEmail;

        return (
          String(enrollment.status || "").toLowerCase() !== "dropped" &&
          Boolean(
            (enrollmentEmail && enrollmentEmail === normalizedStudentEmail) ||
              (enrollmentEmailAlias && studentEmailAlias && enrollmentEmailAlias === studentEmailAlias) ||
              (enrollmentId && enrollmentId.toLowerCase() === normalizedStudentId) ||
              (enrollmentRollNumber && enrollmentRollNumber === normalizedRollNumber)
          )
        );
      }),
    [enrollments, normalizedRollNumber, normalizedStudentEmail, normalizedStudentId]
  );

  const studentSubjectIds = useMemo(
    () => new Set(studentEnrollments.map((enrollment) => String(enrollment.subject_id || enrollment.subjectId || ""))),
    [studentEnrollments]
  );

  const { data: allAttendanceSessions = [] } = useQuery({
    queryKey: ["attendance-sessions"],
    queryFn: () => listAttendanceSessions(),
    initialData: [],
    refetchInterval: 5000,
  });

  const openSessions = useMemo(
    () =>
      allAttendanceSessions.filter((session) => {
        const subjectId = String(session.subject_id || session.subjectId || "");
        return !session.finalizedAt && studentSubjectIds.has(subjectId) && new Date(session.expiresAt || 0).getTime() > Date.now();
      }),
    [allAttendanceSessions, studentSubjectIds]
  );

  const activeTeacherSessions = useMemo(
    () =>
      allAttendanceSessions.filter(
        (session) => !session.finalizedAt && new Date(session.expiresAt || 0).getTime() > Date.now()
      ),
    [allAttendanceSessions]
  );

  const liveSessionDebugMessage = useMemo(() => {
    if (openSessions.length > 0) {
      return "";
    }

    if (activeTeacherSessions.length === 0) {
      return "No teacher has an active live attendance session right now.";
    }

    if (studentEnrollments.length === 0) {
      return "This student account has no active enrollment linked yet, so live attendance cannot be shown.";
    }

    const activeSubjectIds = new Set(
      activeTeacherSessions.map((session) => String(session.subject_id || session.subjectId || ""))
    );

    const hasMatchingSubject = Array.from(studentSubjectIds).some((subjectId) => activeSubjectIds.has(subjectId));
    if (!hasMatchingSubject) {
      return "A teacher session is live, but not for one of this student's enrolled subjects.";
    }

    return "A live session exists, but this student account is still not matching the enrollment identity cleanly. Check the student's email, roll number, and subject enrollment.";
  }, [activeTeacherSessions, openSessions.length, studentEnrollments.length, studentSubjectIds]);

  const { data: allAttendanceCheckins = [] } = useQuery({
    queryKey: ["attendance-checkins"],
    queryFn: () => listAttendanceCheckins(),
    initialData: [],
    refetchInterval: openSessions.length > 0 ? 4000 : false,
  });

  const liveCheckins = useMemo(
    () =>
      allAttendanceCheckins.filter((checkin) => {
        const checkinEmail = normalizeStudentIdentity(checkin.student_email);
        const checkinId = String(checkin.student_id || "");
        const checkinRollNumber = String(checkin.roll_number || checkin.rollNumber || "").trim().toLowerCase();
        return Boolean(
          (checkinEmail && checkinEmail === normalizedStudentEmail) ||
            (checkinId && checkinId.toLowerCase() === normalizedStudentId) ||
            (checkinRollNumber && checkinRollNumber === normalizedRollNumber)
        );
      }),
    [allAttendanceCheckins, normalizedRollNumber, normalizedStudentEmail, normalizedStudentId]
  );

  const visibleSubjects = subjects.filter((subject) => studentSubjectIds.has(String(subject.id || subject.subjectId || "")));

  const studentAttendance = attendance.filter((record) => {
    const recordEmail = normalizeStudentIdentity(record.student_email || record.created_by);
    const recordId = String(record.student_id || record.created_by_id || "");
    const recordRollNumber = String(record.roll_number || record.rollNumber || "").trim().toLowerCase();

    return Boolean(
      (recordEmail && recordEmail === normalizedStudentEmail) ||
        (recordId && recordId.toLowerCase() === normalizedStudentId) ||
        (recordRollNumber && recordRollNumber === normalizedRollNumber)
    );
  });

  const mySessionCheckins = useMemo(
    () =>
      liveCheckins.filter((checkin) =>
        openSessions.some((session) => String(session.id || "") === String(checkin.attendance_session_id || ""))
      ),
    [liveCheckins, openSessions]
  );

  const handleLiveCheckIn = async () => {
    const normalizedCode = String(liveCode || "").trim();
    if (!normalizedCode) {
      setCheckInMessage("Enter the live class code from your teacher.");
      return;
    }

    const matchingSession = openSessions.find((session) => validateAttendanceCode(session, normalizedCode));
    const codeValidation = matchingSession ? validateAttendanceCode(matchingSession, normalizedCode) : null;
    if (!matchingSession || !codeValidation?.valid) {
      setCheckInMessage("That class code is not active for one of your enrolled subjects.");
      return;
    }

    try {
      setIsCheckingIn(true);
      const browserProof = collectBrowserAttendanceProof();
      const suspiciousReasons = [
        ...(codeValidation?.suspiciousReasons || []),
        ...(browserProof?.suspiciousReasons || []),
      ];

      await createAttendanceCheckin({
        attendance_session_id: matchingSession.id,
        session_code: normalizedCode,
        subject_id: matchingSession.subject_id || matchingSession.subjectId,
        subject_name: matchingSession.subject_name || matchingSession.subjectName || "",
        teacher_email: matchingSession.teacher_email || "",
        date: matchingSession.date || "",
        student_email: user?.email || "",
        student_name: user?.full_name || "",
        student_id: user?.id || "",
        roll_number: user?.roll_number || user?.rollNumber || "",
        source: "student_portal",
        status: "pending",
        checked_in_at: new Date().toISOString(),
        code_slice_offset: codeValidation?.sliceOffset || 0,
        network_verified: browserProof?.networkVerified || false,
        network_connection_type: browserProof?.connectionType || "unknown",
        network_effective_type: browserProof?.effectiveType || "unknown",
        browser_platform: browserProof?.platform || "",
        browser_language: browserProof?.language || "",
        suspicious_reasons: suspiciousReasons,
        location_required: false,
        inside_geofence: true,
        distance_from_class_meters: 0,
        geofence_radius_meters: 0,
        location_accuracy_meters: 0,
        location_captured_at: "",
        student_latitude: null,
        student_longitude: null,
      });

      queryClient.invalidateQueries({ queryKey: ["attendance-checkins"] });
      setLiveCode("");
      setCheckInMessage(
        suspiciousReasons.length > 0
          ? "Check-in sent, but it was flagged for teacher review. Stay in class so your teacher can approve it."
          : "Check-in sent. Wait for your teacher to approve it before attendance is finalized."
      );
    } catch (error) {
      setCheckInMessage(error?.message || "Unable to join the live attendance session.");
    } finally {
      setIsCheckingIn(false);
    }
  };

  if (subjects.length === 0 && studentAttendance.length === 0 && openSessions.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-blue-700">Attendance Tracking</h1>
          <p className="mt-1 text-slate-600">View-only attendance records for your classes.</p>
        </div>

        <Card className="border-slate-200 bg-white/85">
          <CardContent className="p-12 text-center">
            <h3 className="text-xl font-semibold text-slate-900">No attendance yet</h3>
            <p className="mt-2 text-slate-600">
              Your attendance will appear here once you are enrolled in a class and your teacher starts marking records.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-blue-700">Attendance Tracking</h1>
        <p className="mt-1 text-slate-600">View-only attendance records for your classes.</p>
      </div>

      <Card className="border-slate-200 bg-white/85">
        <CardContent className="space-y-4 p-6">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Live Class Check-In</h3>
            <p className="mt-1 text-sm text-slate-600">
              Enter the rotating live class code from your teacher. You can only join sessions for subjects you are enrolled in, and your teacher must approve the check-in.
            </p>
          </div>

          {openSessions.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {openSessions.map((session) => (
                <Badge key={session.id} className="bg-blue-100 text-blue-700">
                  {(session.subject_name || "Class").toString()} live now
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No live attendance sessions are open for your enrolled classes right now.</p>
          )}

          {liveSessionDebugMessage ? (
            <Alert className="border-slate-200 bg-slate-50">
              <AlertDescription>{liveSessionDebugMessage}</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-col gap-3 md:flex-row">
            <Input
              value={liveCode}
              onChange={(event) => setLiveCode(event.target.value)}
              placeholder="Enter rotating class code"
              disabled={openSessions.length === 0 || isCheckingIn}
            />
            <Button type="button" onClick={handleLiveCheckIn} disabled={!liveCode.trim() || openSessions.length === 0 || isCheckingIn}>
              {isCheckingIn ? "Sending Check-In..." : "Join Session"}
            </Button>
          </div>

          {checkInMessage ? <p className="text-sm text-slate-500">{checkInMessage}</p> : null}

          {mySessionCheckins.length > 0 ? (
            <div className="space-y-2">
              {mySessionCheckins.map((checkin) => {
                const status = String(checkin.status || "pending").toLowerCase();
                return (
                  <div key={checkin.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3">
                    <div>
                      <p className="font-medium text-slate-900">{checkin.subject_name || "Class session"}</p>
                      <p className="text-xs text-slate-500">
                        Checked in from your student portal
                      </p>
                    </div>
                    <Badge
                      className={
                        status === "approved"
                          ? "bg-emerald-100 text-emerald-700"
                          : status === "rejected"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-700"
                      }
                    >
                      {status}
                    </Badge>
                  </div>
                );
              })}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Alert className="border-blue-200 bg-blue-50">
        <AlertDescription>Attendance is marked by your teacher. Join the live session with the class code, then wait for teacher approval and finalization.</AlertDescription>
      </Alert>

      {studentAttendance.length > 0 ? (
        <>
          <AttendanceStats attendance={studentAttendance} subjects={visibleSubjects} />
          <AttendanceCalendar attendance={studentAttendance} subjects={visibleSubjects} readOnly />

          <div className="grid gap-6 lg:grid-cols-2">
            <AttendanceChart attendance={studentAttendance} subjects={visibleSubjects} />
            <AttendanceHistory attendance={studentAttendance} subjects={visibleSubjects} readOnly />
          </div>
        </>
      ) : (
        <Card className="border-slate-200 bg-white/85">
          <CardContent className="p-10 text-center">
            <h3 className="text-xl font-semibold text-slate-900">No finalized attendance yet</h3>
            <p className="mt-2 text-slate-600">
              Join a live class session when your teacher opens one. Final attendance will appear here after the teacher approves and closes the session.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}



