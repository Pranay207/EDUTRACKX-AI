import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { createPageUrl } from "@/utils";

const PORTALS = [
  {
    role: "student",
    name: "Student Workspace",
    title: "Student Portal",
    email: "student@edutrackx.com",
    initials: "ST",
    tagline: "Grades, planning, and AI study support",
    description:
      "Track grades, assignments, attendance, study sessions, and your AI-powered academic support tools.",
    dashboardUrl: createPageUrl("Dashboard"),
    loginUrl: createPageUrl("StudentLogin"),
    bg: "bg-gradient-to-br from-[#0f1e3d] to-[#0a1628]",
    border: "border-blue-500/30",
    glow: "hover:shadow-blue-500/25",
    avatarBg: "from-blue-500 to-indigo-600",
    badgeBg: "bg-blue-500/15 text-blue-300 border-blue-500/30",
    btnBg: "from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500",
    accentColor: "text-blue-400",
    ringColor: "ring-blue-500/30",
    highlights: [
      "Grades and GPA",
      "Assignments and deadlines",
      "Attendance and study logs",
      "AI study insights",
    ],
    label: "Student",
  },
  {
    role: "teacher",
    name: "Teacher Workspace",
    title: "Teacher Portal",
    email: "teacher@edutrackx.com",
    initials: "TC",
    tagline: "Classes, students, marks, and attendance",
    description:
      "Manage your subjects, monitor student progress, take attendance, record marks, and review AI-supported insights.",
    dashboardUrl: createPageUrl("TeacherDashboard"),
    loginUrl: createPageUrl("TeacherLogin"),
    bg: "bg-gradient-to-br from-[#0d2318] to-[#091a12]",
    border: "border-emerald-500/30",
    glow: "hover:shadow-emerald-500/25",
    avatarBg: "from-emerald-500 to-teal-600",
    badgeBg: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    btnBg: "from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500",
    accentColor: "text-emerald-400",
    ringColor: "ring-emerald-500/30",
    highlights: [
      "Class performance overview",
      "Attendance management",
      "Marks and grade tracking",
      "Student risk visibility",
    ],
    label: "Teacher",
  },
  {
    role: "parent",
    name: "Parent Workspace",
    title: "Parent Portal",
    email: "parent@edutrackx.com",
    initials: "PR",
    tagline: "Child progress, grades, and alerts",
    description:
      "Monitor your child's academic progress in read-only mode with grades, attendance, reminders, and alerts.",
    dashboardUrl: createPageUrl("ParentDashboard"),
    loginUrl: createPageUrl("ParentLogin"),
    bg: "bg-gradient-to-br from-[#1b1432] to-[#110a1f]",
    border: "border-fuchsia-500/30",
    glow: "hover:shadow-fuchsia-500/25",
    avatarBg: "from-fuchsia-500 to-pink-600",
    badgeBg: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30",
    btnBg: "from-fuchsia-600 to-pink-600 hover:from-fuchsia-500 hover:to-pink-500",
    accentColor: "text-fuchsia-400",
    ringColor: "ring-fuchsia-500/30",
    highlights: ["Child overview", "Grades and attendance", "Risk alerts", "Assignment reminders"],
    label: "Parent",
  },
  {
    role: "admin",
    name: "Admin Workspace",
    title: "Admin Portal",
    email: "admin@edutrackx.com",
    initials: "AD",
    tagline: "Institution setup and oversight",
    description:
      "Access the main system with administrative visibility for setup, review, and institution-level monitoring.",
    dashboardUrl: createPageUrl("Dashboard"),
    loginUrl: createPageUrl("AdminLogin"),
    bg: "bg-gradient-to-br from-[#1a0d2e] to-[#120820]",
    border: "border-purple-500/30",
    glow: "hover:shadow-purple-500/25",
    avatarBg: "from-purple-500 to-violet-600",
    badgeBg: "bg-purple-500/15 text-purple-300 border-purple-500/30",
    btnBg: "from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500",
    accentColor: "text-purple-400",
    ringColor: "ring-purple-500/30",
    highlights: ["Institution overview", "System management", "Reporting access", "Central monitoring"],
    label: "Admin",
  },
];

export default function Home() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#080c14]">
      <div className="pointer-events-none absolute left-1/4 top-0 h-[500px] w-[500px] rounded-full bg-blue-700/8 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-1/4 h-[500px] w-[500px] rounded-full bg-purple-700/8 blur-3xl" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[400px] w-[800px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-900/10 blur-3xl" />

      <div className="px-4 pb-12 pt-14 text-center">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 backdrop-blur-sm">
          <Sparkles className="h-3.5 w-3.5 text-yellow-400" />
          <span className="text-xs font-medium tracking-wide text-white/60">AI-Powered Academic Management</span>
        </div>
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.3em] text-white/35">EduTrackX</p>
        <h1 className="mx-auto mb-4 max-w-4xl text-4xl font-black tracking-tight text-white md:text-6xl">
          Choose your portal.
        </h1>
        <p className="mx-auto max-w-3xl text-base leading-7 text-white/45">
          Select Student, Teacher, Parent, or Admin access and continue into the right EduTrackX workspace for your role.
        </p>
      </div>

      <div className="mx-auto grid w-full max-w-7xl flex-1 items-start gap-5 px-4 pb-16 md:grid-cols-2 xl:grid-cols-4">
        {PORTALS.map((portal) => (
          <div
            key={portal.role}
            className={`${portal.bg} ${portal.border} ${portal.glow} group flex flex-col rounded-3xl border p-7 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl`}
          >
            <div className="mb-6 flex items-center gap-4">
              <div
                className={`flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${portal.avatarBg} text-xl font-black text-white shadow-xl ring-4 ${portal.ringColor} transition-transform group-hover:scale-105`}
              >
                {portal.initials}
              </div>
              <div className="min-w-0">
                <div className="mb-1 flex items-center gap-2">
                  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${portal.badgeBg}`}>
                    {portal.label}
                  </span>
                </div>
                <p className="truncate text-lg font-bold leading-tight text-white">{portal.name}</p>
                <p className={`mt-0.5 text-xs font-medium ${portal.accentColor}`}>{portal.tagline}</p>
              </div>
            </div>

            <div className="mb-5 border-t border-white/8" />

            <div className="mb-5">
              <h2 className="mb-2 text-xl font-bold text-white">{portal.title}</h2>
              <p className="text-sm leading-relaxed text-white/50">{portal.description}</p>
            </div>

            <ul className="mb-7 flex-1 space-y-2">
              {portal.highlights.map((highlight) => (
                <li key={highlight} className="flex items-center gap-2.5 text-sm text-white/60">
                  <span className={`h-1.5 w-1.5 flex-shrink-0 rounded-full bg-gradient-to-br ${portal.avatarBg}`} />
                  {highlight}
                </li>
              ))}
            </ul>

            <div className="mb-4 rounded-xl border border-white/8 bg-white/4 px-3 py-2">
              <p className="text-center font-mono text-xs text-white/30">{portal.email}</p>
            </div>

            <Link
              to={`${portal.loginUrl}?redirect=${encodeURIComponent(portal.dashboardUrl)}`}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r ${portal.btnBg} px-6 py-3.5 text-base font-bold text-white shadow-xl transition-all group-hover:gap-3`}
            >
              Sign in or create account
              <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        ))}
      </div>

      <div className="pb-8 text-center">
        <p className="text-xs text-white/20">Your account name, email, and role sync directly into the profile page.</p>
      </div>
    </div>
  );
}
