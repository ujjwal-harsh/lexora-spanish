import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { db, type WordRow, type Pos, type GenderT, type DifficultyT } from "@/lib/db";
import { enrichSpanishWord } from "@/lib/ai.functions";
import { getNormalizedKey, normalizeSpanishHeadword } from "@/lib/utils";
import {
  Plus,
  Upload,
  Star,
  Trash2,
  Search,
  Sparkles,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";
import { useHotkeys } from "@/hooks/use-hotkeys";
import { WordDetail } from "@/components/word-detail";

export const Route = createFileRoute("/_authenticated/vocabulary/")({
  head: () => ({
    meta: [
      { title: "Vocabulary — Lexora" },
      {
        name: "description",
        content: "Browse the shared Spanish vocabulary dictionary in Lexora.",
      },
      { property: "og:title", content: "Vocabulary — Lexora" },
      {
        property: "og:description",
        content: "Browse the shared Spanish vocabulary dictionary in Lexora.",
      },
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
    .limit(5000);
  return { words: (data ?? []) as WordRow[], uid: u.user?.id ?? null };
}

function VocabPage() {
  const qc = useQueryClient();
  const enrichFn = useServerFn(enrichSpanishWord);
  const { data, isLoading } = useQuery({ queryKey: ["words"], queryFn: loadWords });
  const words = useMemo(() => data?.words ?? [], [data?.words]);
  const uid = data?.uid ?? null;
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [enrichingBatch, setEnrichingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(
    null,
  );

  useEffect(() => {
    (async () => {
      if (!uid) return;
      const { data } = await db
        .from("user_roles")
        .select("role")
        .eq("user_id", uid)
        .eq("role", "admin")
        .maybeSingle();
      if (data) setIsAdmin(true);
    })();
  }, [uid]);

  const isMissingDetails = (w: WordRow) => {
    const hasExample = !!w.example_es && w.example_es.trim().length > 0;
    const hasIpa = !!w.ipa && w.ipa.trim().length > 0;
    const hasPos = !!w.part_of_speech && w.part_of_speech !== "other";
    const isNounOrUnclassified =
      !w.part_of_speech || w.part_of_speech === "noun" || w.part_of_speech === "other";
    const hasGender = !isNounOrUnclassified || (!!w.gender && w.gender !== "none");

    return !hasExample || !hasIpa || !hasPos || !hasGender;
  };

  const missingCount = useMemo(() => {
    return words.filter(isMissingDetails).length;
  }, [words]);

  const handleEnrichAllMissing = async () => {
    const targets = words.filter(isMissingDetails);
    if (targets.length === 0) {
      return toast.info("All words already have rich details!");
    }

    setEnrichingBatch(true);
    setBatchProgress({ current: 0, total: targets.length });
    toast.info(`Starting AI enrichment for ${targets.length} words…`);

    let successCount = 0;
    const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

    for (let i = 0; i < targets.length; i++) {
      const w = targets[i];
      setBatchProgress({ current: i + 1, total: targets.length });

      let attempts = 0;
      let success = false;
      while (attempts < 5 && !success) {
        attempts++;
        try {
          const r = await enrichFn({ data: { word: w.spanish } });
          await db
            .from("words")
            .update({
              english: r.english || w.english,
              ipa: r.ipa || w.ipa,
              part_of_speech: (r.part_of_speech as Pos) || w.part_of_speech,
              gender: (r.gender as GenderT) || w.gender,
              example_es: r.example_es || w.example_es,
              example_en: r.example_en || w.example_en,
              difficulty: (r.difficulty as DifficultyT) || w.difficulty,
              notes: r.notes || w.notes,
            })
            .eq("id", w.id);
          successCount++;
          success = true;
        } catch (err) {
          const msg = err instanceof Error ? err.message : "";
          if (msg.includes("rate limit") || msg.includes("429")) {
            // Rate limit hit: wait 3s * attempt number before retrying
            await sleep(3000 * attempts);
          } else if (attempts < 4) {
            await sleep(1200);
          } else {
            console.error(`Failed to enrich word ${w.spanish}:`, err);
          }
        }
      }

      // Small 300ms delay between items to avoid bursting rate limiters
      await sleep(300);
    }

    setEnrichingBatch(false);
    setBatchProgress(null);
    qc.invalidateQueries({ queryKey: ["words"] });
    toast.success(`Successfully enriched ${successCount} of ${targets.length} words!`);
  };

  const handleEnrichSingleWord = async (w: WordRow) => {
    try {
      const r = await enrichFn({ data: { word: w.spanish } });
      const { error } = await db
        .from("words")
        .update({
          english: r.english || w.english,
          ipa: r.ipa || w.ipa,
          part_of_speech: (r.part_of_speech as Pos) || w.part_of_speech,
          gender: (r.gender as GenderT) || w.gender,
          example_es: r.example_es || w.example_es,
          example_en: r.example_en || w.example_en,
          difficulty: (r.difficulty as DifficultyT) || w.difficulty,
          notes: r.notes || w.notes,
        })
        .eq("id", w.id);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["words"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to enrich word");
    }
  };

  const [cleaning, setCleaning] = useState(false);

  const handleCleanAndDeduplicate = async () => {
    if (words.length === 0) return toast.info("No words to deduplicate");
    setCleaning(true);
    toast.info("Scanning for duplicate & improper entries…");

    // Group words by normalized root key
    const groups = new Map<string, WordRow[]>();
    for (const w of words) {
      const key = getNormalizedKey(w.spanish);
      const list = groups.get(key) ?? [];
      list.push(w);
      groups.set(key, list);
    }

    let deletedCount = 0;
    let cleanedCount = 0;
    const idsToDelete: string[] = [];

    for (const [, group] of groups.entries()) {
      if (group.length > 1) {
        // Score each entry: prefer entry with example sentence, valid part of speech, IPA, no slashes
        const scored = group.map((w) => {
          let score = 0;
          if (w.example_es && w.example_es.trim()) score += 10;
          if (w.part_of_speech && w.part_of_speech !== "other") score += 5;
          if (w.ipa && w.ipa.trim()) score += 3;
          if (w.gender && w.gender !== "none") score += 2;
          if (!w.spanish.includes("/")) score += 5;
          if (w.notes && w.notes.trim()) score += 2;
          return { w, score };
        });

        // Sort descending score, then ascending created_at
        scored.sort(
          (a, b) =>
            b.score - a.score ||
            new Date(a.w.created_at).getTime() - new Date(b.w.created_at).getTime(),
        );

        const best = scored[0].w;
        const dups = scored.slice(1).map((s) => s.w);

        for (const dup of dups) {
          idsToDelete.push(dup.id);
        }

        // Clean slash notation on best word if present (e.g. "juez/a" -> "juez")
        const norm = normalizeSpanishHeadword(best.spanish);
        if (norm.clean && norm.clean !== best.spanish) {
          const notesUpdate =
            norm.altGenderNote && !best.notes?.toLowerCase().includes("feminine")
              ? best.notes
                ? `${best.notes} · ${norm.altGenderNote}`
                : norm.altGenderNote
              : best.notes;

          await db
            .from("words")
            .update({
              spanish: norm.clean,
              notes: notesUpdate,
            })
            .eq("id", best.id);
          cleanedCount++;
        }
      } else if (group.length === 1) {
        // Clean slash notation on single word if present
        const w = group[0];
        const norm = normalizeSpanishHeadword(w.spanish);
        if (norm.clean && norm.clean !== w.spanish) {
          const notesUpdate =
            norm.altGenderNote && !w.notes?.toLowerCase().includes("feminine")
              ? w.notes
                ? `${w.notes} · ${norm.altGenderNote}`
                : norm.altGenderNote
              : w.notes;

          await db
            .from("words")
            .update({
              spanish: norm.clean,
              notes: notesUpdate,
            })
            .eq("id", w.id);
          cleanedCount++;
        }
      }
    }

    if (idsToDelete.length > 0) {
      await db.from("cards").delete().in("word_id", idsToDelete);
      const { error } = await db.from("words").delete().in("id", idsToDelete);
      if (error) {
        setCleaning(false);
        return toast.error(`Error deleting duplicates: ${error.message}`);
      }
      deletedCount = idsToDelete.length;
    }

    setCleaning(false);
    qc.invalidateQueries({ queryKey: ["words"] });
    toast.success(
      `Cleaned dictionary! Removed ${deletedCount} duplicate(s)${
        cleanedCount ? `, normalized ${cleanedCount} headwords` : ""
      }.`,
    );
  };

  const filtered = useMemo(() => {
    const term = q.toLowerCase().trim();
    return words.filter((w) => {
      if (
        term &&
        !(
          w.spanish.toLowerCase().includes(term) ||
          w.english.toLowerCase().includes(term) ||
          w.notes?.toLowerCase().includes(term) ||
          (Array.isArray(w.tags) && w.tags.some((t) => t.toLowerCase().includes(term))) ||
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
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            Shared dictionary
          </p>
          <h1 className="mt-2 font-display text-4xl">
            {words.length} <span className="text-muted-foreground">words</span>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <>
              <button
                disabled={cleaning || enrichingBatch}
                onClick={handleCleanAndDeduplicate}
                className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-elevated px-4 py-2 text-sm font-medium transition hover:border-border-strong disabled:opacity-50"
                title="Scan dictionary, delete duplicate entries, and normalize slash headwords"
              >
                {cleaning ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4 text-destructive" />
                )}
                <span>{cleaning ? "Cleaning…" : "Clean & Deduplicate"}</span>
              </button>
              <button
                disabled={enrichingBatch || cleaning}
                onClick={handleEnrichAllMissing}
                className="inline-flex items-center gap-2 rounded-md border border-accent/40 bg-accent/10 px-4 py-2 text-sm font-medium text-accent transition hover:bg-accent/20 disabled:opacity-50"
                title="Automatically fetch IPA, part of speech, gender, and example sentences for words missing details"
              >
                {enrichingBatch ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>
                  {enrichingBatch
                    ? `Enriching (${batchProgress?.current}/${batchProgress?.total})…`
                    : `Enrich missing details${missingCount > 0 ? ` (${missingCount})` : ""}`}
                </span>
              </button>
            </>
          )}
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
                    w.favorite
                      ? "text-accent"
                      : "text-muted-foreground/50 hover:text-muted-foreground"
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
                  {(w.example_es || (Array.isArray(w.tags) && w.tags.length > 0)) && (
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {w.example_es && <span className="truncate italic">"{w.example_es}"</span>}
                      {(w.tags ?? []).map((t) => (
                        <span
                          key={t}
                          className="rounded-full border border-border px-2 py-0.5 text-[10px]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
                <div className="hidden shrink-0 text-[11px] uppercase tracking-widest text-muted-foreground md:block">
                  {w.part_of_speech}
                </div>
                {w.user_id === uid || isAdmin ? (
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
          onEnrich={() => handleEnrichSingleWord(words.find((w) => w.id === openId)!)}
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
