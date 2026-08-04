import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { db, type CardWithWord } from "@/lib/db";
import { nextReview, humanInterval, type Grade } from "@/lib/srs";
import { useHotkeys } from "@/hooks/use-hotkeys";
import { ArrowLeft, Sparkles, Volume2 } from "lucide-react";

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

  const grade = async (g: Grade) => {
    if (!current || !revealed) return;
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

    // Optimistic UI
    setStats((s) => ({
      done: s.done + 1,
      again: s.again + (g === 0 ? 1 : 0),
      good: s.good + (g >= 2 ? 1 : 0),
    }));
    setRevealed(false);
    setIndex((i) => i + 1);
    setStartTs(Date.now());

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

  useHotkeys(
    {
      " ": (e) => {
        e.preventDefault();
        if (current && !revealed) setRevealed(true);
      },
      "1": () => grade(0),
      "2": () => grade(1),
      "3": () => grade(2),
      "4": () => grade(3),
      Enter: (e) => {
        e.preventDefault();
        if (current && !revealed) setRevealed(true);
      },
    },
    [current, revealed],
  );

  const speak = () => {
    if (!current) return;
    const utter = new SpeechSynthesisUtterance(current.word.spanish);
    utter.lang = "es-ES";
    window.speechSynthesis.speak(utter);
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

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-3xl flex-col px-6 py-6 md:min-h-dvh md:py-10">
      {/* Progress + exit */}
      <div className="flex items-center gap-4">
        <Link
          to="/dashboard"
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Exit
        </Link>
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-secondary">
          <div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} />
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">
          {index + 1} / {total}
        </span>
      </div>

      {/* Card */}
      <div className="flex flex-1 flex-col items-center justify-center">
        <div className="w-full text-center">
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
            {current!.direction === "es_en" ? "Spanish → English" : "English → Spanish"}
          </p>
          <h1 className="mt-6 font-display text-6xl leading-tight md:text-7xl">
            <span className="italic">{promptText}</span>
          </h1>
          {current!.direction === "es_en" && current!.word.ipa && (
            <p className="mt-3 font-mono text-sm text-muted-foreground">/{current!.word.ipa}/</p>
          )}
          <button
            onClick={speak}
            className="mt-4 inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground transition hover:border-border-strong"
          >
            <Volume2 className="h-3.5 w-3.5" /> Pronounce
          </button>

          {!revealed ? (
            <div className="mt-14">
              <button
                onClick={() => setRevealed(true)}
                className="rounded-md bg-primary px-8 py-3 text-sm font-medium text-primary-foreground transition hover:opacity-90"
              >
                Reveal answer
              </button>
              <p className="mt-3 text-xs text-muted-foreground">
                Press <span className="kbd">Space</span> to reveal
              </p>
            </div>
          ) : (
            <div className="mt-10 border-t border-border pt-8">
              <p className="font-display text-3xl">{answerText}</p>
              {current!.word.example_es && (
                <p className="mx-auto mt-6 max-w-lg text-sm italic text-muted-foreground">
                  "{current!.word.example_es}"
                </p>
              )}
              {current!.word.example_en && (
                <p className="mt-1 text-xs text-muted-foreground">{current!.word.example_en}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Grade */}
      {revealed && (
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
              Math.max(3, Math.round((current!.interval_days || 1) * Number(current!.ease) * 1.3)),
            )}
            shortcut="4"
            tone="grade-easy"
            onClick={() => grade(3)}
          />
        </div>
      )}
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
      className="group flex flex-col items-center rounded-md border border-border bg-surface-elevated px-3 py-3 text-sm font-medium transition hover:border-border-strong"
    >
      <span className={`text-${tone}`} style={{ color: `var(--${tone})` }}>
        {label}
      </span>
      <span className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">
        {hint}
      </span>
      <span className="kbd mt-2">{shortcut}</span>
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
