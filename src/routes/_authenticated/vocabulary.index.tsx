import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { db, type WordRow } from "@/lib/db";
import { Plus, Upload, Star, Trash2, Search } from "lucide-react";
import { useHotkeys } from "@/hooks/use-hotkeys";
import { WordDetail } from "@/components/word-detail";

export const Route = createFileRoute("/_authenticated/vocabulary/")({
  head: () => ({
    meta: [
      { title: "Vocabulary — Lexora" },
      { name: "description", content: "Browse the shared Spanish vocabulary dictionary in Lexora." },
      { property: "og:title", content: "Vocabulary — Lexora" },
      { property: "og:description", content: "Browse the shared Spanish vocabulary dictionary in Lexora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: VocabPage,
});

type Filter = "all" | "mine" | "favorites" | "recent";

async function loadWords(): Promise<{ words: WordRow[]; uid: string | null }> {
  const { data: u } = await supabase.auth.getUser();
  const { data } = await db
    .from("words")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1000);
  return { words: (data ?? []) as WordRow[], uid: u.user?.id ?? null };
}

function VocabPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["words"], queryFn: loadWords });
  const words = data?.words ?? [];
  const uid = data?.uid ?? null;
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = q.toLowerCase().trim();
    return words.filter((w) => {
      if (
        term &&
        !(
          w.spanish.toLowerCase().includes(term) ||
          w.english.toLowerCase().includes(term) ||
          w.tags.some((t) => t.toLowerCase().includes(term)) ||
          (w.example_es ?? "").toLowerCase().includes(term)
        )
      )
        return false;
      if (filter === "mine" && w.user_id !== uid) return false;
      if (filter === "favorites" && !w.favorite) return false;
      if (filter === "recent") {
        const days = (Date.now() - new Date(w.created_at).getTime()) / 86400000;
        if (days > 7) return false;
      }
      return true;
    });
  }, [words, q, filter, uid]);

  useHotkeys(
    {
      "/": (e) => {
        e.preventDefault();
        (document.getElementById("vocab-search") as HTMLInputElement | null)?.focus();
      },
    },
    [],
  );

  const toggleFav = async (w: WordRow) => {
    await db.from("words").update({ favorite: !w.favorite }).eq("id", w.id);
    qc.invalidateQueries({ queryKey: ["words"] });
  };

  const remove = async (w: WordRow) => {
    if (!confirm(`Delete "${w.spanish}"?`)) return;
    const { error } = await db.from("words").delete().eq("id", w.id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["words"] });
    toast.success("Deleted");
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 md:px-10">
      <header className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Shared dictionary</p>
          <h1 className="mt-2 font-display text-4xl">
            {words.length} <span className="text-muted-foreground">words</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/vocabulary/new"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            <Plus className="h-4 w-4" /> Add word
          </Link>
          <Link
            to="/vocabulary/import"
            className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-elevated px-4 py-2 text-sm font-medium"
          >
            <Upload className="h-4 w-4" /> Import
          </Link>
        </div>
      </header>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            id="vocab-search"
            placeholder="Search words, meanings, tags…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full rounded-md border border-border bg-surface-elevated py-2 pl-10 pr-16 text-sm outline-none focus:border-border-strong"
          />
          <span className="kbd absolute right-2 top-1/2 -translate-y-1/2">/</span>
        </div>
        <div className="flex gap-1 rounded-md border border-border bg-surface-elevated p-0.5">
          {(["all", "mine", "favorites", "recent"] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded px-3 py-1.5 text-xs capitalize transition ${
                filter === f ? "bg-secondary text-foreground" : "text-muted-foreground"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 card-quiet overflow-hidden">
        {isLoading ? (
          <div className="px-5 py-10 text-sm text-muted-foreground">Loading…</div>
        ) : filtered.length === 0 ? (
          <EmptyState hasWords={words.length > 0} />
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((w) => (
              <li key={w.id} className="flex items-center gap-4 px-5 py-3 hover:bg-surface">
                <button
                  disabled={w.user_id !== uid}
                  onClick={() => toggleFav(w)}
                  className={`shrink-0 ${
                    w.favorite ? "text-accent" : "text-muted-foreground/50 hover:text-muted-foreground"
                  }`}
                  aria-label={w.favorite ? "Unfavorite" : "Favorite"}
                >
                  <Star className="h-4 w-4" fill={w.favorite ? "currentColor" : "none"} />
                </button>
                <button onClick={() => setOpenId(w.id)} className="min-w-0 flex-1 text-left">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display text-lg italic">{w.spanish}</span>
                    <span className="truncate text-sm text-muted-foreground">— {w.english}</span>
                  </div>
                  {(w.example_es || w.tags.length > 0) && (
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {w.example_es && <span className="truncate italic">"{w.example_es}"</span>}
                      {w.tags.map((t) => (
                        <span key={t} className="rounded-full border border-border px-2 py-0.5 text-[10px]">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
                <div className="hidden shrink-0 text-[11px] uppercase tracking-widest text-muted-foreground md:block">
                  {w.part_of_speech}
                </div>
                {w.user_id === uid ? (
                  <button
                    onClick={() => remove(w)}
                    className="shrink-0 text-muted-foreground/50 hover:text-destructive"
                    aria-label="Delete word"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : (
                  <span className="shrink-0 text-[10px] uppercase tracking-widest text-muted-foreground">
                    Shared
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {openId && words.find((w) => w.id === openId) && (
        <WordDetail
          word={words.find((w) => w.id === openId)!}
          isOwner={words.find((w) => w.id === openId)!.user_id === uid}
          onToggleFavorite={() => toggleFav(words.find((w) => w.id === openId)!)}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  );
}

function EmptyState({ hasWords }: { hasWords: boolean }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="font-display text-2xl">
        {hasWords ? "Nothing matches your search." : "The dictionary is empty."}
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        {hasWords ? "Try a different word or clear the filter." : "Add your first word to begin."}
      </p>
      {!hasWords && (
        <div className="mt-6 flex justify-center gap-2">
          <Link
            to="/vocabulary/new"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Add a word
          </Link>
          <Link
            to="/vocabulary/import"
            className="rounded-md border border-border bg-surface-elevated px-4 py-2 text-sm font-medium"
          >
            Import from paste
          </Link>
        </div>
      )}
    </div>
  );
}