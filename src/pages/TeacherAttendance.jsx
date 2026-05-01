import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Lock, LocateFixed, QrCode, Save, ShieldCheck, TimerReset } from "lucide-react";
import { entities } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  attendanceBelongsToStudent,
  buildTeacherStudentRows,
  calculateAttendancePercentage,
  filterTeacherSubjects,
  normalizeId,
  useAcademicEntities,
} from "@/lib/portalData";
import { buildAttendanceAlertMessage, resolveParentEmailForStudent } from "@/lib/communication";
import {
  buildDynamicAttendanceCode,
  createAttendanceCheckin,
  createAttendanceSession,
  formatDistanceMeters,
  getAttendanceCodeTimeLeft,
  isSessionLocationLocked,
  listAttendanceCheckins,
  listAttendanceSessions,
  isSessionCurrentlyOpen,
  updateAttendanceCheckin,
  updateAttendanceSession,
} from "@/lib/liveAttendance";

const STATUS_OPTIONS = ["present", "absent", "late", "excused"];
const LIVE_SESSION_DURATION_MINUTES = 2;

function createLiveSessionCode() {
  return Math.random().toString().slice(2, 8).padEnd(6, "0");
}

function getTimeRemainingLabel(expiresAt) {
  const remainingMs = new Date(expiresAt).getTime() - Date.now();
  if (remainingMs <= 0) {
    return "Expired";
  }

  const totalSeconds = Math.ceil(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")} left`;
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

export default function TeacherAttendance() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { subjects, marks, attendance, enrollments } = useAcademicEntities();
  const teacherSubjects = filterTeacherSubjects(subjects, user);
  const [selectedSubjectId, setSelectedSubjectId] = useState(normalizeId(teacherSubjects[0]?.id));
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [statusMap, setStatusMap] = useState({});
  const [scanValue, setScanValue] = useState("");
  const [scanMessage, setScanMessage] = useState("");
  const [countdownLabel, setCountdownLabel] = useState("");

  useEffect(() => {
    if (!teacherSubjects.length) {
      if (selectedSubjectId) {
        setSelectedSubjectId("");
      }
      return;
    }

    const hasSelectedSubject = teacherSubjects.some(
      (subject) => normalizeId(subject.id) === normalizeId(selectedSubjectId)
    );

    if (!hasSelectedSubject) {
      setSelectedSubjectId(normalizeId(teacherSubjects[0]?.id));
    }
  }, [selectedSubjectId, teacherSubjects]);

  useEffect(() => {
    setStatusMap({});
  }, [selectedDate, selectedSubjectId]);

  useEffect(() => {
    setScanValue("");
    setScanMessage("");
  }, [selectedDate, selectedSubjectId]);

  const selectedSubject =
    teacherSubjects.find((subject) => normalizeId(subject.id) === normalizeId(selectedSubjectId)) || teacherSubjects[0];

  const roster = useMemo(
    () =>
      buildTeacherStudentRows({
        subjects,
        teacherSubjects: selectedSubject ? [selectedSubject] : [],
        enrollments,
        marks,
        attendance,
      })
        .filter((student) => student.studentEmail || student.studentKey)
        .sort((left, right) => {
          const leftRoll = String(left.rollNumber || "");
          const rightRoll = String(right.rollNumber || "");
          if (leftRoll && rightRoll && leftRoll !== rightRoll) {
            return leftRoll.localeCompare(rightRoll, undefined, { numeric: true, sensitivity: "base" });
          }
          return String(left.studentName || "").localeCompare(String(right.studentName || ""), undefined, {
            sensitivity: "base",
          });
        }),
    [attendance, enrollments, marks, selectedSubject, subjects]
  );

  const existingRecords = attendance.filter(
    (record) =>
      normalizeId(record.subject_id) === normalizeId(selectedSubject?.id) &&
      String(record.date || "").startsWith(selectedDate)
  );

  const { data: allAttendanceSessions = [] } = useQuery({
    queryKey: ["attendance-sessions"],
    queryFn: () => listAttendanceSessions(),
    initialData: [],
    refetchInterval: 5000,
  });

  const liveSession = useMemo(() => {
    const matchingSessions = allAttendanceSessions
      .filter(
        (session) =>
          normalizeId(session.subject_id || session.subjectId) === normalizeId(selectedSubject?.id) &&
          String(session.date || "") === String(selectedDate || "") &&
          lower(session.teacher_email || session.teacherEmail) === lower(user?.email) &&
          !session.finalizedAt
      )
      .sort(
        (left, right) =>
          new Date(right.startedAt || right.created_date || 0).getTime() -
          new Date(left.startedAt || left.created_date || 0).getTime()
      );

    return matchingSessions[0] || null;
  }, [allAttendanceSessions, selectedDate, selectedSubject?.id, user?.email]);

  const { data: allAttendanceCheckins = [] } = useQuery({
    queryKey: ["attendance-checkins"],
    queryFn: () => listAttendanceCheckins(),
    initialData: [],
    refetchInterval: 4000,
  });

  const liveCheckins = useMemo(
    () =>
      liveSession
        ? allAttendanceCheckins.filter(
            (checkin) => String(checkin.attendance_session_id || "") === String(liveSession.id || "")
          )
        : [],
    [allAttendanceCheckins, liveSession]
  );

  const sessionMatchesSelection =
    liveSession &&
    normalizeId(liveSession.subject_id || liveSession.subjectId) === normalizeId(selectedSubject?.id) &&
    String(liveSession.date || "") === String(selectedDate || "");
  const hasPendingLiveSession = Boolean(sessionMatchesSelection) && Boolean(liveSession) && !liveSession?.finalizedAt;
  const liveSessionOpen = hasPendingLiveSession && isSessionCurrentlyOpen(liveSession);
  const sessionNeedsFinalization = hasPendingLiveSession && !liveSessionOpen;
  const pendingCheckins = liveCheckins.filter((checkin) => String(checkin.status || "pending").toLowerCase() === "pending");
  const approvedCheckins = liveCheckins.filter((checkin) => String(checkin.status || "").toLowerCase() === "approved");
  const rejectedCheckins = liveCheckins.filter((checkin) => String(checkin.status || "").toLowerCase() === "rejected");
  const approvedStudentKeys = new Set(
    roster
      .filter((student) => approvedCheckins.some((checkin) => attendanceBelongsToStudent(checkin, student)))
      .map((student) => student.studentKey)
  );
  const currentDynamicCode = sessionMatchesSelection ? buildDynamicAttendanceCode(liveSession) : "------";
  const codeRefreshInSeconds = sessionMatchesSelection ? getAttendanceCodeTimeLeft() : 0;

  useEffect(() => {
    if (!sessionMatchesSelection) {
      setCountdownLabel("");
      return undefined;
    }

    const updateCountdown = () => {
      setCountdownLabel(getTimeRemainingLabel(liveSession.expiresAt));
    };

    updateCountdown();
    const intervalId = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(intervalId);
  }, [liveSession, sessionMatchesSelection]);

  const persistAttendanceEntries = async (entries) => {
    const results = await Promise.all(
      entries.map(async ({ student, status, sessionMeta }) => {
        if (!student?.studentEmail && !student?.studentKey) {
          return null;
        }

        const existingRecord = existingRecords.find(
          (record) =>
            attendanceBelongsToStudent(record, student) &&
            normalizeId(record.subject_id) === normalizeId(selectedSubject?.id)
        );

        const payload = {
          subject_id: selectedSubject.id,
          date: selectedDate,
          status,
          student_email: student.studentEmail,
          student_name: student.studentName,
          student_id: student.studentKey,
          roll_number: student.rollNumber || "",
          ...sessionMeta,
        };

        if (existingRecord?.id) {
          const record = await entities.AttendanceRecord.update(existingRecord.id, payload);
          return {
            record,
            student,
            existingStatus: existingRecord.status || "",
            nextStatus: status,
          };
        }

        const record = await entities.AttendanceRecord.create(payload);
        return {
          record,
          student,
          existingStatus: "",
          nextStatus: status,
        };
      })
    );

    const absentTransitions = results.filter(
      (entry) =>
        entry &&
        String(entry.nextStatus || "").toLowerCase() === "absent" &&
        String(entry.existingStatus || "").toLowerCase() !== "absent"
    );

    await Promise.all(
      absentTransitions.map(async ({ record, student }) => {
        const parentEmail = resolveParentEmailForStudent(student, enrollments);
        const message = buildAttendanceAlertMessage({
          studentName: student.studentName,
          subjectName: selectedSubject?.name,
          date: selectedDate,
        });

        const studentNotification = await entities.SystemNotification.create({
          title: "Attendance Alert",
          message,
          target_email: student.studentEmail || "",
          channel: "in_app",
          audience: "students",
          status: "published",
          created_by: user?.email || "",
          student_email: student.studentEmail || "",
          subject_id: selectedSubject.id,
          attendance_record_id: record?.id || "",
        });

        await entities.NotificationDeliveryLog.create({
          source_type: "attendance",
          source_id: record?.id || "",
          notification_id: studentNotification.id,
          channel: "in_app",
          audience: "students",
          estimated_recipients: 1,
          delivery_status: "queued",
          created_by: user?.email || "",
          student_email: student.studentEmail || "",
        });

        if (parentEmail) {
          const parentNotification = await entities.SystemNotification.create({
            title: "Attendance Alert",
            message,
            target_email: parentEmail,
            channel: "in_app",
            audience: "parents",
            status: "published",
            created_by: user?.email || "",
            student_email: student.studentEmail || "",
            subject_id: selectedSubject.id,
            attendance_record_id: record?.id || "",
          });

          await Promise.all([
            entities.ParentCommunicationLog.create({
              teacher_email: user?.email || "",
              student_name: student.studentName,
              student_email: student.studentEmail || "",
              parent_email: parentEmail,
              message,
              subject_name: selectedSubject?.name || "",
              communication_type: "attendance_alert",
              related_date: selectedDate,
            }),
            entities.NotificationDeliveryLog.create({
              source_type: "attendance",
              source_id: record?.id || "",
              notification_id: parentNotification.id,
              channel: "whatsapp",
              audience: "parents",
              estimated_recipients: 1,
              delivery_status: "queued",
              created_by: user?.email || "",
              student_email: student.studentEmail || "",
              parent_email: parentEmail,
            }),
          ]);
        }
      })
    );
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSubject) return null;

      const entries = roster.map((student) => ({
        student,
        status: getCurrentStatusForStudent(student),
      }));

      await persistAttendanceEntries(entries);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notification-delivery-log"] });
      queryClient.invalidateQueries({ queryKey: ["parent-communication-log"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-checkins"] });
      setStatusMap({});
    },
  });

  const getCurrentStatusForStudent = (student) =>
    approvedStudentKeys.has(student.studentKey)
      ? "present"
      : statusMap[student.studentKey] ||
        existingRecords.find((record) => attendanceBelongsToStudent(record, student))?.status ||
        "present";

  const attendanceSummary = useMemo(
    () =>
      roster.reduce(
        (summary, student) => {
          const status = String(getCurrentStatusForStudent(student)).toLowerCase();
          summary.total += 1;
          if (status === "present") summary.present += 1;
          if (status === "absent") summary.absent += 1;
          if (status === "late") summary.late += 1;
          if (status === "excused") summary.excused += 1;
          return summary;
        },
        { total: 0, present: 0, absent: 0, late: 0, excused: 0 }
      ),
    [approvedStudentKeys, existingRecords, roster, statusMap]
  );

  const setAllStatuses = (status) => {
    setStatusMap(
      Object.fromEntries(
        roster
          .filter((student) => student.studentKey)
          .map((student) => [student.studentKey, status])
      )
    );
  };

  const qrMarkMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSubject) {
        throw new Error("Select a subject before scanning attendance.");
      }
      if (!liveSessionOpen || !liveSession?.id) {
        throw new Error("Start a live attendance session before capturing attendance.");
      }

      const normalizedScan = String(scanValue || "").trim().toLowerCase();
      const matchedStudent = roster.find((student) => {
        const email = String(student.studentEmail || "").toLowerCase();
        const rollNumber = String(student.rollNumber || "").toLowerCase();
        const studentKey = String(student.studentKey || "").toLowerCase();
        return normalizedScan && [email, rollNumber, studentKey].includes(normalizedScan);
      });

      if (!matchedStudent) {
        throw new Error("No enrolled student matched that QR/ID scan for this class.");
      }
      const existingCheckin = liveCheckins.find((checkin) => attendanceBelongsToStudent(checkin, matchedStudent));
      if (existingCheckin) {
        if (String(existingCheckin.status || "").toLowerCase() === "approved") {
          throw new Error(`${matchedStudent.studentName} is already approved for this live session.`);
        }

        return updateAttendanceCheckin(existingCheckin.id, {
          status: "approved",
          source: existingCheckin.source || "student_portal",
          approved_at: new Date().toISOString(),
          approved_by: user?.email || "",
          suspicious_reasons: existingCheckin.suspicious_reasons || [],
        });
      }

      return createAttendanceCheckin({
        attendance_session_id: liveSession.id,
        session_code: currentDynamicCode,
        subject_id: selectedSubject.id,
        subject_name: selectedSubject.name,
        date: selectedDate,
        student_email: matchedStudent.studentEmail || "",
        student_name: matchedStudent.studentName,
        student_id: matchedStudent.studentKey,
        roll_number: matchedStudent.rollNumber || "",
        teacher_email: user?.email || "",
        source: "teacher_device",
        status: "approved",
        checked_in_at: new Date().toISOString(),
        approved_at: new Date().toISOString(),
        approved_by: user?.email || "",
        network_verified: true,
        suspicious_reasons: [],
        location_required: false,
        inside_geofence: true,
        distance_from_class_meters: 0,
        geofence_radius_meters: 0,
        location_source: "teacher_device_override",
      });
    },
    onSuccess: (checkin) => {
      queryClient.invalidateQueries({ queryKey: ["attendance-checkins"] });
      setScanMessage(`Captured ${checkin.student_name} from the teacher device and marked them ready for present.`);
      setScanValue("");
    },
    onError: (error) => {
      setScanMessage(error?.message || "Unable to complete QR attendance capture.");
    },
  });

  const finalizeSessionMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSubject) {
        throw new Error("Select a subject before finalizing attendance.");
      }
      if (!sessionMatchesSelection || !liveSession?.id) {
        throw new Error("Start a live attendance session first.");
      }

      const closedAt = new Date().toISOString();
      const approvedKeys = new Set(
        roster
          .filter((student) => approvedCheckins.some((checkin) => attendanceBelongsToStudent(checkin, student)))
          .map((student) => student.studentKey)
      );
      const entries = roster.map((student) => ({
        student,
        status: approvedKeys.has(student.studentKey) ? "present" : "absent",
        sessionMeta: {
          attendance_mode: "live_session",
          attendance_session_id: liveSession.id,
          attendance_session_code: liveSession.code,
          attendance_session_started_at: liveSession.startedAt,
          attendance_session_expires_at: liveSession.expiresAt,
          attendance_session_closed_at: closedAt,
          attendance_captured_by: user?.email || "",
        },
      }));

      await persistAttendanceEntries(entries);
      await Promise.all(pendingCheckins.map((checkin) =>
        updateAttendanceCheckin(checkin.id, {
          status: "rejected",
          rejected_at: closedAt,
          rejected_reason: "Not approved before finalization",
        })
      ));

      const updatedSession = await updateAttendanceSession(liveSession.id, {
        status: "finalized",
        closedAt,
        finalizedAt: closedAt,
        approved_count: approvedCheckins.length,
        rejected_count: rejectedCheckins.length + pendingCheckins.length,
      });

      return updatedSession;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notification-delivery-log"] });
      queryClient.invalidateQueries({ queryKey: ["parent-communication-log"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-checkins"] });
      setStatusMap({});
      setScanValue("");
      setScanMessage("Attendance finalized. Approved check-ins were marked present and everyone else in the roster was marked absent.");
    },
  });

  const monthlyRecords = attendance.filter(
    (record) => normalizeId(record.subject_id) === normalizeId(selectedSubject?.id)
  );
  const recentDays = [...new Set(monthlyRecords.map((record) => String(record.date || "").slice(0, 10)))]
    .sort()
    .slice(-28);
  const lowAttendanceStudents = roster.filter((student) => (student.attendancePercentage ?? 100) < 75);

  const startSessionMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSubject) {
        throw new Error("Select a subject before starting a live attendance session.");
      }
      if (hasPendingLiveSession) {
        throw new Error("A live session is already active for this class.");
      }

      const startedAt = new Date();
      const expiresAt = new Date(startedAt.getTime() + LIVE_SESSION_DURATION_MINUTES * 60 * 1000);

      return createAttendanceSession({
        code: createLiveSessionCode(),
        subject_id: selectedSubject.id,
        subject_name: selectedSubject.name,
        teacher_email: user?.email || "",
        teacher_name: user?.full_name || "",
        date: selectedDate,
        startedAt: startedAt.toISOString(),
        expiresAt: expiresAt.toISOString(),
        status: "open",
        location_required: false,
        geofence_radius_meters: 0,
        classroom_latitude: null,
        classroom_longitude: null,
        classroom_accuracy_meters: null,
        location_captured_at: "",
      });
    },
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: ["attendance-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-checkins"] });
      setScanMessage("2-minute live session started. The class code now rotates every 15 seconds, and students can check in from their Attendance page for your approval.");
    },
    onError: (error) => {
      setScanMessage(error?.message || "Unable to start the live attendance session.");
    },
  });

  const updateCheckinStatus = (checkinId, status) => {
    const timestamp = new Date().toISOString();
    updateAttendanceCheckin(checkinId, {
      status,
      approved_at: status === "approved" ? timestamp : undefined,
      approved_by: status === "approved" ? user?.email || "" : undefined,
      rejected_at: status === "rejected" ? timestamp : undefined,
      rejected_reason: status === "rejected" ? "Teacher rejected the check-in" : undefined,
    });
    queryClient.invalidateQueries({ queryKey: ["attendance-checkins"] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
            Attendance Editor
          </h1>
          <p className="mt-1 text-slate-600">
            Run roster-locked attendance so only enrolled students in this class can be marked, then monitor students below 75% attendance.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            onClick={() => startSessionMutation.mutate()}
            disabled={!selectedSubject || hasPendingLiveSession || finalizeSessionMutation.isPending || startSessionMutation.isPending}
          >
            <ShieldCheck className="mr-2 h-4 w-4" />
            {startSessionMutation.isPending
              ? "Starting Session..."
              : liveSessionOpen
                ? "Session Running"
                : sessionNeedsFinalization
                  ? "Finalize Previous Session"
                : "Start 2-Min Session"}
          </Button>
          <Button
            onClick={() => {
              if (hasPendingLiveSession) {
                finalizeSessionMutation.mutate();
                return;
              }
              saveMutation.mutate();
            }}
            disabled={!selectedSubject || saveMutation.isPending || finalizeSessionMutation.isPending}
          >
            <Save className="mr-2 h-4 w-4" />
            {finalizeSessionMutation.isPending
              ? "Finalizing..."
              : hasPendingLiveSession
                ? "Finalize Attendance"
                : saveMutation.isPending
                  ? "Saving..."
                  : "Save Attendance"}
          </Button>
        </div>
      </div>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Class Selection</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Select value={selectedSubjectId} onValueChange={setSelectedSubjectId}>
            <SelectTrigger>
              <SelectValue placeholder="Select subject" />
            </SelectTrigger>
            <SelectContent>
              {teacherSubjects.map((subject) => (
                <SelectItem key={subject.id} value={normalizeId(subject.id)}>
                  {subject.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
        </CardContent>
      </Card>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Live Class Check-In</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900">
            <p className="font-semibold">Roster-locked attendance flow</p>
            <p className="mt-1">
              Only students enrolled in the selected subject can join this session. Students use the live class code on their Attendance page, and you approve or finalize attendance from this screen.
            </p>
          </div>
          {sessionMatchesSelection ? (
            <div className="grid gap-3 md:grid-cols-4">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Rotating Class Code</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{currentDynamicCode}</p>
                <p className="mt-1 text-xs text-slate-500">Refreshes every 15 seconds for student check-in.</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Window</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-900">
                  <TimerReset className="h-4 w-4 text-amber-600" />
                  {countdownLabel || "Not started"}
                </p>
                <p className="mt-1 text-xs text-slate-500">Code refresh in {codeRefreshInSeconds}s</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Approved</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-900">
                  <QrCode className="h-4 w-4 text-blue-600" />
                  {approvedCheckins.length} of {roster.length} roster students
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Pending</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-900">
                  <QrCode className="h-4 w-4 text-amber-600" />
                  {pendingCheckins.length} waiting for approval
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Check-In</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-900">
                  <QrCode className="h-4 w-4 text-blue-600" />
                  Open for enrolled students
                </p>
                {isSessionLocationLocked(liveSession) ? (
                  <p className="mt-1 text-xs text-slate-500">
                    Teacher fix: ±{Math.round(Number(liveSession.classroom_accuracy_meters || 0))}m
                  </p>
                ) : null}
                <p className="mt-1 text-xs text-slate-500">Students enter the live code, then you approve and finalize.</p>
              </div>
            </div>
          ) : null}
          <div className="flex flex-col gap-3 md:flex-row">
            <Input
              value={scanValue}
              onChange={(event) => setScanValue(event.target.value)}
              placeholder="Teacher device capture: scan QR token, roll number, student email, or student ID"
              disabled={!liveSessionOpen}
            />
            <Button
              onClick={() => qrMarkMutation.mutate()}
              disabled={!scanValue.trim() || !selectedSubject || qrMarkMutation.isPending || !liveSessionOpen}
            >
              {qrMarkMutation.isPending ? "Capturing..." : "Approve Capture"}
            </Button>
          </div>
          {!liveSessionOpen ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                {sessionNeedsFinalization
                  ? "The live session window has ended. Review the queue and finalize attendance now."
                  : "Start a live session before students can check in or the teacher device can approve captures."}
              </p>
            </div>
          ) : null}
          {scanMessage ? <p className="text-sm text-slate-500">{scanMessage}</p> : null}
        </CardContent>
      </Card>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <CardTitle>Teacher Approval Queue</CardTitle>
          {pendingCheckins.length > 0 ? (
            <Button type="button" variant="outline" onClick={() => pendingCheckins.forEach((checkin) => updateCheckinStatus(checkin.id, "approved"))}>
              Approve All Pending
            </Button>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-3">
          {liveCheckins.length > 0 ? (
            liveCheckins.map((checkin) => {
              const status = String(checkin.status || "pending").toLowerCase();
              const suspiciousReasons = Array.isArray(checkin.suspicious_reasons) ? checkin.suspicious_reasons : [];
              const isSuspicious = suspiciousReasons.length > 0 || checkin.network_verified === false;
              return (
                <div
                  key={checkin.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{checkin.student_name || "Student"}</p>
                    <p className="text-sm text-slate-500">{checkin.student_email || "No email"}</p>
                    <p className="text-xs text-slate-400">
                      {String(checkin.source || "student_portal").replaceAll("_", " ")} check-in
                    </p>
                    {checkin.location_required ? (
                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                        <LocateFixed className="h-3 w-3" />
                        {checkin.inside_geofence ? "Inside class boundary" : "Outside boundary"} •{" "}
                        {formatDistanceMeters(checkin.distance_from_class_meters)}
                      </p>
                    ) : null}
                    {isSuspicious ? (
                      <div className="mt-2 space-y-1">
                        <Badge className="bg-red-100 text-red-700">Suspicious check-in</Badge>
                        {suspiciousReasons.map((reason) => (
                          <p key={`${checkin.id}-${reason}`} className="text-xs text-red-600">
                            {reason}
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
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
                    {status === "pending" ? (
                      <>
                        <Button type="button" size="sm" onClick={() => updateCheckinStatus(checkin.id, "approved")}>
                          Approve
                        </Button>
                        <Button type="button" size="sm" variant="outline" onClick={() => updateCheckinStatus(checkin.id, "rejected")}>
                          Reject
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              );
            })
          ) : (
            <p className="text-sm text-slate-500">
              No check-ins yet. Students can enter the class code from their Attendance page, or you can approve them from the teacher device.
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Mark Attendance</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <Badge className="bg-slate-900 text-white">{attendanceSummary.total} students</Badge>
            <Badge className="bg-emerald-100 text-emerald-700">{attendanceSummary.present} present</Badge>
            <Badge className="bg-red-100 text-red-700">{attendanceSummary.absent} absent</Badge>
            <Badge className="bg-amber-100 text-amber-700">{attendanceSummary.late} late</Badge>
            <Badge className="bg-slate-200 text-slate-700">{attendanceSummary.excused} excused</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={hasPendingLiveSession} onClick={() => setAllStatuses("present")}>
              Mark All Present
            </Button>
            <Button type="button" variant="outline" disabled={hasPendingLiveSession} onClick={() => setAllStatuses("absent")}>
              Mark All Absent
            </Button>
            <Button type="button" variant="outline" disabled={hasPendingLiveSession} onClick={() => setStatusMap({})}>
              Use Existing Statuses
            </Button>
          </div>
          {!selectedSubject ? (
            <p className="text-sm text-slate-500">Select a subject to start marking attendance.</p>
          ) : null}
          {roster.map((student) => {
            const value = getCurrentStatusForStudent(student);
            const studentCheckin = liveCheckins.find((checkin) => attendanceBelongsToStudent(checkin, student));
            const checkinStatus = studentCheckin?.status || "";

            return (
              <div
                key={student.studentKey}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div>
                  <p className="font-semibold text-slate-900">{student.studentName}</p>
                  <p className="text-sm text-slate-500">{student.studentEmail || "No email"}</p>
                  {student.rollNumber || student.className || student.sectionName ? (
                    <p className="text-xs text-slate-400">
                      {[student.rollNumber ? `Roll ${student.rollNumber}` : "", student.className, student.sectionName]
                        .filter(Boolean)
                        .join(" - ")}
                    </p>
                  ) : null}
                  {sessionMatchesSelection ? (
                    <div className="mt-2">
                      <Badge
                        className={
                          checkinStatus === "approved"
                            ? "bg-emerald-100 text-emerald-700"
                            : checkinStatus === "rejected"
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-700"
                        }
                      >
                        {checkinStatus === "approved"
                          ? "Approved for present"
                          : checkinStatus === "rejected"
                            ? "Rejected from live session"
                            : "No approved check-in yet"}
                      </Badge>
                      {studentCheckin?.location_required ? (
                        <p className="mt-2 text-xs text-slate-500">
                          {studentCheckin.inside_geofence ? "Inside class boundary" : "Outside boundary"} •{" "}
                          {formatDistanceMeters(studentCheckin.distance_from_class_meters)}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {STATUS_OPTIONS.map((status) => (
                    <Button
                      key={status}
                      variant={value === status ? "default" : "outline"}
                      size="sm"
                      className="capitalize"
                      disabled={hasPendingLiveSession}
                      onClick={() =>
                        setStatusMap((current) => ({
                          ...current,
                          [student.studentKey]: status,
                        }))
                      }
                    >
                      {status}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
          {roster.length === 0 ? <p className="text-sm text-slate-500">No students found for this subject.</p> : null}
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-blue-600" />
              Monthly Class Heatmap
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-7 gap-2">
            {recentDays.map((day) => {
              const dayRecords = monthlyRecords.filter((record) => String(record.date || "").startsWith(day));
              const attendancePercentage = calculateAttendancePercentage(dayRecords) ?? 0;
              const color =
                attendancePercentage >= 85
                  ? "bg-emerald-100 text-emerald-700"
                  : attendancePercentage >= 75
                    ? "bg-amber-100 text-amber-700"
                    : "bg-red-100 text-red-700";

              return (
                <div key={day} className={`rounded-lg p-3 text-center text-xs ${color}`}>
                  <p className="font-semibold">{day.slice(8, 10)}</p>
                  <p>{attendancePercentage.toFixed(0)}%</p>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Students Below 75%</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {lowAttendanceStudents.length > 0 ? (
              lowAttendanceStudents.map((student) => (
                <div key={student.studentKey} className="rounded-xl border border-slate-200 p-4">
                  <p className="font-semibold text-slate-900">{student.studentName}</p>
                  <p className="text-sm text-slate-500">{student.subject?.name || "Unknown Subject"}</p>
                  <Badge className="mt-2 bg-red-100 text-red-700">
                    {student.attendancePercentage?.toFixed(1) ?? "N/A"}%
                  </Badge>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No attendance alerts for this class.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
