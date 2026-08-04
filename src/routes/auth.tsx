import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Mail, KeyRound, Sparkles, ArrowRight } from "lucide-react";

const search = z.object({ redirect: z.string().optional() }).partial();

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Lexora" },
      { name: "description", content: "Sign in to Lexora to continue your Spanish practice." },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (s) => search.parse(s),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "magic" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const { redirect } = useSearch({ from: "/auth" });
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: redirect ?? "/dashboard", replace: true });
    });
  }, [navigate, redirect]);

  const withLoading = async (fn: () => Promise<void>) => {
    setLoading(true);
    try {
      await fn();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const signIn = () =>
    withLoading(async () => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      toast.success("Welcome back.");
      navigate({ to: redirect ?? "/dashboard", replace: true });
    });

  const signUp = () =>
    withLoading(async () => {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin + "/dashboard" },
      });
      if (error) throw error;
      toast.success("Check your email to confirm.");
    });

  const magic = () =>
    withLoading(async () => {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: window.location.origin + "/dashboard" },
      });
      if (error) throw error;
      toast.success("Magic link sent. Check your inbox.");
    });

  const forgot = () =>
    withLoading(async () => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + "/reset-password",
      });
      if (error) throw error;
      toast.success("Reset link sent. Check your inbox.");
    });

  const google = () =>
    withLoading(async () => {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) throw result.error;
      if (result.redirected) return;
      navigate({ to: redirect ?? "/dashboard", replace: true });
    });

  return (
    <div className="grid min-h-dvh md:grid-cols-2">
      {/* Left */}
      <div className="hidden flex-col justify-between border-r border-border bg-surface p-10 md:flex">
        <Link to="/" className="font-display text-2xl">
          Lexora
        </Link>
        <div className="max-w-md">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            Palabra a palabra
          </p>
          <h2 className="mt-4 font-display text-4xl leading-tight">
            Learn Spanish vocabulary <em className="italic text-accent">permanently</em>.
          </h2>
          <p className="mt-4 text-sm text-muted-foreground">
            Spaced repetition. Active recall. Zero clutter.
          </p>
        </div>
        <div className="text-xs text-muted-foreground">
          <span>Press </span>
          <span className="kbd">⌘K</span>
          <span> anywhere once you're in.</span>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center justify-center px-6 py-14">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-8 inline-block font-display text-2xl md:hidden">
            Lexora
          </Link>
          <h1 className="font-display text-3xl">
            {mode === "signup"
              ? "Create your account"
              : mode === "magic"
                ? "Sign in with a link"
                : mode === "forgot"
                  ? "Reset password"
                  : "Welcome back"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {mode === "signup"
              ? "It takes a moment — no card required."
              : mode === "magic"
                ? "We'll email you a one-tap sign-in link."
                : mode === "forgot"
                  ? "We'll email you a link to set a new password."
                  : "Continue your practice."}
          </p>

          <div className="mt-8 space-y-3">
            <button
              onClick={google}
              disabled={loading}
              className="flex w-full items-center justify-center gap-3 rounded-md border border-border bg-surface-elevated px-4 py-2.5 text-sm font-medium transition hover:border-border-strong disabled:opacity-60"
            >
              <GoogleIcon />
              Continue with Google
            </button>
            <div className="flex items-center gap-3 py-1 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>

            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (mode === "signin") signIn();
                else if (mode === "signup") signUp();
                else if (mode === "magic") magic();
                else forgot();
              }}
            >
              <label className="block">
                <span className="mb-1 block text-xs text-muted-foreground">Email</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm outline-none focus:border-border-strong"
                  placeholder="you@example.com"
                />
              </label>

              {(mode === "signin" || mode === "signup") && (
                <label className="block">
                  <span className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                    <span>Password</span>
                    {mode === "signin" && (
                      <button
                        type="button"
                        onClick={() => setMode("forgot")}
                        className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                      >
                        Forgot?
                      </button>
                    )}
                  </span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm outline-none focus:border-border-strong"
                    placeholder="••••••••"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
              >
                {mode === "signup"
                  ? "Create account"
                  : mode === "magic"
                    ? "Send magic link"
                    : mode === "forgot"
                      ? "Send reset link"
                      : "Sign in"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          <div className="mt-6 space-y-2 text-xs text-muted-foreground">
            {mode !== "magic" && (
              <button
                onClick={() => setMode("magic")}
                className="flex items-center gap-2 hover:text-foreground"
              >
                <Sparkles className="h-3.5 w-3.5" /> Email me a magic link instead
              </button>
            )}
            {mode !== "signin" && (
              <button
                onClick={() => setMode("signin")}
                className="flex items-center gap-2 hover:text-foreground"
              >
                <KeyRound className="h-3.5 w-3.5" /> Sign in with password
              </button>
            )}
            {mode !== "signup" && (
              <button
                onClick={() => setMode("signup")}
                className="flex items-center gap-2 hover:text-foreground"
              >
                <Mail className="h-3.5 w-3.5" /> Create a new account
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
