import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { createPageUrl } from "@/utils";

const PORTALS = [
  {
    role: "student",
    name: "Student Workspace",
    title: "Student Portal",
    initials: "ST",
    tagline: "Grades, planning, and AI study support",
    description:
      "Track grades, assignments, attendance, study sessions, and your AI-powered academic support tools.",
    dashboardUrl: createPageUrl("Dashboard"),
    loginUrl: createPageUrl("StudentLogin"),
    bg: "from-[#0f1e3d] via-[#10244c] to-[#0a1628]",
    border: "border-blue-500/25",
    badgeBg: "bg-blue-500/15 text-blue-100 border-blue-400/30",
    btnBg: "from-blue-500 to-cyan-400 hover:from-blue-400 hover:to-cyan-300",
    accentColor: "text-blue-200",
    avatarBg: "from-blue-500 to-indigo-500",
    highlights: ["Grades and GPA", "Assignments and deadlines", "Attendance and study logs", "AI study insights"],
    label: "Student",
  },
  {
    role: "teacher",
    name: "Teacher Workspace",
    title: "Teacher Portal",
    initials: "TC",
    tagline: "Classes, students, marks, and attendance",
    description:
      "Manage your subjects, monitor student progress, take attendance, record marks, and review AI-supported insights.",
    dashboardUrl: createPageUrl("TeacherDashboard"),
    loginUrl: createPageUrl("TeacherLogin"),
    bg: "from-[#10281d] via-[#113425] to-[#0b1a13]",
    border: "border-emerald-500/25",
    badgeBg: "bg-emerald-500/15 text-emerald-100 border-emerald-400/30",
    btnBg: "from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300",
    accentColor: "text-emerald-200",
    avatarBg: "from-emerald-500 to-teal-500",
    highlights: ["Class performance overview", "Attendance management", "Marks and grade tracking", "Student risk visibility"],
    label: "Teacher",
  },
  {
    role: "parent",
    name: "Parent Workspace",
    title: "Parent Portal",
    initials: "PR",
    tagline: "Child progress, grades, and alerts",
    description:
      "Monitor your child's academic progress in read-only mode with grades, attendance, reminders, and alerts.",
    dashboardUrl: createPageUrl("ParentDashboard"),
    loginUrl: createPageUrl("ParentLogin"),
    bg: "from-[#261640] via-[#311a52] to-[#150b24]",
    border: "border-fuchsia-500/25",
    badgeBg: "bg-fuchsia-500/15 text-fuchsia-100 border-fuchsia-400/30",
    btnBg: "from-fuchsia-500 to-pink-400 hover:from-fuchsia-400 hover:to-pink-300",
    accentColor: "text-fuchsia-200",
    avatarBg: "from-fuchsia-500 to-pink-500",
    highlights: ["Child overview", "Grades and attendance", "Risk alerts", "Assignment reminders"],
    label: "Parent",
  },
  {
    role: "admin",
    name: "Admin Workspace",
    title: "Admin Portal",
    initials: "AD",
    tagline: "Institution setup and oversight",
    description:
      "Access the main system with administrative visibility for setup, review, and institution-level monitoring.",
    dashboardUrl: createPageUrl("Dashboard"),
    loginUrl: createPageUrl("AdminLogin"),
    bg: "from-[#2b1535] via-[#38193f] to-[#180b20]",
    border: "border-violet-500/25",
    badgeBg: "bg-violet-500/15 text-violet-100 border-violet-400/30",
    btnBg: "from-violet-500 to-purple-400 hover:from-violet-400 hover:to-purple-300",
    accentColor: "text-violet-200",
    avatarBg: "from-violet-500 to-purple-500",
    highlights: ["Institution overview", "System management", "Reporting access", "Central monitoring"],
    label: "Admin",
  },
];

export default function Home() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#07101d] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.20),_transparent_28%),radial-gradient(circle_at_bottom_right,_rgba(34,211,238,0.12),_transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.02),transparent)]" />
      <div className="pointer-events-none absolute left-[-8%] top-[4%] h-72 w-72 rounded-full bg-blue-500/12 blur-3xl" />
      <div className="pointer-events-none absolute bottom-[6%] right-[-10%] h-80 w-80 rounded-full bg-cyan-400/10 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-20 sm:px-6 sm:pt-24 lg:px-8 lg:pt-28">
        <div className="mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/6 px-4 py-2 backdrop-blur-md">
            <Sparkles className="h-4 w-4 text-cyan-300" />
            <span className="text-xs font-semibold uppercase tracking-[0.24em] text-white/75">Portal selection</span>
          </div>
          <p className="mt-6 text-sm font-semibold uppercase tracking-[0.34em] text-white/35">EduTrackX</p>
          <h1 className="mt-4 text-4xl font-black tracking-tight text-white sm:text-5xl lg:text-6xl">
            Choose the workspace that matches your role.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-white/65 sm:text-base">
            Students, teachers, parents, and admins each get a focused entry point so the app feels easier to understand on both desktop and phone.
          </p>
        </div>

        <div className="mt-14 grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-4">
          {PORTALS.map((portal) => (
            <div
              key={portal.role}
              className={`group flex h-full min-h-[40.5rem] flex-col rounded-[2rem] border ${portal.border} bg-gradient-to-br ${portal.bg} p-5 shadow-[0_20px_60px_rgba(2,8,23,0.28)] transition duration-300 hover:-translate-y-1`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className={`flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${portal.avatarBg} text-lg font-black text-white shadow-lg`}>
                  {portal.initials}
                </div>
                <span className={`mt-1 inline-flex h-8 items-center rounded-full border px-3 text-[11px] font-semibold uppercase tracking-[0.18em] ${portal.badgeBg}`}>
                  {portal.label}
                </span>
              </div>

              <div className="mt-6 min-h-[8.5rem]">
                <p className="max-w-[10.5rem] text-[2rem] font-bold leading-[1.02] tracking-tight text-white sm:max-w-[12rem] xl:max-w-[10.5rem] xl:text-[2rem]">
                  {portal.name}
                </p>
                <p className={`mt-3 min-h-[3.75rem] text-sm font-medium leading-6 ${portal.accentColor}`}>{portal.tagline}</p>
              </div>

              <div className="mt-4 flex min-h-[11.25rem] flex-col rounded-2xl border border-white/10 bg-white/6 p-4">
                <h2 className="text-xl font-bold text-white">{portal.title}</h2>
                <p className="mt-3 text-sm leading-7 text-white/68">{portal.description}</p>
              </div>

              <ul className="mt-5 flex-1 space-y-3 text-sm text-white/78">
                {portal.highlights.map((highlight) => (
                  <li key={highlight} className="flex items-start gap-2.5 leading-6">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-white/80" />
                    <span>{highlight}</span>
                  </li>
                ))}
              </ul>

              <Link
                to={`${portal.loginUrl}?redirect=${encodeURIComponent(portal.dashboardUrl)}`}
                className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r ${portal.btnBg} px-5 py-4 text-sm font-bold text-slate-950 transition group-hover:gap-3`}
              >
                Continue to {portal.label}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-[2rem] border border-white/10 bg-white/6 p-5 text-center backdrop-blur-md sm:p-6">
          <p className="text-sm font-semibold text-white">Not sure which portal to use?</p>
          <p className="mt-2 text-sm leading-6 text-white/65">
            Students use the student portal, teachers use the teacher portal, parents monitor progress in the parent portal, and school operators use admin.
          </p>
        </div>
      </div>
    </div>
  );
}
