import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, GraduationCap, ShieldCheck } from "lucide-react";
import { createPageUrl } from "@/utils";

const ROLE_PORTALS = [
  {
    value: "student",
    title: "Student Access",
    subtitle: "Student Portal",
    description: "Grades, assignments, attendance, and study tools.",
    initials: "ST",
    badgeClass: "border-blue-200 bg-blue-50 text-blue-700",
    iconClass: "from-blue-600 to-cyan-500",
    buttonClass: "from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400",
    borderClass: "border-blue-200 hover:border-blue-300 hover:shadow-[0_20px_45px_rgba(37,99,235,0.12)]",
    loginUrl: createPageUrl("StudentLogin"),
    redirectUrl: createPageUrl("Dashboard"),
  },
  {
    value: "teacher",
    title: "Faculty Access",
    subtitle: "Teacher Portal",
    description: "Classes, attendance, marks, and student oversight.",
    initials: "TC",
    badgeClass: "border-teal-200 bg-teal-50 text-teal-700",
    iconClass: "from-teal-600 to-emerald-500",
    buttonClass: "from-teal-600 to-emerald-500 hover:from-teal-500 hover:to-emerald-400",
    borderClass: "border-teal-200 hover:border-teal-300 hover:shadow-[0_20px_45px_rgba(13,148,136,0.12)]",
    loginUrl: createPageUrl("TeacherLogin"),
    redirectUrl: createPageUrl("TeacherDashboard"),
  },
  {
    value: "parent",
    title: "Guardian Access",
    subtitle: "Parent Portal",
    description: "Child progress, attendance, alerts, and updates.",
    initials: "PR",
    badgeClass: "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700",
    iconClass: "from-fuchsia-600 to-pink-500",
    buttonClass: "from-fuchsia-600 to-pink-500 hover:from-fuchsia-500 hover:to-pink-400",
    borderClass: "border-fuchsia-200 hover:border-fuchsia-300 hover:shadow-[0_20px_45px_rgba(217,70,239,0.12)]",
    loginUrl: createPageUrl("ParentLogin"),
    redirectUrl: createPageUrl("ParentDashboard"),
  },
  {
    value: "admin",
    title: "Administrative Portal",
    subtitle: "Admin Portal",
    description: "Institution reporting, oversight, and operations.",
    initials: "AD",
    badgeClass: "border-violet-200 bg-violet-50 text-violet-700",
    iconClass: "from-violet-600 to-indigo-500",
    buttonClass: "from-violet-600 to-indigo-500 hover:from-violet-500 hover:to-indigo-400",
    borderClass: "border-violet-200 hover:border-violet-300 hover:shadow-[0_20px_45px_rgba(124,58,237,0.12)]",
    loginUrl: createPageUrl("AdminLogin"),
    redirectUrl: createPageUrl("Dashboard"),
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f4f7fb_0%,#eef2f8_48%,#e8edf5_100%)] text-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
        <div className="overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_32px_80px_rgba(15,23,42,0.10)]">
          <header className="flex flex-col gap-4 border-b border-slate-200/80 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <div className="flex items-center gap-3">
              <Link to={createPageUrl("Welcome")} className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-blue-900 text-white shadow-lg shadow-slate-900/10">
                  <GraduationCap className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-400">Edutrackx AI</p>
                  <h1 className="text-lg font-bold text-slate-900 sm:text-xl">Portal Selection</h1>
                </div>
              </Link>
            </div>

            <div className="inline-flex items-center gap-2 self-start rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700 lg:self-auto">
              <ShieldCheck className="h-4 w-4" />
              Secure SSL Connection
            </div>
          </header>

          <main className="px-5 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {ROLE_PORTALS.map((portal) => (
                <article
                  key={portal.value}
                  className={`flex h-full flex-col rounded-[1.75rem] border bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 ${portal.borderClass}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${portal.iconClass} text-base font-black text-white shadow-md`}>
                      {portal.initials}
                    </div>
                    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${portal.badgeClass}`}>
                      {portal.subtitle}
                    </span>
                  </div>

                  <div className="mt-5 flex-1">
                    <h2 className="text-2xl font-bold text-slate-900">{portal.title}</h2>
                    <p className="mt-2 text-sm leading-7 text-slate-600">{portal.description}</p>
                  </div>

                  <Link
                    to={`${portal.loginUrl}?redirect=${encodeURIComponent(portal.redirectUrl)}`}
                    state={{ from: createPageUrl("Home") }}
                    className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r ${portal.buttonClass} px-5 py-3.5 text-sm font-bold text-white transition hover:gap-3`}
                  >
                    Continue to Login
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </article>
              ))}
            </section>
          </main>

          <footer className="flex flex-col gap-3 border-t border-slate-200/80 px-5 py-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>Edutrackx Portal Gateway</p>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <a href="#status" className="transition hover:text-slate-900">System Status: Operational</a>
              <a href="#privacy" className="transition hover:text-slate-900">Privacy Policy</a>
              <a href="mailto:support@edutrackx.com" className="transition hover:text-slate-900">Contact IT Helpdesk</a>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}

