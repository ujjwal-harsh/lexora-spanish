import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { db, type ProfileRow } from "@/lib/db";
import { Sparkles, Plus, Upload, TrendingUp, Flame, Target, Library } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Lexora" },
      { name: "description", content: "Your daily reviews, streak, and vocabulary progress." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dashboard,
});

async function loadDashboard() {
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id;
  if (!uid) throw new Error("no user");

  const nowIso = new Date().toISOString();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const weekAhead = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
  const monthAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();

  const [profile, dueToday, upcoming, wordCount, learnedCount, reviewsMonth, recent] =
    await Promise.all([
      db.from("profiles").select("*").eq("id", uid).maybeSingle(),
      db
        .from("cards")
        .select("id", { count: "exact", head: true })
        .lte("due_at", nowIso)
        .eq("user_id", uid),
      db
        .from("cards")
        .select("id, due_at, word:words(spanish,english)")
        .gt("due_at", nowIso)
        .lte("due_at", weekAhead)
        .eq("user_id", uid)
        .order("due_at", { ascending: true })
        .limit(5),
      db.from("words").select("id", { count: "exact", head: true }),
      db
        .from("cards")
        .select("id", { count: "exact", head: true })
        .in("state", ["review", "mastered"])
        .eq("user_id", uid),
      db
        .from("reviews")
        .select("grade, reviewed_at")
        .gte("reviewed_at", monthAgo)
        .eq("user_id", uid),
      db
        .from("reviews")
        .select("id, grade, reviewed_at, card:cards(word:words(spanish,english))")
        .eq("user_id", uid)
        .order("reviewed_at", { ascending: false })
        .limit(6),
    ]);

  const reviews = (reviewsMonth.data ?? []) as { grade: number; reviewed_at: string }[];
  const retention =
    reviews.length === 0
      ? null
      : Math.round((reviews.filter((r) => r.grade >= 2).length / reviews.length) * 100);

  const todayCount = reviews.filter((r) => new Date(r.reviewed_at) >= todayStart).length;

  return {
    profile: (profile.data as ProfileRow | null) ?? null,
    dueTodayCount: dueToday.count ?? 0,
    upcoming: (upcoming.data ?? []) as Array<{
      id: string;
      due_at: string;
      word: { spanish: string; english: string } | null;
    }>,
    wordCount: wordCount.count ?? 0,
    learnedCount: learnedCount.count ?? 0,
    retention,
    todayCount,
    recent: (recent.data ?? []) as Array<{
      id: string;
      grade: number;
      reviewed_at: string;
      card: { word: { spanish: string; english: string } | null } | null;
    }>,
  };
}

