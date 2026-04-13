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
    title: "Role-based access",
    eyebrow: "4 guided portals",
    description: "Students, teachers, parents, and admins each move through an entry path made for their role.",
    iconClass: "from-blue-500 to-cyan-400",
    surfaceClass: "from-blue-500/18 via-blue-500/8 to-transparent",
    positionClass: "left-0 top-16 sm:left-4 sm:top-20",
  },
  {
    icon: ShieldCheck,
    title: "Connected school workflows",
    eyebrow: "Attendance to reports",
    description: "Attendance, fees, communication, marks, and documents stay connected inside one secure system.",
    iconClass: "from-violet-500 to-fuchsia-500",
    surfaceClass: "from-violet-500/18 via-violet-500/8 to-transparent",
    positionClass: "right-0 top-4 sm:right-4 sm:top-10",
  },
  {
    icon: Smartphone,
    title: "Mobile-ready experience",
    eyebrow: "Installable PWA",
    description: "EduTrackX works like a modern app on phones so users can keep going even on weak connections.",
    iconClass: "from-emerald-500 to-cyan-400",
    surfaceClass: "from-emerald-500/18 via-emerald-500/8 to-transparent",
    positionClass: "bottom-6 right-6 sm:bottom-10 sm:right-12",
  },
];

const HERO_METRICS = [
  { value: "4", label: "Dedicated portals" },
  { value: "24/7", label: "Always-on school access" },
  { value: "PWA", label: "Installable experience" },
];

const PLATFORM_PILLARS = ["Attendance", "Messaging", "Fees", "Reports", "AI Study Support", "Documents"];

