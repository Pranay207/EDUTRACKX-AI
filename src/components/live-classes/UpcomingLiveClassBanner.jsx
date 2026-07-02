import React from "react";
import { Link } from "react-router-dom";
import { Radio, Video } from "lucide-react";
import {
  buildVirtualClassroomUrl,
  formatLiveClassDateTime,
  getLiveClassCountdownLabel,
  getLiveClassRuntimeStatus,
} from "@/lib/liveClasses";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function UpcomingLiveClassBanner({
  liveClass,
  now = new Date(),
  title = "Upcoming online class",
  description,
  actionLabel = "Open Classroom",
  actionUrl,
}) {
  if (!liveClass) {
    return null;
  }

  const runtimeStatus = getLiveClassRuntimeStatus(liveClass, now);
  const classroomUrl = actionUrl || buildVirtualClassroomUrl(liveClass);

  return (
    <Card className="border-red-200 bg-gradient-to-r from-red-50 via-white to-indigo-50">
      <CardContent className="flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-red-600">
            <Radio className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-[0.25em]">{getLiveClassCountdownLabel(liveClass, now)}</span>
          </div>
          <div>
            <p className="text-base font-semibold text-slate-900 sm:text-lg">{title}</p>
            <p className="text-sm leading-6 text-slate-600">
              {liveClass.subject_name || "Class"} - {liveClass.topic || "Online session"} at {formatLiveClassDateTime(liveClass)}.
            </p>
            {description ? <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p> : null}
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button asChild>
            <Link to={classroomUrl}>
              <Radio className="mr-2 h-4 w-4" />
              {actionLabel}
            </Link>
          </Button>
          {String(liveClass.meeting_link || "").trim() && runtimeStatus === "live" ? (
            <Button asChild variant="outline">
              <a href={liveClass.meeting_link} target="_blank" rel="noreferrer">
                <Video className="mr-2 h-4 w-4" />
                Quick Join
              </a>
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
