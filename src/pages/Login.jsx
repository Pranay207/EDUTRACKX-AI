import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, KeyRound, UserPlus } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { getDefaultPageForRole } from "@/lib/roleAccess";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

const ROLE_OPTIONS = [
  { value: "student", label: "Student", accent: "from-blue-500 to-indigo-600", description: "Grades, study planner, AI help" },
  { value: "teacher", label: "Teacher", accent: "from-emerald-500 to-teal-600", description: "Class insights and attendance" },
  { value: "parent", label: "Parent", accent: "from-fuchsia-500 to-pink-600", description: "Child grades and alerts" },
  { value: "admin", label: "Admin", accent: "from-violet-500 to-indigo-600", description: "Institution overview and reports" },
];

export default function Login({ forcedRole = "" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { signIn, signInWithGoogle, signUp, appPublicSettings } = useAuth();
  const [mode, setMode] = useState("signin");
  const [role, setRole] = useState(forcedRole || searchParams.get("role") || "student");
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const isRoleLocked = Boolean(forcedRole);
  const googleOAuthEnabled = Boolean(appPublicSettings?.googleOAuthEnabled);

  const redirectTo = useMemo(() => searchParams.get("redirect") || "", [searchParams]);
  const selectedRole = ROLE_OPTIONS.find((option) => option.value === role) ?? ROLE_OPTIONS[0];
  const fallbackBackPath = isRoleLocked ? createPageUrl("Home") : createPageUrl("Welcome");
  const requestedBackPath = typeof location.state?.from === "string" ? location.state.from : "";
  const backPath = requestedBackPath || fallbackBackPath;

  useEffect(() => {
    if (forcedRole) {
      setRole(forcedRole);
    }
  }, [forcedRole]);

  const updateField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const isStudentPortal = role === "student";

  const handleBack = () => {
    const canGoBack = typeof window !== "undefined" && window.history.length > 1 && window.history.state?.idx > 0;

    if (canGoBack) {
      navigate(-1);
      return;
    }

    navigate(backPath, { replace: true });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setErrorMessage("");
    setInfoMessage("");

    try {
      if (mode === "signin") {
        const currentUser = await signIn({
          identifier: form.email.trim(),
          password: form.password,
          role,
        });
        navigate(redirectTo || getDefaultPageForRole(currentUser?.role || role), { replace: true });
        return;
      }

      if (!form.fullName.trim()) {
        throw new Error("Enter your full name to create an account.");
      }

      if (form.password.length < 6) {
        throw new Error("Password must be at least 6 characters.");
      }

      if (form.password !== form.confirmPassword) {
        throw new Error("Passwords do not match.");
      }

      const result = await signUp({
        email: form.email.trim(),
        password: form.password,
        full_name: form.fullName.trim(),
        role,
      });

      if (result.needsEmailConfirmation) {
        setInfoMessage("Account created. Check your email and confirm your account before signing in.");
        setMode("signin");
        setForm((current) => ({ ...current, password: "", confirmPassword: "" }));
        return;
      }

      navigate(redirectTo || getDefaultPageForRole(result.user?.role || role), { replace: true });
    } catch (error) {
      setErrorMessage(error?.message || "Authentication failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!googleOAuthEnabled) {
      setErrorMessage(
        "Google sign-in is not configured yet. Enable Google in Supabase Authentication Providers, add the Supabase callback URL in Google Cloud, then set VITE_ENABLE_GOOGLE_AUTH=true."
      );
      return;
    }

    setLoading(true);
    setErrorMessage("");
    setInfoMessage("");

    try {
      await signInWithGoogle({
        role,
        redirectTo: `${window.location.origin}${redirectTo || getDefaultPageForRole(role)}`,
      });
    } catch (error) {
      setErrorMessage(error?.message || "Google sign-in could not be started.");
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[linear-gradient(180deg,#f8fbff_0%,#f2f7ff_48%,#ebf3ff_100%)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.18),_transparent_32%),radial-gradient(circle_at_bottom_right,_rgba(14,165,233,0.12),_transparent_30%)]" />

      <div className="relative mx-auto flex min-h-screen max-w-7xl items-center justify-center px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        <section className="w-full max-w-3xl">
          <div className="mb-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-4 py-2 text-sm text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-700"
            >
              <ArrowLeft className="h-4 w-4" />
              {isRoleLocked ? "Back to portals" : "Back"}
            </button>

            <div className={`hidden h-2 w-24 rounded-full bg-gradient-to-r sm:block ${selectedRole.accent}`} />
          </div>

          <Card className="mx-auto w-full max-w-xl overflow-hidden rounded-[1.75rem] border-slate-200 bg-white/95 text-slate-900 shadow-xl shadow-slate-200/60 sm:rounded-[2rem] lg:shadow-2xl">
            <CardContent className="p-0">
              <div className="border-b border-slate-200 p-3">
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setErrorMessage("");
                      setInfoMessage("");
                    }}
                    className={`rounded-xl px-3 py-3 text-sm font-semibold transition sm:px-4 ${
                      mode === "signin" ? "bg-white text-slate-900 shadow" : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signup");
                      setErrorMessage("");
                      setInfoMessage("");
                    }}
                    className={`rounded-xl px-3 py-3 text-sm font-semibold transition sm:px-4 ${
                      mode === "signup" ? "bg-white text-slate-900 shadow" : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              </div>

              <div className="space-y-5 p-5 sm:space-y-6 sm:p-8">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400 sm:text-sm">{selectedRole.label} portal</p>
                  <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
                    {mode === "signin" ? "Welcome back" : "Create your account"}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {mode === "signin"
                      ? isStudentPortal
                        ? "Use your student email or roll number together with your password to open the workspace."
                        : `Use your ${selectedRole.label.toLowerCase()} email and password to open the workspace.`
                      : "Your name and email will appear in the profile page after sign up."}
                  </p>
                </div>

                {!isRoleLocked ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Select portal</p>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      {ROLE_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setRole(option.value)}
                          className={`rounded-2xl border px-4 py-3 text-left transition ${
                            role === option.value
                              ? "border-slate-900 bg-white shadow-sm"
                              : "border-slate-200 bg-white/80 hover:border-slate-300 hover:bg-white"
                          }`}
                        >
                          <div className={`mb-2 h-1.5 w-12 rounded-full bg-gradient-to-r ${option.accent}`} />
                          <p className="font-semibold text-slate-900">{option.label}</p>
                          <p className="mt-1 text-xs leading-5 text-slate-500">{option.description}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {errorMessage ? (
                  <Alert variant="destructive" className="border-red-200 bg-red-50 text-red-700">
                    <AlertDescription>{errorMessage}</AlertDescription>
                  </Alert>
                ) : null}

                {infoMessage ? (
                  <Alert className="border-emerald-200 bg-emerald-50 text-emerald-700">
                    <AlertDescription>{infoMessage}</AlertDescription>
                  </Alert>
                ) : null}

                <form className="space-y-4 sm:space-y-5" onSubmit={handleSubmit}>
                  {mode === "signup" ? (
                    <div className="space-y-2">
                      <Label htmlFor="fullName" className="text-slate-700">
                        Full Name
                      </Label>
                      <Input
                        id="fullName"
                        value={form.fullName}
                        onChange={updateField("fullName")}
                        placeholder="Enter your full name"
                        className="h-11 border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
                      />
                    </div>
                  ) : null}

                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-slate-700">
                      {mode === "signin" && isStudentPortal ? "Email or Roll Number" : "Email"}
                    </Label>
                    <Input
                      id="email"
                      type={mode === "signin" && isStudentPortal ? "text" : "email"}
                      value={form.email}
                      onChange={updateField("email")}
                      placeholder={
                        mode === "signin" && isStudentPortal
                          ? "Enter email or roll number"
                          : "name@school.edu"
                      }
                      className="h-11 border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="password" className="text-slate-700">
                        Password
                      </Label>
                      {mode === "signin" ? (
                        <button type="button" className="text-sm font-medium text-slate-500 transition hover:text-blue-700">
                          Forgot Password?
                        </button>
                      ) : null}
                    </div>
                    <Input
                      id="password"
                      type="password"
                      value={form.password}
                      onChange={updateField("password")}
                      placeholder="Minimum 6 characters"
                      className="h-11 border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
                    />
                  </div>

                  {mode === "signup" ? (
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword" className="text-slate-700">
                        Confirm Password
                      </Label>
                      <Input
                        id="confirmPassword"
                        type="password"
                        value={form.confirmPassword}
                        onChange={updateField("confirmPassword")}
                        placeholder="Re-enter your password"
                        className="h-11 border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
                      />
                    </div>
                  ) : null}

                  <Button
                    type="submit"
                    disabled={loading}
                    className={`h-12 w-full rounded-2xl bg-gradient-to-r ${selectedRole.accent} text-base font-semibold text-white hover:opacity-95`}
                  >
                    {loading ? "Please wait..." : mode === "signin" ? "Sign In" : "Create Account"}
                    {mode === "signin" ? <KeyRound className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                  </Button>
                </form>

                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="h-px flex-1 bg-slate-200" />
                    <span className="text-xs uppercase tracking-[0.2em] text-slate-400">or continue with</span>
                    <div className="h-px flex-1 bg-slate-200" />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={loading}
                    onClick={handleGoogleSignIn}
                    className="h-12 w-full rounded-2xl border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                  >
                    {googleOAuthEnabled ? "Continue with Google" : "Google Sign-In Setup Required"}
                  </Button>
                  {!googleOAuthEnabled ? (
                    <Alert className="border-amber-200 bg-amber-50 text-amber-700">
                      <AlertDescription>
                        Enable Google in Supabase and set `VITE_ENABLE_GOOGLE_AUTH=true` after the provider is ready. This prevents the raw
                        `provider is not enabled` page from opening.
                      </AlertDescription>
                    </Alert>
                  ) : null}
                </div>

                <p className="text-center text-sm text-slate-500">
                  {mode === "signin" ? "Need an account?" : "Already have an account?"}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode(mode === "signin" ? "signup" : "signin");
                      setErrorMessage("");
                      setInfoMessage("");
                    }}
                    className="font-semibold text-blue-700 hover:text-cyan-600"
                  >
                    {mode === "signin" ? "Create one" : "Sign in"}
                  </button>
                </p>
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
