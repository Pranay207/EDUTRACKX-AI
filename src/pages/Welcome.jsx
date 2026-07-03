import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  GraduationCap,
  Mail,
  MessageSquareMore,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const NAV_ITEMS = [
  { label: "Features", href: "#features" },
  { label: "Portals", href: "#portals" },
  { label: "FAQs", href: "#faqs" },
  { label: "Support", href: "#support" },
];

const HERO_METRICS = ["4 Dedicated Portals", "Unified Workspace", "Full PWA Mobile Experience"];

const FEATURES = [
  {
    title: "Clear Role Entry",
    description: "Every user reaches a tailored front door before login, keeping school access secure, calm, and easy to understand.",
    eyebrow: "Portal architecture",
    icon: Users,
    className: "lg:col-span-4",
  },
  {
    title: "Connected Workflows",
    description: "Attendance, marks, fees, messaging, and records stay aligned in one composed institutional workspace.",
    eyebrow: "Operational clarity",
    icon: MessageSquareMore,
    className: "lg:col-span-5",
  },
  {
    title: "Installable PWA",
    description: "EduTrackX behaves like a native app on mobile with install support and resilient access for daily school use.",
    eyebrow: "Mobile performance",
    icon: Smartphone,
    className: "lg:col-span-3",
  },
];

const FLOW_STEPS = [
  {
    step: "01",
    title: "Understand the Platform",
    description: "Users see exactly what EduTrackX offers before they interact with any login screen.",
  },
  {
    step: "02",
    title: "Choose the Correct Portal",
    description: "Each institutional role receives a clear, secure, purpose-built access point.",
  },
  {
    step: "03",
    title: "Sign in with Confidence",
    description: "The next page opens the right login experience with context already aligned.",
  },
];

const FAQS = [
  {
    question: "How do I choose the correct portal?",
    answer:
      "Choose the portal that matches your role in the institution: Student, Teacher, Parent, or Admin. Each route opens the correct login screen for that user type.",
  },
  {
    question: "Can students sign in with an institutional roll number?",
    answer:
      "Yes. The student login flow supports email or roll number when the account has been configured by the institution.",
  },
  {
    question: "Does EduTrackX work on mobile devices?",
    answer:
      "Yes. EduTrackX is optimized for mobile browsers and can be installed as a PWA for a more app-like experience.",
  },
];

const SUPPORT_CARDS = [
  {
    title: "Email Support",
    value: "support@edutrackx.com",
    description: "For sign-in issues, portal guidance, and onboarding support.",
    icon: Mail,
  },
  {
    title: "Institution Account Assistance",
    value: "Role assignment and IT setup",
    description: "For school-managed access, parent linking, and institutional configuration help.",
    icon: Building2,
  },
];

