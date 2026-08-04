import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { db, type CardWithWord } from "@/lib/db";
import { nextReview, humanInterval, type Grade } from "@/lib/srs";
import { useHotkeys } from "@/hooks/use-hotkeys";
import { ArrowLeft, Sparkles, Volume2, RotateCcw, VolumeX } from "lucide-react";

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

  // Swipe gesture state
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
        // ignore fallback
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
      // ignore fallback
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

  // Keyboard shortcuts
  useHotkeys(
    {
      " ": (e) => {
        e.preventDefault();
        handleReveal();
      },
      "1": () => grade(0),
      "2": () => grade(1),
      "3": () => grade(2),
      "4": () => grade(3),
      Enter: (e) => {
        e.preventDefault();
        handleReveal();
      },
    },
    [current, revealed],
  );

  // Touch Swipe Handlers for mobile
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
      // Swiping when answer is revealed
      if (absX > 75 && absX > absY) {
        if (x < 0) {
          // Swipe Left -> Again (Grade 0)
          grade(0);
        } else {
          // Swipe Right -> Good (Grade 2)
          grade(2);
        }
      } else if (y < -75 && absY > absX) {
        // Swipe Up -> Hard (Grade 1)
        grade(1);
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

  // Visual swipe indicator hint
  const swipeHint =
    touchDelta.x < -40 ? "Again" : touchDelta.x > 40 ? "Good" : touchDelta.y < -40 ? "Hard" : null;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-3xl flex-col px-4 py-4 md:min-h-dvh md:px-6 md:py-10">
      {/* Header bar */}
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

        <span className="text-xs text-muted-foreground tabular-nums font-mono">
          {index + 1}/{total}
        </span>
      </div>

      {/* Main Flashcard Container (Tappable & Swipable) */}
      <div
        ref={cardRef}
        onClick={handleReveal}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{
          transform:
            touchDelta.x || touchDelta.y
              ? `translate(${touchDelta.x * 0.4}px, ${touchDelta.y * 0.4}px) rotate(${touchDelta.x * 0.03}deg)`
              : "none",
          transition: touchStart ? "none" : "transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)",
        }}
        className={`relative my-auto flex min-h-[360px] w-full flex-col items-center justify-center rounded-2xl border border-border bg-card p-6 text-center shadow-lg transition-colors select-none active:scale-[0.995] md:min-h-[420px] ${
          !revealed ? "cursor-pointer hover:border-border-strong" : ""
        }`}
      >
        {/* Swipe visual feedback overlay */}
        {swipeHint && revealed && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-2xl bg-background/60 backdrop-blur-xs">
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

        <p className="text-[11px] uppercase tracking-widest text-muted-foreground font-medium">
          {current!.direction === "es_en" ? "Spanish → English" : "English → Spanish"}
        </p>

        <h1 className="mt-6 font-display text-5xl font-normal leading-tight md:text-7xl">
          <span className="italic">{promptText}</span>
        </h1>

        {current!.direction === "es_en" && current!.word.ipa && (
          <p className="mt-3 font-mono text-sm text-muted-foreground">/{current!.word.ipa}/</p>
        )}

        <div className="mt-4 flex items-center gap-2">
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

        {!revealed ? (
          <div className="mt-12 w-full max-w-sm">
            <div className="w-full rounded-xl bg-primary/10 border border-primary/20 py-3.5 text-center text-sm font-medium text-primary shadow-sm">
              Tap card anywhere to reveal
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Or press <span className="kbd">Space</span> / <span className="kbd">Enter</span>
            </p>
          </div>
        ) : (
          <div className="mt-8 w-full border-t border-border pt-6 animate-in fade-in duration-200">
            <p className="font-display text-3xl font-medium text-foreground">{answerText}</p>
            {current!.word.example_es && (
              <p className="mx-auto mt-4 max-w-lg text-sm italic text-muted-foreground">
                "{current!.word.example_es}"
              </p>
            )}
            {current!.word.example_en && (
              <p className="mt-1 text-xs text-muted-foreground">{current!.word.example_en}</p>
            )}
          </div>
        )}
      </div>

      {/* Touch-Friendly Bottom Action Bar (Fixed at Bottom on Mobile) */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-border/80 bg-background/95 p-3 backdrop-blur-md pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:relative md:bottom-auto md:border-none md:bg-transparent md:p-0 md:pb-0">
        {!revealed ? (
          <button
            onClick={handleReveal}
            className="w-full rounded-xl bg-primary py-4 text-base font-semibold text-primary-foreground shadow-md transition active:scale-[0.98] md:hidden"
          >
            Reveal Answer
          </button>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            <GradeBtn
              label="Again"
              hint="<1m"
              shortcut="1"
              tone="grade-again"
              onClick={() => grade(0)}
            />
            <GradeBtn
              label="Hard"
              hint={humanInterval(Math.max(1, Math.round(current!.interval_days * 1.2)))}
              shortcut="2"
              tone="grade-hard"
              onClick={() => grade(1)}
            />
            <GradeBtn
              label="Good"
              hint={humanInterval(
                Math.max(1, Math.round((current!.interval_days || 1) * Number(current!.ease))),
              )}
              shortcut="3"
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
              tone="grade-easy"
              onClick={() => grade(3)}
            />
          </div>
        )}
      </div>

      {/* Spacer for mobile fixed bottom bar */}
      <div className="h-20 shrink-0 md:hidden" />
    </div>
  );
}

function GradeBtn({
  label,
  hint,
  shortcut,
  tone,
  onClick,
}: {
  label: string;
  hint: string;
  shortcut: string;
  tone: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex flex-col items-center justify-center rounded-xl border border-border bg-surface-elevated py-3 px-2 text-center transition hover:border-border-strong active:scale-95 active:bg-secondary/60"
    >
      <span className={`text-sm font-semibold text-${tone}`} style={{ color: `var(--${tone})` }}>
        {label}
      </span>
      <span className="mt-0.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
        {hint}
      </span>
      <span className="kbd mt-1.5 hidden text-[10px] md:inline-block">{shortcut}</span>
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
