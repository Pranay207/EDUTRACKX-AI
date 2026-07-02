import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entities } from "@/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import {
  buildParentChildSnapshot,
  calculateAttendancePercentage,
  normalizeId,
  useAcademicEntities,
} from "@/lib/portalData";

const isBrowser = typeof window !== "undefined";

function getLocalReadKey(email) {
  return `edutrackx_parent_alert_reads_${email || "parent"}`;
}

export default function ParentAlerts() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const academic = useAcademicEntities();
  const child = buildParentChildSnapshot({ user, ...academic });
  const [localReadIds, setLocalReadIds] = useState([]);

  useEffect(() => {
    if (!isBrowser) return;
    const stored = window.localStorage.getItem(getLocalReadKey(user?.email));
    setLocalReadIds(stored ? JSON.parse(stored) : []);
  }, [user?.email]);

  const persistLocalRead = (nextIds) => {
    setLocalReadIds(nextIds);
    if (isBrowser) {
      window.localStorage.setItem(getLocalReadKey(user?.email), JSON.stringify(nextIds));
    }
  };

  const markReadMutation = useMutation({
    mutationFn: (id) => entities.AIIntervention.update(id, { is_read: true }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["interventions"] }),
  });

  const lowAttendanceWarnings = useMemo(
    () =>
      child.childSubjects
        .map((subject) => {
          const subjectAttendance = child.childAttendance.filter(
            (record) => normalizeId(record.subject_id) === normalizeId(subject.id)
          );
          const percentage = calculateAttendancePercentage(subjectAttendance);

          if (percentage === null || percentage >= 75) {
            return null;
          }

          return {
            id: `attendance-${subject.id}`,
            title: "Low attendance warning",
            body: `${subject.name} attendance is ${percentage.toFixed(1)}%.`,
            type: "attendance_warning",
            isRead: localReadIds.includes(`attendance-${subject.id}`),
          };
        })
        .filter(Boolean),
    [child.childAttendance, child.childSubjects, localReadIds]
  );

  if (!child.linked) {
    return (
      <Card className="bg-white/80 p-12 text-center">
        <CardTitle>Parent Alerts</CardTitle>
        <p className="mt-2 text-slate-600">Link a child to your account to view alerts.</p>
      </Card>
    );
  }

  const reminderCards = child.childAssignments
    .filter((assignment) => assignment.status !== "completed")
    .slice(0, 6)
    .map((assignment) => ({
      id: `reminder-${assignment.id}`,
      title: assignment.title,
      body: `Assignment due on ${assignment.due_date || "N/A"}`,
      type: "reminder",
      isRead: localReadIds.includes(`reminder-${assignment.id}`),
    }));

  const alertCards = child.childAlerts.map((alert) => ({
    id: alert.id,
    title: alert.title,
    body: alert.message,
    type: alert.type || "risk_alert",
    isRead: alert.is_read,
    isPersistent: true,
  }));

  const allAlerts = [...alertCards, ...lowAttendanceWarnings, ...reminderCards];

  const handleMarkRead = (alert) => {
    if (alert.isPersistent) {
      markReadMutation.mutate(alert.id);
      return;
    }

    if (!localReadIds.includes(alert.id)) {
      persistLocalRead([...localReadIds, alert.id]);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
          Parent Alerts
        </h1>
        <p className="mt-1 text-slate-600">AI alerts, reminders, and low-attendance warnings for your child.</p>
      </div>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Notifications & Alerts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {allAlerts.map((alert) => (
            <div key={`${alert.type}-${alert.id}`} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-slate-900">{alert.title}</p>
                    <Badge
                      className={
                        alert.type === "risk_alert"
                          ? "bg-red-100 text-red-700"
                          : alert.type === "attendance_warning"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-blue-100 text-blue-700"
                      }
                    >
                      {alert.type}
                    </Badge>
                    {alert.isRead ? <Badge className="bg-emerald-100 text-emerald-700">read</Badge> : null}
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{alert.body}</p>
                </div>
                {!alert.isRead ? (
                  <Button variant="outline" size="sm" onClick={() => handleMarkRead(alert)}>
                    Mark Read
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
          {allAlerts.length === 0 ? <p className="text-sm text-slate-500">No alerts for your child right now.</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}

