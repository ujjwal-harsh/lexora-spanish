import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lexora - Vocabulary, remembered." },
      {
        name: "description",
        content: "A minimal, keyboard-first Spanish vocabulary platform. Learn words permanently.",
      },
      { property: "og:title", content: "Lexora - Vocabulary, remembered." },
      {
        property: "og:description",
        content: "A minimal, keyboard-first Spanish vocabulary platform. Learn words permanently.",
      },
    ],
  }),
  beforeLoad: async ({ location }) => {
    // Session check happens client-side; skip during SSR
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (data.session && location.pathname === "/") {
      throw redirect({ to: "/dashboard" });
    }
  },
  component: Landing,
});

function Landing() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setSignedIn(!!data.user));
  }, []);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link to="/" className="flex items-center gap-2">
          <span className="font-display text-2xl leading-none">Lexora</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm text-muted-foreground">
          <a href="#method" className="hover:text-foreground">
            Method
          </a>
          <a href="#craft" className="hover:text-foreground">
            Craft
          </a>
          {signedIn ? (
            <Link
              to="/dashboard"
              className="rounded-md bg-primary px-4 py-1.5 text-primary-foreground"
            >
              Open app
            </Link>
          ) : (
            <>
              <Link to="/auth" className="hover:text-foreground">
                Sign in
              </Link>
              <Link
                to="/auth"
                className="rounded-md bg-primary px-4 py-1.5 text-primary-foreground"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      </header>

      <section className="mx-auto max-w-4xl px-6 pb-24 pt-20 md:pt-32">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          Vocabulary, remembered.
        </p>
        <h1 className="mt-6 font-display text-5xl leading-[1.05] md:text-7xl">
          A quiet, keyboard-first way to learn <em className="italic text-accent">español</em>.
        </h1>
        <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
          Lexora is a spaced-repetition vocabulary platform built on active recall, adaptive
          scheduling, and the forgetting curve — with none of the noise.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link
            to="/auth"
            className="rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            Start learning
          </Link>
          <span className="text-xs text-muted-foreground">
            Free while in beta · Press <span className="kbd">⌘K</span> anywhere
          </span>
        </div>
      </section>

      <section id="method" className="border-t border-border bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 md:grid-cols-3">
          <Feature
            title="Spaced repetition"
            body="Every card follows an adaptive SM-2-derived schedule. Review only what you're about to forget."
          />
          <Feature
            title="Active recall"
            body="Reveal the answer, rate your confidence, move on. No multiple choice guesswork."
          />
          <Feature
            title="Built for keyboards"
            body="Space to reveal. 1–4 to grade. ⌘K for anything else. Your mouse can rest."
          />
        </div>
      </section>

      <section id="craft" className="mx-auto max-w-4xl px-6 py-24">
        <h2 className="font-display text-3xl md:text-4xl">Craft, not clutter.</h2>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Every surface is designed for focus — generous whitespace, real typography, restrained
          motion, and thoughtful defaults. Add words with a paste, a click, or a shortcut. Nothing
          gets in your way.
        </p>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} Lexora</span>
          <Link to="/auth" className="hover:text-foreground">
            Sign in →
          </Link>
        </div>
      </footer>
    </div>
  );
}

function Feature({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h3 className="font-display text-xl">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