function ProductPreviewCard() {
  return (
    <div className="relative mx-auto w-full max-w-xl" id="portals">
      <div className="absolute -left-8 top-12 h-32 w-32 rounded-full bg-blue-500/10 blur-3xl" />
      <div className="absolute -right-8 bottom-10 h-36 w-36 rounded-full bg-indigo-500/10 blur-3xl" />
      <div className="relative overflow-hidden rounded-[2rem] border border-white/60 bg-white/75 p-4 shadow-[0_30px_100px_rgba(15,23,42,0.14)] backdrop-blur-2xl sm:p-5">
        <div className="rounded-[1.6rem] border border-slate-200/80 bg-white/92 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">Platform preview</p>
              <h3 className="mt-1 text-xl font-bold text-slate-900">Role-based access flow</h3>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              Ready for launch
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-[1.4rem] border border-slate-200/80 bg-slate-50/80 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-950 text-white">
                  <BarChart3 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Portal selection</p>
                  <p className="text-xs text-slate-500">A guided first step for every user</p>
                </div>
              </div>
              <div className="mt-5 space-y-3">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                    <span>Platform overview</span>
                    <span>Step 01</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200">
                    <div className="h-2.5 w-[94%] rounded-full bg-gradient-to-r from-blue-600 to-cyan-500" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                    <span>Role-based portal match</span>
                    <span>Step 02</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200">
                    <div className="h-2.5 w-[88%] rounded-full bg-gradient-to-r from-emerald-600 to-teal-500" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                    <span>Secure sign-in handoff</span>
                    <span>Step 03</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200">
                    <div className="h-2.5 w-[79%] rounded-full bg-gradient-to-r from-indigo-600 to-violet-500" />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="rounded-[1.4rem] border border-slate-200/80 bg-white p-4 shadow-[0_14px_30px_rgba(15,23,42,0.06)]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">Available portals</p>
                <div className="mt-3 space-y-2 text-sm text-slate-700">
                  <div className="flex items-center justify-between"><span>Student</span><span className="h-2 w-2 rounded-full bg-blue-500" /></div>
                  <div className="flex items-center justify-between"><span>Teacher</span><span className="h-2 w-2 rounded-full bg-emerald-500" /></div>
                  <div className="flex items-center justify-between"><span>Parent</span><span className="h-2 w-2 rounded-full bg-rose-500" /></div>
                  <div className="flex items-center justify-between"><span>Admin</span><span className="h-2 w-2 rounded-full bg-indigo-500" /></div>
                </div>
              </div>
              <div className="rounded-[1.4rem] border border-slate-200/80 bg-slate-950 px-4 py-4 text-white shadow-[0_18px_45px_rgba(15,23,42,0.18)]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">Experience model</p>
                <p className="mt-2 text-lg font-semibold">Clear path into every workspace</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">Users understand the platform, choose the right portal, and continue into the correct login flow without confusion.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PwaMockup() {
  return (
    <div className="mx-auto flex max-w-[14rem] justify-center rounded-[2rem] bg-[linear-gradient(180deg,#eef6ff_0%,#ffffff_100%)] p-3 shadow-inner">
      <div className="w-full rounded-[1.7rem] border border-slate-200/80 bg-white p-3 shadow-[0_16px_36px_rgba(15,23,42,0.08)]">
        <div className="mx-auto h-1.5 w-16 rounded-full bg-slate-200" />
        <div className="mt-4 rounded-[1.3rem] bg-slate-950 p-4 text-white">
          <p className="text-[10px] uppercase tracking-[0.24em] text-slate-400">EduTrackX PWA</p>
          <p className="mt-2 text-sm font-semibold">Install-ready mobile access</p>
          <div className="mt-4 space-y-2">
            <div className="h-2 rounded-full bg-white/15" />
            <div className="h-2 w-4/5 rounded-full bg-white/15" />
            <div className="h-2 w-3/5 rounded-full bg-white/15" />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-600">Offline-ready shell</div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-600">Fast portal access</div>
        </div>
      </div>
    </div>
  );
}

export default function Welcome() {
  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f7f9fc_0%,#f2f5f9_48%,#eef2f7_100%)] text-slate-900">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.08),_transparent_28%),radial-gradient(circle_at_top_right,_rgba(99,102,241,0.08),_transparent_26%),radial-gradient(circle_at_bottom_left,_rgba(16,185,129,0.05),_transparent_24%)]" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <header className="sticky top-0 z-20 -mx-4 border-b border-slate-200/70 bg-white/85 px-4 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4">
            <Link to={createPageUrl("Welcome")} className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
              EduTrackX AI
            </Link>

            <nav className="hidden items-center gap-8 md:flex">
              {NAV_ITEMS.map((item) => (
                <a key={item.label} href={item.href} className="text-sm font-medium text-slate-600 transition hover:text-slate-950">
                  {item.label}
                </a>
              ))}
            </nav>

            <Button asChild className="h-11 rounded-full bg-slate-950 px-5 text-white shadow-[0_16px_40px_rgba(15,23,42,0.16)] hover:bg-slate-800">
              <Link to={createPageUrl("Home")} state={{ from: createPageUrl("Welcome") }}>Launch Portal</Link>
            </Button>
          </div>
        </header>

        <section className="grid gap-12 py-14 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-20">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/80 px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-600 shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-blue-600" />
              Next-generation education access
            </div>

            <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-[-0.05em] text-slate-950 sm:text-5xl lg:text-7xl">
              School access, made clear and simple.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">
              EduTrackX creates a frictionless role-based entry experience for students, teachers, parents, and administrators with a trusted institutional interface across web and mobile.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild className="h-12 rounded-full bg-slate-950 px-6 text-white shadow-[0_18px_45px_rgba(15,23,42,0.16)] hover:bg-slate-800">
                <Link to={createPageUrl("Home")} state={{ from: createPageUrl("Welcome") }}>
                  Select Your Portal
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-12 rounded-full border-slate-200 bg-white/80 px-6 text-slate-700 shadow-sm hover:border-blue-200 hover:bg-white hover:text-blue-700">
                <Link to={`${createPageUrl("StudentLogin")}?redirect=${encodeURIComponent(createPageUrl("Dashboard"))}`} state={{ from: createPageUrl("Welcome") }}>
                  Quick Student Sign In
                </Link>
              </Button>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-slate-200/80 pt-6 text-sm text-slate-500">
              {HERO_METRICS.map((metric, index) => (
                <React.Fragment key={metric}>
                  {index > 0 ? <span className="hidden text-slate-300 sm:inline">|</span> : null}
                  <span className="font-medium text-slate-600">{metric}</span>
                </React.Fragment>
              ))}
            </div>
          </div>

          <div>
            <ProductPreviewCard />
          </div>
        </section>

        <section id="features" className="py-10 lg:py-14">
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Platform strengths</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-4xl">Designed like a premium institutional product.</h2>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {FEATURES.map((feature) => (
              <article
                key={feature.title}
                className={`rounded-[2rem] border border-slate-200/80 bg-white/88 p-6 shadow-[0_18px_45px_rgba(15,23,42,0.06)] ${feature.className}`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-sm">
                  <feature.icon className="h-5 w-5" />
                </div>
                <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">{feature.eyebrow}</p>
                <h3 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-slate-950">{feature.title}</h3>
                <p className="mt-3 max-w-xl text-sm leading-7 text-slate-600">{feature.description}</p>

                {feature.title === "Connected Workflows" ? (
                  <div className="mt-6 flex flex-wrap gap-2">
                    {["Marks", "Attendance", "Fees", "Messaging", "Reports", "Documents"].map((item) => (
                      <span key={item} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
                        {item}
                      </span>
                    ))}
                  </div>
                ) : null}

                {feature.title === "Installable PWA" ? <div className="mt-6"><PwaMockup /></div> : null}
              </article>
            ))}
          </div>
        </section>

        <section className="py-10 lg:py-16">
          <div className="rounded-[2.25rem] border border-slate-200/80 bg-white/88 px-6 py-8 shadow-[0_18px_45px_rgba(15,23,42,0.06)] sm:px-8 lg:px-10 lg:py-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Experience flow</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-4xl">A smoother path before login.</h2>
            </div>

            <div className="mt-8 grid gap-4 lg:grid-cols-3">
              {FLOW_STEPS.map((item) => (
                <article key={item.step} className="rounded-[1.75rem] bg-slate-50/90 p-5">
                  <p className="text-sm font-semibold tracking-[0.24em] text-blue-600">{item.step}</p>
                  <h3 className="mt-4 text-xl font-semibold text-slate-950">{item.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-600">{item.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-10 py-10 lg:grid-cols-[1fr_0.9fr] lg:gap-14 lg:py-16">
          <div id="faqs">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Frequently asked questions</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-4xl">Answers before users sign in.</h2>
            <Accordion type="single" collapsible className="mt-8 space-y-4">
              {FAQS.map((item, index) => (
                <AccordionItem key={item.question} value={`faq-${index}`} className="overflow-hidden rounded-[1.5rem] border border-slate-200/80 bg-white/88 px-5 shadow-[0_14px_35px_rgba(15,23,42,0.05)]">
                  <AccordionTrigger className="py-5 text-left text-base font-semibold text-slate-950 hover:no-underline">
                    {item.question}
                  </AccordionTrigger>
                  <AccordionContent className="pb-5 pr-5 text-sm leading-7 text-slate-600">
                    {item.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>

          <div id="support">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Support hub</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-4xl">Need help getting into EduTrackX?</h2>
            <div className="mt-8 rounded-[2rem] border border-slate-200/80 bg-white/88 p-5 shadow-[0_18px_45px_rgba(15,23,42,0.06)] sm:p-6">
              <div className="space-y-4">
                {SUPPORT_CARDS.map((card) => (
                  <div key={card.title} className="rounded-[1.5rem] border border-slate-200/80 bg-slate-50/80 p-4">
                    <div className="flex items-start gap-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-white">
                        <card.icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">{card.title}</p>
                        <p className="mt-2 text-lg font-semibold text-slate-950">{card.value}</p>
                        <p className="mt-2 text-sm leading-7 text-slate-600">{card.description}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-[1.5rem] bg-slate-950 p-5 text-white">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Institution routing</p>
                    <p className="text-sm text-slate-300">IT teams can direct users to the correct portal and account setup path.</p>
                  </div>
                </div>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                  <Button asChild className="h-11 rounded-full bg-white text-slate-950 hover:bg-slate-100">
                    <a href="mailto:support@edutrackx.com">Contact Support</a>
                  </Button>
                  <Button asChild variant="outline" className="h-11 rounded-full border-white/15 bg-white/5 text-white hover:bg-white/10">
                    <Link to={createPageUrl("Home")} state={{ from: createPageUrl("Welcome") }}>Open Portal Selection</Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <footer className="border-t border-slate-200/80 py-8">
          <div className="flex flex-col gap-4 text-sm text-slate-500 md:flex-row md:items-center md:justify-between">
            <p>© 2026 EduTrackX. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <span className="inline-flex items-center gap-2 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_0_6px_rgba(34,197,94,0.12)]" />
                All Systems Operational
              </span>
              <a href="#privacy" className="transition hover:text-slate-950">Privacy Policy</a>
              <a href="mailto:support@edutrackx.com" className="transition hover:text-slate-950">IT Helpdesk</a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}