function Dashboard() {
  const { data, isLoading } = useQuery({ queryKey: ["dashboard"], queryFn: loadDashboard });

  return (
    <div className="mx-auto max-w-5xl px-6 py-10 md:px-10 md:py-14">
      <header className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Buenos días</p>
          <h1 className="mt-2 font-display text-4xl md:text-5xl">
            {data?.profile?.display_name ? `Hola, ${data.profile.display_name}.` : "Hola."}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/review"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            <Sparkles className="h-4 w-4" /> Continue learning
          </Link>
          <Link
            to="/vocabulary/new"
            className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-elevated px-4 py-2 text-sm font-medium transition hover:border-border-strong"
          >
            <Plus className="h-4 w-4" /> Add word
          </Link>
          <Link
            to="/vocabulary/import"
            className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-elevated px-4 py-2 text-sm font-medium transition hover:border-border-strong"
          >
            <Upload className="h-4 w-4" /> Import
          </Link>
        </div>
      </header>

      <section className="mt-10 grid gap-3 md:grid-cols-4">
        <Stat
          label="Due today"
          value={data?.dueTodayCount ?? "—"}
          hint="Cards ready to review"
          icon={<Sparkles className="h-4 w-4" />}
          emphasis={!!data && data.dueTodayCount > 0}
        />
        <Stat
          label="Streak"
          value={data ? `${data.profile?.streak_current ?? 0}d` : "—"}
          hint={data?.profile ? `Longest ${data.profile.streak_longest}d` : ""}
          icon={<Flame className="h-4 w-4" />}
        />
        <Stat
          label="Retention"
          value={data && data.retention !== null ? `${data.retention}%` : "—"}
          hint="Last 30 days"
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <Stat
          label="Vocabulary"
          value={data?.wordCount ?? "—"}
          hint={`${data?.learnedCount ?? 0} learned`}
          icon={<Library className="h-4 w-4" />}
        />
      </section>

      <section className="mt-10 grid gap-6 md:grid-cols-3">
        <div className="card-quiet md:col-span-2">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <h2 className="font-display text-lg">Today's goal</h2>
            <span className="text-xs text-muted-foreground">
              {data?.todayCount ?? 0} / {data?.profile?.daily_goal ?? 600}
            </span>
          </div>
          <div className="px-5 py-6">
            <Progress value={data?.todayCount ?? 0} max={data?.profile?.daily_goal ?? 600} />
            <p className="mt-4 text-sm text-muted-foreground">
              {data && data.dueTodayCount === 0
                ? "Nothing due — a good moment to add fresh vocabulary."
                : "Small, consistent sessions beat long, occasional ones."}
            </p>
          </div>
        </div>

        <div className="card-quiet">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <h2 className="font-display text-lg">Upcoming</h2>
            <Target className="h-4 w-4 text-muted-foreground" />
          </div>
          <ul className="divide-y divide-border">
            {(data?.upcoming ?? []).length === 0 && (
              <li className="px-5 py-4 text-sm text-muted-foreground">
                {isLoading ? "…" : "Nothing scheduled this week."}
              </li>
            )}
            {(data?.upcoming ?? []).map((c) => (
              <li key={c.id} className="flex items-center justify-between px-5 py-3">
                <span className="truncate font-display text-base italic">
                  {c.word?.spanish ?? "—"}
                </span>
                <span className="text-xs text-muted-foreground">{relative(c.due_at)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-10 card-quiet">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 className="font-display text-lg">Recent activity</h2>
          <Link to="/stats" className="text-xs text-muted-foreground hover:text-foreground">
            View stats →
          </Link>
        </div>
        <ul className="divide-y divide-border">
          {(data?.recent ?? []).length === 0 && (
            <li className="px-5 py-4 text-sm text-muted-foreground">
              No reviews yet — press <span className="kbd">R</span> to start.
            </li>
          )}
          {(data?.recent ?? []).map((r) => (
            <li key={r.id} className="flex items-center justify-between px-5 py-3">
              <div className="min-w-0">
                <div className="truncate font-display text-base">
                  {r.card?.word?.spanish ?? "—"}{" "}
                  <span className="text-muted-foreground">— {r.card?.word?.english ?? ""}</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <GradePill grade={r.grade} />
                <span className="text-xs text-muted-foreground">{relative(r.reviewed_at)}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  icon,
  emphasis,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  emphasis?: boolean;
}) {
  return (
    <div className={`card-quiet px-5 py-4 ${emphasis ? "ring-1 ring-accent/50" : ""}`}>
      <div className="flex items-center justify-between text-muted-foreground">
        <span className="text-xs uppercase tracking-widest">{label}</span>
        {icon}
      </div>
      <div className="mt-3 font-display text-3xl">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Progress({ value, max }: { value: number; max: number }) {
  const pct = Math.min(100, Math.round((value / Math.max(1, max)) * 100));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
      <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
    </div>
  );
}

function GradePill({ grade }: { grade: number }) {
  const map: Record<number, { l: string; c: string }> = {
    0: { l: "Again", c: "text-grade-again" },
    1: { l: "Hard", c: "text-grade-hard" },
    2: { l: "Good", c: "text-grade-good" },
    3: { l: "Easy", c: "text-grade-easy" },
  };
  const m = map[grade] ?? map[2];
  return <span className={`text-xs font-medium ${m.c}`}>{m.l}</span>;
}

function relative(iso: string) {
  const diff = new Date(iso).getTime() - Date.now();
  const s = Math.round(diff / 1000);
  const abs = Math.abs(s);
  const past = s < 0;
  if (abs < 60) return past ? "just now" : "soon";
  if (abs < 3600) return `${past ? "" : "in "}${Math.round(abs / 60)}m${past ? " ago" : ""}`;
  if (abs < 86400) return `${past ? "" : "in "}${Math.round(abs / 3600)}h${past ? " ago" : ""}`;
  return `${past ? "" : "in "}${Math.round(abs / 86400)}d${past ? " ago" : ""}`;
}
