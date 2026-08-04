import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/db";

export const Route = createFileRoute("/_authenticated/stats")({
  head: () => ({ meta: [{ title: "Stats — Lexora" }, { name: "robots", content: "noindex" }] }),
  component: StatsPage,
});

async function loadStats() {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("no user");
  const uid = u.user.id;
  const from = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString();
  const { data: reviews } = await db
    .from("reviews")
    .select("grade, reviewed_at, card:cards(word:words(spanish,english))")
    .eq("user_id", uid)
    .gte("reviewed_at", from)
    .order("reviewed_at", { ascending: false })
    .limit(2000);

  const rows = (reviews ?? []) as Array<{
    grade: number;
    reviewed_at: string;
    card: { word: { spanish: string; english: string } | null } | null;
  }>;
  const byDay = new Map<string, { total: number; good: number }>();
  for (const r of rows) {
    const day = r.reviewed_at.slice(0, 10);
    const cur = byDay.get(day) ?? { total: 0, good: 0 };
    cur.total++;
    if (r.grade >= 2) cur.good++;
    byDay.set(day, cur);
  }
  const days: { day: string; total: number; good: number }[] = [];
  for (let i = 89; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const v = byDay.get(d) ?? { total: 0, good: 0 };
    days.push({ day: d, total: v.total, good: v.good });
  }

  const totalReviews = rows.length;
  const retention = totalReviews
    ? Math.round((rows.filter((r) => r.grade >= 2).length / totalReviews) * 100)
    : 0;
  const avgPerActive = (() => {
    const active = days.filter((d) => d.total > 0);
    return active.length ? Math.round(rows.length / active.length) : 0;
  })();

  // Weakest words — most 'again' grades
  const lapseMap = new Map<string, number>();
  for (const r of rows) {
    if (r.grade === 0 && r.card?.word?.spanish) {
      const key = r.card.word.spanish;
      lapseMap.set(key, (lapseMap.get(key) ?? 0) + 1);
    }
  }
  const weakest = [...lapseMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);

  return { days, totalReviews, retention, avgPerActive, weakest };
}

function StatsPage() {
  const { data } = useQuery({ queryKey: ["stats"], queryFn: loadStats });
  const days = data?.days ?? [];
  const maxDay = Math.max(1, ...days.map((d) => d.total));

  return (
    <div className="mx-auto max-w-5xl px-6 py-10 md:px-10">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">Progress</p>
      <h1 className="mt-2 font-display text-4xl">Statistics</h1>

      <section className="mt-8 grid gap-3 md:grid-cols-3">
        <StatCard label="Reviews (90d)" value={data?.totalReviews ?? "—"} />
        <StatCard label="Retention" value={data ? `${data.retention}%` : "—"} />
        <StatCard label="Avg per active day" value={data?.avgPerActive ?? "—"} />
      </section>

      <section className="mt-8 card-quiet px-5 py-5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-xl">Activity — last 90 days</h2>
          <span className="text-xs text-muted-foreground">One column per day</span>
        </div>
        <div className="mt-6 flex h-40 items-end gap-[3px]">
          {days.map((d) => {
            const h = (d.total / maxDay) * 100;
            return (
              <div
                key={d.day}
                className="flex-1 rounded-sm bg-accent/70 hover:bg-accent"
                style={{
                  height: `${h}%`,
                  minHeight: d.total > 0 ? "3px" : "1px",
                  opacity: d.total === 0 ? 0.15 : 1,
                }}
                title={`${d.day}: ${d.total} reviews`}
              />
            );
          })}
        </div>
      </section>

      <section className="mt-8 card-quiet">
        <div className="border-b border-border px-5 py-3">
          <h2 className="font-display text-xl">Weakest words</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Most "again" grades over the last 90 days.
          </p>
        </div>
        <ul className="divide-y divide-border">
          {(data?.weakest ?? []).length === 0 && (
            <li className="px-5 py-4 text-sm text-muted-foreground">No lapses yet.</li>
          )}
          {(data?.weakest ?? []).map(([word, count]) => (
            <li key={word} className="flex items-center justify-between px-5 py-2 text-sm">
              <span className="font-display italic">{word}</span>
              <span className="text-xs text-muted-foreground">{count} lapses</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="card-quiet px-5 py-4">
      <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-2 font-display text-3xl">{value}</div>
    </div>
  );
}
