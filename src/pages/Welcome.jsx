import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  GraduationCap,
  Mail,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const HIGHLIGHTS = [
  {
    icon: Users,
    title: "Guided portals",
    eyebrow: "Role-based access",
    description: "Students, teachers, parents, and admins each follow a path that feels made for them.",
    iconClass: "from-blue-500 to-cyan-400",
  },
  {
    icon: ShieldCheck,
    title: "Connected school workflows",
    eyebrow: "Attendance to reports",
    description: "Marks, communication, documents, attendance, and fees stay connected in one place.",
    iconClass: "from-violet-500 to-fuchsia-500",
  },
  {
    icon: Smartphone,
    title: "Comfortable on mobile",
    eyebrow: "Installable PWA",
    description: "EduTrackX behaves more like an app on phones, including install support and offline-friendly access.",
    iconClass: "from-emerald-500 to-cyan-400",
  },
];

const HERO_METRICS = [
  { value: "4", label: "Dedicated portals" },
  { value: "24/7", label: "School access" },
  { value: "PWA", label: "Installable experience" },
];

const PLATFORM_PILLARS = ["Attendance", "Messaging", "Fees", "Reports", "AI Study Support", "Documents"];

const FLOW_STEPS = [
  {
    step: "01",
    title: "Understand the platform",
    description: "Users see what EduTrackX does before choosing a role or login path.",
  },
  {
    step: "02",
    title: "Pick the right portal",
    description: "Portal selection stays clear and role-specific instead of feeling like a generic login wall.",
  },
  {
    step: "03",
    title: "Continue with confidence",
    description: "Sign-in starts only after the user already knows where they belong.",
  },
];

const FAQS = [
  {
    question: "How do I choose the correct portal?",
    answer:
      "Students use the Student Portal, teachers use the Teacher Portal, parents use the Parent Portal, and school staff with oversight use the Admin Portal.",
  },
  {
    question: "Can students sign in with roll number?",
    answer:
      "Yes. Student sign-in supports email or roll number together with the password linked to that student account.",
  },
  {
    question: "What if I am logging in for the first time?",
    answer:
      "Choose your portal, create your account if needed, then complete sign-in. New student accounts are shown clean empty states instead of old shared data.",
  },
  {
    question: "Does EduTrackX work on mobile devices?",
    answer:
      "Yes. EduTrackX is mobile-ready and supports installable PWA behavior so users can keep working even with weak connectivity.",
  },
];

const SUPPORT_CHANNELS = [
  {
    title: "Email support",
    value: "support@edutrackx.com",
    description: "Use this for sign-in help, portal access issues, and first-time onboarding support.",
    icon: Mail,
    iconClass: "from-blue-500 to-indigo-500",
  },
  {
    title: "School admin help",
    value: "Institution account assistance",
    description: "Use this for role assignment, parent linking, class-section setup, and official school approval.",
    icon: Building2,
    iconClass: "from-violet-500 to-fuchsia-500",
  },
];

