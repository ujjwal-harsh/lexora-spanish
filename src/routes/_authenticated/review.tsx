import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { db, type CardWithWord } from "@/lib/db";
import { nextReview, humanInterval, type Grade } from "@/lib/srs";
import { useHotkeys } from "@/hooks/use-hotkeys";
import { ArrowLeft, Sparkles, Volume2, VolumeX } from "lucide-react";

export const Route = createFileRoute("/_authenticated/review")({
  head: () => ({
    meta: [{ title: "Review — Lexora" }, { name: "robots", content: "noindex" }],
  }),
  component: ReviewPage,
});

async function loadQueue(): Promise<CardWithWord[]> {
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id;
  if (!uid) return [];
  const nowIso = new Date().toISOString();
  const { data } = await db
    .from("cards")
    .select("*, word:words(*)")
    .eq("user_id", uid)
    .lte("due_at", nowIso)
    .order("due_at", { ascending: true })
    .limit(40);
  return (data ?? []) as CardWithWord[];
}

function ReviewPage() {
  const [queue, setQueue] = useState<CardWithWord[]>([]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ done: 0, again: 0, good: 0 });
  const [startTs, setStartTs] = useState<number>(Date.now());
  const [autoSpeak, setAutoSpeak] = useState(false);

  // Touch & Swipe gesture state
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null);
  const [touchDelta, setTouchDelta] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadQueue().then((q) => {
      setQueue(q);
      setLoading(false);
      setStartTs(Date.now());
    });
  }, []);

  const current = queue[index];
  const total = queue.length;
  const finished = !loading && (total === 0 || index >= total);

  const promptText = useMemo(() => {
    if (!current) return "";
    return current.direction === "es_en" ? current.word.spanish : current.word.english;
  }, [current]);

  const answerText = useMemo(() => {
    if (!current) return "";
    return current.direction === "es_en" ? current.word.english : current.word.spanish;
  }, [current]);

  const triggerHaptic = () => {
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(25);
      } catch (_e) {
        // ignore
      }
    }
  };

  const speak = () => {
    if (!current) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(current.word.spanish);
      utter.lang = "es-ES";
      window.speechSynthesis.speak(utter);
    } catch (_e) {
      // ignore
    }
  };

  const handleReveal = () => {
    if (!revealed) {
      triggerHaptic();
      setRevealed(true);
      if (autoSpeak || current?.direction === "es_en") {
        speak();
      }
    }
  };

  const grade = async (g: Grade) => {
    if (!current || !revealed) return;
    triggerHaptic();
    const responseMs = Date.now() - startTs;
    const prev = {
      ease: Number(current.ease),
      interval_days: current.interval_days,
      repetitions: current.repetitions,
      lapses: current.lapses,
      state: current.state,
    };
    const next = nextReview(prev, g);
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user!.id;

    setStats((s) => ({
      done: s.done + 1,
      again: s.again + (g === 0 ? 1 : 0),
      good: s.good + (g >= 2 ? 1 : 0),
    }));
    setRevealed(false);
    setIndex((i) => i + 1);
    setStartTs(Date.now());
    setTouchDelta({ x: 0, y: 0 });

    try {
      await Promise.all([
        db
          .from("cards")
          .update({
            ease: next.ease,
            interval_days: next.interval_days,
            repetitions: next.repetitions,
            lapses: next.lapses,
            state: next.state,
            due_at: next.due_at,
            last_reviewed_at: new Date().toISOString(),
          })
          .eq("id", current.id),
        db.from("reviews").insert({
          user_id: uid,
          card_id: current.id,
          grade: g,
          response_ms: responseMs,
          prev_interval_days: prev.interval_days,
          new_interval_days: next.interval_days,
        }),
      ]);
      await updateStreak(uid);
    } catch (e) {
      toast.error("Couldn't save that review");
      console.error(e);
    }
  };

  // Keyboard shortcuts (Desktop & Mobile Keyboard)
  useHotkeys(
    {
      " ": (e) => {
        e.preventDefault();
        handleReveal();
      },
      Enter: (e) => {
        e.preventDefault();
        handleReveal();
      },
      "1": () => grade(0),
      ArrowLeft: () => grade(0),
      "2": () => grade(1),
      ArrowDown: () => grade(1),
      "3": () => grade(2),
      ArrowRight: () => grade(2),
      "4": () => grade(3),
      ArrowUp: () => grade(3),
    },
    [current, revealed],
  );

  // Touch Swipe Handlers for mobile & trackpad drag
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setTouchStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStart || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchStart.x;
    const dy = e.touches[0].clientY - touchStart.y;
    setTouchDelta({ x: dx, y: dy });
  };

  const handleTouchEnd = () => {
    if (!touchStart) return;
    const { x, y } = touchDelta;
    const absX = Math.abs(x);
    const absY = Math.abs(y);

    if (!revealed) {
      if (absX > 30 || absY > 30) {
        handleReveal();
      }
    } else {
      if (absX > 75 && absX > absY) {
        if (x < 0) {
          grade(0); // Swipe Left -> Again
        } else {
          grade(2); // Swipe Right -> Good
        }
      } else if (y < -75 && absY > absX) {
        grade(1); // Swipe Up -> Hard
      }
    }

    setTouchStart(null);
    setTouchDelta({ x: 0, y: 0 });
  };

  if (loading) return <div className="p-10 text-sm text-muted-foreground">Loading…</div>;

  if (finished) {
    return (
      <div className="mx-auto flex min-h-[70dvh] max-w-lg flex-col items-center justify-center px-6 text-center">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Session complete</p>
        <h1 className="mt-4 font-display text-5xl">¡Perfecto!</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {stats.done === 0
            ? "Nothing was due — add some words or come back tomorrow."
            : `${stats.done} reviewed · ${stats.good} good · ${stats.again} again`}
        </p>
        <div className="mt-8 flex gap-3">
          <Link
            to="/dashboard"
            className="rounded-md border border-border bg-surface-elevated px-4 py-2 text-sm font-medium"
          >
            Back to dashboard
          </Link>
          <Link
            to="/vocabulary/new"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            <Sparkles className="mr-1 inline h-4 w-4" /> Add words
          </Link>
        </div>
      </div>
    );
  }

  const pct = total > 0 ? Math.round((index / total) * 100) : 0;

  const swipeHint =
    touchDelta.x < -40 ? "Again" : touchDelta.x > 40 ? "Good" : touchDelta.y < -40 ? "Hard" : null;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-3xl flex-col px-4 py-4 md:min-h-dvh md:px-6 md:py-10">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/dashboard"
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition hover:bg-surface-elevated hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Exit
        </Link>

        <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full bg-accent transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        <button
          onClick={() => setAutoSpeak(!autoSpeak)}
          className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition ${
            autoSpeak
              ? "bg-accent/15 text-accent font-medium"
              : "text-muted-foreground hover:bg-surface-elevated"
          }`}
          title="Auto-pronounce Spanish words when card reveals"
        >
          {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">Auto-audio</span>
        </button>

        <span className="text-xs font-mono text-muted-foreground tabular-nums">
          {index + 1}/{total}
        </span>
      </div>

      {/* 3D Flip Flashcard */}
      <div className="perspective-1000 my-auto min-h-[380px] w-full py-4 md:min-h-[440px]">
        <div
          ref={cardRef}
          onClick={handleReveal}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          style={{
            transform:
              touchDelta.x || touchDelta.y
                ? `translate(${touchDelta.x * 0.4}px, ${touchDelta.y * 0.4}px) rotate(${
                    touchDelta.x * 0.03
                  }deg) ${revealed ? "rotateY(180deg)" : ""}`
                : revealed
                  ? "rotateY(180deg)"
                  : "rotateY(0deg)",
            transition: touchStart ? "none" : "transform 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
          }}
          className="transform-style-3d relative min-h-[380px] w-full cursor-pointer select-none rounded-2xl border border-border bg-card shadow-2xl transition-colors hover:border-border-strong md:min-h-[440px]"
        >
          {/* Visual Touch Swipe Overlay */}
          {swipeHint && revealed && (
            <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center rounded-2xl bg-background/60 backdrop-blur-xs">
              <span
                className={`rounded-full px-6 py-2.5 font-display text-xl font-semibold shadow-xl ${
                  swipeHint === "Again"
                    ? "bg-destructive text-destructive-foreground"
                    : swipeHint === "Good"
                      ? "bg-emerald-600 text-white"
                      : "bg-amber-600 text-white"
                }`}
              >
                {swipeHint}
              </span>
            </div>
          )}

          {/* FRONT SIDE (PROMPT) */}
          <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center p-6 text-center md:p-10">
            <p className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
              {current!.direction === "es_en" ? "Spanish → English" : "English → Spanish"}
            </p>

            <h1 className="mt-6 font-display text-5xl font-normal leading-tight md:text-7xl">
              <span className="italic">{promptText}</span>
            </h1>

            {current!.direction === "es_en" && current!.word.ipa && (
              <p className="mt-3 font-mono text-sm text-muted-foreground">/{current!.word.ipa}/</p>
            )}

            <div className="mt-6 flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  speak();
                }}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-elevated px-4 py-2 text-xs font-medium transition hover:border-border-strong active:scale-95"
              >
                <Volume2 className="h-4 w-4 text-accent" /> Listen
              </button>
            </div>

            <div className="mt-12 w-full max-w-sm">
              <div className="w-full rounded-xl border border-primary/20 bg-primary/10 py-3.5 text-center text-sm font-medium text-primary shadow-sm transition group-hover:bg-primary/15">
                Click or tap card to flip
              </div>
              <p className="mt-2 text.xs text-muted-foreground">
                Press <span className="kbd">Space</span> or <span className="kbd">Enter</span>
              </p>
            </div>
          </div>

          {/* BACK SIDE (ANSWER) */}
          <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-card p-6 text-center md:p-10">
            <p className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
              {current!.direction === "es_en" ? "English Meaning" : "Spanish Word"}
            </p>

            <p className="mt-4 font-display text-4xl font-normal text-foreground md:text-5xl">
              {answerText}
            </p>

            {current!.word.example_es && (
              <div className="mt-6 max-w-lg rounded-xl border border-border/60 bg-surface-elevated/50 p-4 text-center">
                <p className="text-sm italic text-foreground">"{current!.word.example_es}"</p>
                {current!.word.example_en && (
                  <p className="mt-1.5 text-xs text-muted-foreground">{current!.word.example_en}</p>
                )}
              </div>
            )}

            <div className="mt-4 flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  speak();
                }}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-elevated px-4 py-2 text-xs font-medium transition hover:border-border-strong active:scale-95"
              >
                <Volume2 className="h-4 w-4 text-accent" /> Pronounce
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Grade Action Bar (Desktop + Fixed Mobile Bottom Bar) */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-border/80 bg-background/95 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md md:relative md:bottom-auto md:border-none md:bg-transparent md:p-0 md:pb-0">
        {!revealed ? (
          <button
            onClick={handleReveal}
            className="w-full rounded-xl bg-primary py-4 text-base font-semibold text-primary-foreground shadow-md transition active:scale-[0.98] md:hidden"
          >
            Reveal Answer
          </button>
        ) : (
          <div className="grid grid-cols-4 gap-2 md:gap-3">
            <GradeBtn
              label="Again"
              hint="<1m"
              shortcut="1"
              arrowKey="←"
              tone="grade-again"
              onClick={() => grade(0)}
            />
            <GradeBtn
              label="Hard"
              hint={humanInterval(Math.max(1, Math.round(current!.interval_days * 1.2)))}
              shortcut="2"
              arrowKey="↓"
              tone="grade-hard"
              onClick={() => grade(1)}
            />
            <GradeBtn
              label="Good"
              hint={humanInterval(
                Math.max(1, Math.round((current!.interval_days || 1) * Number(current!.ease))),
              )}
              shortcut="3"
              arrowKey="→"
              tone="grade-good"
              onClick={() => grade(2)}
            />
            <GradeBtn
              label="Easy"
              hint={humanInterval(
                Math.max(
                  3,
                  Math.round((current!.interval_days || 1) * Number(current!.ease) * 1.3),
                ),
              )}
              shortcut="4"
              arrowKey="↑"
              tone="grade-easy"
              onClick={() => grade(3)}
            />
          </div>
        )}
      </div>

      {/* Mobile Spacer */}
      <div className="h-20 shrink-0 md:hidden" />
    </div>
  );
}

function GradeBtn({
  label,
  hint,
  shortcut,
  arrowKey,
  tone,
  onClick,
}: {
  label: string;
  hint: string;
  shortcut: string;
  arrowKey: string;
  tone: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex flex-col items-center justify-center rounded-xl border border-border bg-surface-elevated py-3 px-2 text-center transition hover:border-border-strong hover:bg-secondary/40 active:scale-95"
    >
      <span className={`text-sm font-semibold text-${tone}`} style={{ color: `var(--${tone})` }}>
        {label}
      </span>
      <span className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        {hint}
      </span>
      <div className="mt-1.5 hidden items-center gap-1 md:flex">
        <span className="kbd text-[10px]">{shortcut}</span>
        <span className="kbd text-[10px]">{arrowKey}</span>
      </div>
    </button>
  );
}

async function updateStreak(uid: string) {
  const { data: p } = await db
    .from("profiles")
    .select("streak_current, streak_longest, last_review_date")
    .eq("id", uid)
    .maybeSingle();
  if (!p) return;
  const today = new Date().toISOString().slice(0, 10);
  if (p.last_review_date === today) return;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const current = p.last_review_date === yesterday ? (p.streak_current ?? 0) + 1 : 1;
  const longest = Math.max(p.streak_longest ?? 0, current);
  await db
    .from("profiles")
    .update({ streak_current: current, streak_longest: longest, last_review_date: today })
    .eq("id", uid);
}