const FLOW_STEPS = [
  {
    step: "01",
    title: "See the platform first",
    description: "Users understand what EduTrackX does before they are asked to choose a role.",
  },
  {
    step: "02",
    title: "Choose the right portal",
    description: "Portal selection stays simple and role-specific instead of feeling like a generic login wall.",
  },
  {
    step: "03",
    title: "Continue with confidence",
    description: "Sign-in or account creation starts only after the user already knows where they belong.",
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
      "Yes. EduTrackX is mobile-ready and supports installable PWA behavior so users can keep working even when connectivity is weak.",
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
    <div className="relative min-h-screen overflow-hidden bg-[#050812] px-4 py-8 text-white sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.22),_transparent_32%),radial-gradient(circle_at_top_right,_rgba(168,85,247,0.16),_transparent_30%),radial-gradient(circle_at_bottom_left,_rgba(34,197,94,0.10),_transparent_24%)]" />
      <div className="pointer-events-none absolute left-[-8%] top-[6%] h-96 w-96 rounded-full bg-blue-600/12 blur-3xl" />
      <div className="pointer-events-none absolute right-[-10%] top-[18%] h-[28rem] w-[28rem] rounded-full bg-violet-600/10 blur-3xl" />
      <div className="pointer-events-none absolute bottom-[4%] left-[22%] h-80 w-80 rounded-full bg-cyan-500/8 blur-3xl" />

      <div className="relative mx-auto max-w-7xl">
        <section className="grid gap-14 pb-12 pt-6 lg:grid-cols-[1.02fr_0.98fr] lg:items-center">
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 backdrop-blur-md">
              <Sparkles className="h-4 w-4 text-yellow-400" />
              <span className="text-xs font-semibold uppercase tracking-[0.28em] text-white/70">
                Welcome to EduTrackX
              </span>
            </div>

            <p className="mt-8 text-sm uppercase tracking-[0.34em] text-white/35">Academic command center</p>

            <h1 className="mt-5 max-w-4xl text-5xl font-black leading-[0.95] tracking-tight sm:text-6xl xl:text-7xl">
              One platform for
              <span className="block bg-gradient-to-r from-white via-blue-100 to-cyan-200 bg-clip-text text-transparent">
                students,
              </span>
              teachers, parents,
              <br />
              and admins.
            </h1>

            <p className="mt-7 max-w-2xl text-base leading-8 text-white/62 sm:text-lg">
              Start with a calmer entry experience, then move into the right portal for attendance,
              communication, reporting, learning support, fee management, and school-wide visibility.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to={createPageUrl("Home")}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-6 py-3.5 text-base font-bold text-white shadow-[0_18px_50px_rgba(79,70,229,0.35)] transition hover:-translate-y-0.5 hover:from-blue-500 hover:via-indigo-500 hover:to-violet-500"
              >
                Enter Portal Selection
                <ArrowRight className="h-5 w-5" />
              </Link>
              <Link
                to={`${createPageUrl("StudentLogin")}?redirect=${encodeURIComponent(createPageUrl("Dashboard"))}`}
                className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/6 px-6 py-3.5 text-base font-semibold text-white/80 transition hover:-translate-y-0.5 hover:bg-white/10 hover:text-white"
              >
                Quick Student Sign In
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-2.5">
              {PLATFORM_PILLARS.map((pillar) => (
                <span
                  key={pillar}
                  className="rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-sm font-medium text-white/72 backdrop-blur-sm"
                >
                  {pillar}
                </span>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap gap-8">
              {HERO_METRICS.map((metric) => (
                <div key={metric.label} className="min-w-[140px]">
                  <p className="text-3xl font-black text-white">{metric.value}</p>
                  <p className="mt-1 text-sm text-white/50">{metric.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative mx-auto flex w-full max-w-2xl items-center justify-center">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(59,130,246,0.18),_transparent_34%)] blur-2xl" />
            <div className="relative h-[30rem] w-full sm:h-[34rem]">
              <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10 bg-white/5 backdrop-blur-2xl" />
              <div className="absolute left-1/2 top-1/2 h-[22rem] w-[22rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/12" />
              <div className="absolute left-1/2 top-1/2 h-[17rem] w-[17rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/8" />

              <div className="absolute left-1/2 top-1/2 flex h-36 w-36 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 shadow-[0_30px_90px_rgba(59,130,246,0.35)]">
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#0b1220]/45 backdrop-blur-xl">
                  <GraduationCap className="h-10 w-10 text-white" />
                </div>
              </div>

              {HIGHLIGHTS.map((item) => (
                <div
                  key={item.title}
                  className={`absolute max-w-[17rem] rounded-[2rem] bg-gradient-to-br ${item.surfaceClass} p-[1px] ${item.positionClass}`}
                >
                  <div className="rounded-[calc(2rem-1px)] bg-[#08111f]/88 px-5 py-4 backdrop-blur-xl">
                    <div className="flex items-start gap-4">
                      <div
                        className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${item.iconClass} shadow-[0_14px_35px_rgba(15,23,42,0.3)]`}
                      >
                        <item.icon className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/38">
                          {item.eyebrow}
                        </p>
                        <h2 className="mt-2 text-lg font-bold text-white">{item.title}</h2>
                        <p className="mt-2 text-sm leading-6 text-white/60">{item.description}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden rounded-[2.75rem] bg-white/[0.045] px-6 py-7 backdrop-blur-2xl ring-1 ring-white/10 sm:px-8 lg:px-10">
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(110deg,rgba(59,130,246,0.12),transparent_35%,rgba(168,85,247,0.10)_72%,transparent)]" />
          <div className="relative grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.26em] text-white/35">Experience flow</p>
              <h2 className="mt-3 text-3xl font-bold text-white">A smoother entry before the portal chooser.</h2>
              <p className="mt-3 max-w-xl text-sm leading-7 text-white/58">
                Instead of dropping users straight into a login screen, EduTrackX now introduces the platform,
                clarifies the path, and then guides them into the right role-specific portal.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {FLOW_STEPS.map((item) => (
                <div key={item.step} className="relative border-l border-white/12 pl-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/34">{item.step}</p>
                  <h3 className="mt-3 text-lg font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-white/58">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-14 pb-10 pt-14 lg:grid-cols-[1.02fr_0.98fr]">
          <div>
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/35">Frequently Asked Questions</p>
              <h2 className="mt-3 text-3xl font-bold text-white">Answers before users sign in</h2>
              <p className="mt-3 text-sm leading-7 text-white/58">
                We kept the onboarding questions close to the first screen so people understand the flow before they enter portal selection.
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

          <div className="relative">
            <div className="pointer-events-none absolute -left-6 top-0 hidden h-full w-px bg-white/10 lg:block" />

            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/35">Contact Support</p>
            <h2 className="mt-3 text-3xl font-bold text-white">Need help getting into EduTrackX?</h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-white/58">
              If someone is unsure which portal to pick, cannot sign in, or needs account linking help, support should feel visible before the main login flow starts.
            </p>

            <div className="mt-8 space-y-7">
              {SUPPORT_CHANNELS.map((channel) => (
                <div key={channel.title} className="flex items-start gap-4 border-b border-white/10 pb-7 last:border-b-0">
                  <div
                    className={`mt-1 flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${channel.iconClass} shadow-[0_14px_35px_rgba(15,23,42,0.24)]`}
                  >
                    <channel.icon className="h-5 w-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/38">{channel.title}</p>
                    <p className="mt-2 text-lg font-bold text-white">{channel.value}</p>
                    <p className="mt-2 text-sm leading-7 text-white/58">{channel.description}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-10 rounded-[2rem] bg-gradient-to-r from-blue-600/16 via-indigo-600/12 to-violet-600/16 p-[1px]">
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
                      className="h-11 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-5 text-white shadow-[0_16px_40px_rgba(59,130,246,0.28)] hover:from-blue-500 hover:to-indigo-500"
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