export default function Welcome() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#06101c] px-4 py-6 text-white sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.22),_transparent_30%),radial-gradient(circle_at_top_right,_rgba(168,85,247,0.16),_transparent_28%),radial-gradient(circle_at_bottom_left,_rgba(34,197,94,0.08),_transparent_24%)]" />
      <div className="pointer-events-none absolute left-[-8%] top-[6%] h-80 w-80 rounded-full bg-blue-600/12 blur-3xl" />
      <div className="pointer-events-none absolute right-[-10%] top-[18%] h-[24rem] w-[24rem] rounded-full bg-violet-600/10 blur-3xl" />
      <div className="pointer-events-none absolute bottom-[4%] left-[18%] h-72 w-72 rounded-full bg-cyan-500/8 blur-3xl" />

      <div className="relative mx-auto max-w-7xl">
        <section className="grid gap-10 pb-10 pt-4 lg:grid-cols-[1.02fr_0.98fr] lg:items-center">
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/6 px-4 py-2 backdrop-blur-md">
              <Sparkles className="h-4 w-4 text-yellow-300" />
              <span className="text-xs font-semibold uppercase tracking-[0.28em] text-white/70">Welcome to EduTrackX</span>
            </div>

            <p className="mt-7 text-sm uppercase tracking-[0.34em] text-white/35">Academic command center</p>

            <h1 className="mt-4 max-w-4xl text-4xl font-black leading-tight tracking-tight sm:text-5xl xl:text-6xl">
              One platform for students,
              <span className="block bg-gradient-to-r from-white via-blue-100 to-cyan-200 bg-clip-text text-transparent">
                teachers, parents,
              </span>
              and admins.
            </h1>

            <p className="mt-6 max-w-2xl text-sm leading-7 text-white/65 sm:text-base sm:leading-8">
              Start with a calmer entry experience, then move into the right portal for attendance, communication, reporting, learning support, fee management, and school-wide visibility.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                to={createPageUrl("Home")}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 px-6 py-3.5 text-sm font-bold text-white shadow-[0_18px_50px_rgba(79,70,229,0.35)] transition hover:-translate-y-0.5 hover:from-blue-500 hover:via-indigo-500 hover:to-cyan-400"
              >
                Enter Portal Selection
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={`${createPageUrl("StudentLogin")}?redirect=${encodeURIComponent(createPageUrl("Dashboard"))}`}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/12 bg-white/6 px-6 py-3.5 text-sm font-semibold text-white/85 transition hover:-translate-y-0.5 hover:bg-white/10 hover:text-white"
              >
                Quick Student Sign In
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap gap-2.5">
              {PLATFORM_PILLARS.map((pillar) => (
                <span
                  key={pillar}
                  className="rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-white/72 backdrop-blur-sm sm:text-sm"
                >
                  {pillar}
                </span>
              ))}
            </div>

            <div className="mt-9 grid gap-4 sm:grid-cols-3 sm:gap-6">
              {HERO_METRICS.map((metric) => (
                <div key={metric.label} className="rounded-2xl border border-white/10 bg-white/6 p-4 backdrop-blur-sm">
                  <p className="text-3xl font-black text-white">{metric.value}</p>
                  <p className="mt-1 text-sm text-white/55">{metric.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-2xl">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {HIGHLIGHTS.map((item) => (
                <div key={item.title} className="rounded-[2rem] bg-white/6 p-[1px] shadow-[0_18px_50px_rgba(15,23,42,0.18)]">
                  <div className="h-full rounded-[calc(2rem-1px)] bg-[#08111f]/88 px-5 py-5 backdrop-blur-xl">
                    <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${item.iconClass}`}>
                      <item.icon className="h-5 w-5 text-white" />
                    </div>
                    <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.24em] text-white/38">{item.eyebrow}</p>
                    <h2 className="mt-2 text-lg font-bold text-white">{item.title}</h2>
                    <p className="mt-2 text-sm leading-6 text-white/60">{item.description}</p>
                  </div>
                </div>
              ))}

              <div className="rounded-[2rem] border border-white/10 bg-gradient-to-br from-white/8 to-white/4 p-5 backdrop-blur-xl sm:col-span-2 lg:col-span-1 xl:col-span-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500">
                    <GraduationCap className="h-7 w-7 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.2em] text-white/38">Fast path</p>
                    <p className="mt-1 text-lg font-bold text-white">Already know your role?</p>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-6 text-white/62">
                  Jump straight into portal selection and continue with the correct login flow without extra confusion.
                </p>
                <Link
                  to={createPageUrl("Home")}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-cyan-200 transition hover:text-white"
                >
                  Go to portal chooser
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden rounded-[2.5rem] border border-white/10 bg-white/[0.05] px-5 py-6 backdrop-blur-2xl sm:px-8 lg:px-10">
          <div className="relative grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.26em] text-white/35">Experience flow</p>
              <h2 className="mt-3 text-3xl font-bold text-white">A smoother path before login.</h2>
              <p className="mt-3 max-w-xl text-sm leading-7 text-white/58">
                Instead of dropping users straight into a form, EduTrackX introduces the platform, clarifies the path, and then guides them into the right role-specific portal.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {FLOW_STEPS.map((item) => (
                <div key={item.step} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/34">{item.step}</p>
                  <h3 className="mt-3 text-lg font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-white/58">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-12 pb-10 pt-14 lg:grid-cols-[1.02fr_0.98fr]">
          <div>
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/35">Frequently asked questions</p>
              <h2 className="mt-3 text-3xl font-bold text-white">Answers before users sign in</h2>
              <p className="mt-3 text-sm leading-7 text-white/58">
                Common questions stay close to the first screen so people understand the flow before they enter portal selection.
              </p>
            </div>

            <Accordion type="single" collapsible className="mt-8 divide-y divide-white/10 border-y border-white/10">
              {FAQS.map((item, index) => (
                <AccordionItem key={item.question} value={`faq-${index}`} className="border-none">
                  <AccordionTrigger className="py-6 text-left text-base font-semibold text-white hover:no-underline">
                    {item.question}
                  </AccordionTrigger>
                  <AccordionContent className="pb-6 pr-6 text-sm leading-7 text-white/58">
                    {item.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/35">Contact support</p>
            <h2 className="mt-3 text-3xl font-bold text-white">Need help getting into EduTrackX?</h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-white/58">
              If someone is unsure which portal to pick, cannot sign in, or needs account linking help, support should feel visible before the main login flow starts.
            </p>

            <div className="mt-8 space-y-5">
              {SUPPORT_CHANNELS.map((channel) => (
                <div key={channel.title} className="rounded-[2rem] border border-white/10 bg-white/5 p-5">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${channel.iconClass}`}>
                    <channel.icon className="h-5 w-5 text-white" />
                  </div>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-[0.24em] text-white/38">{channel.title}</p>
                  <p className="mt-2 text-lg font-bold text-white">{channel.value}</p>
                  <p className="mt-2 text-sm leading-7 text-white/58">{channel.description}</p>
                </div>
              ))}
            </div>

            <div className="mt-8 rounded-[2rem] bg-gradient-to-r from-blue-600/16 via-indigo-600/12 to-cyan-500/16 p-[1px]">
              <div className="rounded-[calc(2rem-1px)] bg-[#08111f]/88 px-6 py-6 backdrop-blur-xl">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-lg">
                    <div className="flex items-center gap-2 text-white/78">
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      <p className="text-sm font-semibold">Fastest path right now</p>
                    </div>
                    <p className="mt-3 text-sm leading-7 text-white/60">
                      If the user already knows their role, we can move them straight into portal selection and help them from there.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      asChild
                      className="h-11 rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 px-5 text-white shadow-[0_16px_40px_rgba(59,130,246,0.28)] hover:from-blue-500 hover:to-cyan-400"
                    >
                      <a href="mailto:support@edutrackx.com">Email Support</a>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      className="h-11 rounded-full border-white/12 bg-white/6 px-5 text-white hover:bg-white/10 hover:text-white"
                    >
                      <Link to={createPageUrl("Home")}>Go to Portal Selection</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
