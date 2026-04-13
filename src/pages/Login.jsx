import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, KeyRound, Sparkles, UserPlus } from "lucide-react";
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
  { value: "admin", label: "Admin", accent: "from-purple-500 to-violet-600", description: "Institution overview and reports" },
];

export default function Login({ forcedRole = "" }) {
  const navigate = useNavigate();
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

  useEffect(() => {
    if (forcedRole) {
      setRole(forcedRole);
    }
  }, [forcedRole]);

  const updateField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const isStudentPortal = role === "student";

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
    <div className="relative min-h-screen overflow-hidden bg-[#07111f]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.18),_transparent_32%),radial-gradient(circle_at_bottom_right,_rgba(168,85,247,0.18),_transparent_30%)]" />

      <div className="relative mx-auto grid min-h-screen max-w-7xl gap-10 px-4 py-8 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
        <section className="flex flex-col justify-between rounded-[2rem] border border-white/10 bg-white/5 p-8 text-white backdrop-blur-xl lg:p-10">
          <div>
            {isRoleLocked ? (
              <Link
                to={createPageUrl("Home")}
                className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to portals
              </Link>
            ) : null}

            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5">
              <Sparkles className="h-4 w-4 text-yellow-400" />
              <span className="text-sm text-white/70">Secure academic workspace</span>
            </div>

            <h1 className="max-w-xl text-4xl font-black tracking-tight text-white md:text-6xl">
              Sign in to keep your profile and study data in sync.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-7 text-white/60">
              {isRoleLocked
                ? `This is the dedicated ${selectedRole.label.toLowerCase()} portal. Enter the ${selectedRole.label.toLowerCase()} account credentials here to continue.`
                : "This is now a clean single login flow. You can sign in or create fresh student, teacher, parent, or admin accounts here without going through the old portal chooser first."}
            </p>
          </div>

          {isRoleLocked ? (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
              <div className={`mb-3 h-2 w-16 rounded-full bg-gradient-to-r ${selectedRole.accent}`} />
              <p className="font-semibold text-white">{selectedRole.label} Portal</p>
              <p className="mt-1 text-sm text-white/50">{selectedRole.description}</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {ROLE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setRole(option.value)}
                  className={`rounded-2xl border p-5 text-left transition ${
                    role === option.value
                      ? "border-white/30 bg-white/12 shadow-lg"
                      : "border-white/10 bg-white/5 hover:bg-white/8"
                  }`}
                >
                  <div className={`mb-3 h-2 w-16 rounded-full bg-gradient-to-r ${option.accent}`} />
                  <p className="font-semibold text-white">{option.label}</p>
                  <p className="mt-1 text-sm text-white/50">{option.description}</p>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="flex items-center justify-center">
          <Card className="w-full max-w-xl overflow-hidden rounded-[2rem] border-white/10 bg-slate-950/75 text-white shadow-2xl shadow-blue-950/30">
            <CardContent className="p-0">
              <div className="border-b border-white/10 p-3">
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white/5 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setErrorMessage("");
                      setInfoMessage("");
                    }}
                    className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${
                      mode === "signin" ? "bg-white text-slate-950 shadow" : "text-white/60 hover:text-white"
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
                    className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${
                      mode === "signup" ? "bg-white text-slate-950 shadow" : "text-white/60 hover:text-white"
                    }`}
                  >
                    Create Account
                  </button>
                </div>
                </div>

              <div className="space-y-6 p-8">
                <div>
                  <p className="text-sm font-medium uppercase tracking-[0.2em] text-white/35">{selectedRole.label}</p>
                  <h2 className="mt-2 text-3xl font-bold">
                    {mode === "signin" ? "Welcome back" : "Create your account"}
                  </h2>
                  <p className="mt-2 text-sm text-white/55">
                    {mode === "signin"
                      ? isStudentPortal
                        ? "Use your student email or roll number together with your password to open the app."
                        : `Use your ${selectedRole.label.toLowerCase()} email and password to open the app.`
                      : "Your name and email will appear in the profile page after sign up."}
                  </p>
                </div>

                {errorMessage ? (
                  <Alert variant="destructive" className="border-red-500/30 bg-red-500/10 text-red-100">
                    <AlertDescription>{errorMessage}</AlertDescription>
                  </Alert>
                ) : null}

                {infoMessage ? (
                  <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-100">
                    <AlertDescription>{infoMessage}</AlertDescription>
                  </Alert>
                ) : null}

                <form className="space-y-5" onSubmit={handleSubmit}>
                  {mode === "signup" ? (
                    <div className="space-y-2">
                      <Label htmlFor="fullName" className="text-white/80">
                        Full Name
                      </Label>
                      <Input
                        id="fullName"
                        value={form.fullName}
                        onChange={updateField("fullName")}
                        placeholder="Enter your full name"
                        className="h-11 border-white/10 bg-white/5 text-white placeholder:text-white/35"
                      />
                    </div>
                  ) : null}

                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-white/80">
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
                      className="h-11 border-white/10 bg-white/5 text-white placeholder:text-white/35"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password" className="text-white/80">
                      Password
                    </Label>
                    <Input
                      id="password"
                      type="password"
                      value={form.password}
                      onChange={updateField("password")}
                      placeholder="Minimum 6 characters"
                      className="h-11 border-white/10 bg-white/5 text-white placeholder:text-white/35"
                    />
                  </div>

                  {mode === "signup" ? (
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword" className="text-white/80">
                        Confirm Password
                      </Label>
                      <Input
                        id="confirmPassword"
                        type="password"
                        value={form.confirmPassword}
                        onChange={updateField("confirmPassword")}
                        placeholder="Re-enter your password"
                        className="h-11 border-white/10 bg-white/5 text-white placeholder:text-white/35"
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
                    <div className="h-px flex-1 bg-white/10" />
                    <span className="text-xs uppercase tracking-[0.2em] text-white/35">or continue with</span>
                    <div className="h-px flex-1 bg-white/10" />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={loading}
                    onClick={handleGoogleSignIn}
                    className="h-12 w-full rounded-2xl border-white/10 bg-white/5 text-white hover:bg-white/10 hover:text-white"
                  >
                    {googleOAuthEnabled ? "Continue with Google" : "Google Sign-In Setup Required"}
                  </Button>
                  {!googleOAuthEnabled ? (
                    <Alert className="border-amber-500/30 bg-amber-500/10 text-amber-100">
                      <AlertDescription>
                        Enable Google in Supabase and set `VITE_ENABLE_GOOGLE_AUTH=true` after the provider is ready. This prevents the raw
                        `provider is not enabled` page from opening.
                      </AlertDescription>
                    </Alert>
                  ) : null}
                </div>

                <p className="text-center text-sm text-white/45">
                  {mode === "signin" ? "Need an account?" : "Already have an account?"}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode(mode === "signin" ? "signup" : "signin");
                      setErrorMessage("");
                      setInfoMessage("");
                    }}
                    className="font-semibold text-white hover:text-blue-300"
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
