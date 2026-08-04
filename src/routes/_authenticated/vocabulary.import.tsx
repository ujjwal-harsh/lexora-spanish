import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/db";
import { enrichSpanishWord } from "@/lib/ai.functions";
import { getNormalizedKey, normalizeSpanishHeadword } from "@/lib/utils";
import { ArrowLeft, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/vocabulary/import")({
  head: () => ({
    meta: [{ title: "Import vocabulary — Lexora" }, { name: "robots", content: "noindex" }],
  }),
  component: ImportPage,
});

interface ParsedRow {
  spanish: string;
  english: string;
  needsEnrichment?: boolean;
}

function parse(text: string): ParsedRow[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => !/^#/.test(l))
    .map<ParsedRow>((line) => {
      const m = line.match(/^(.+?)\s*[-—–:=|\t]\s*(.+)$/);
      if (m) return { spanish: m[1].trim(), english: m[2].trim() };
      return { spanish: line, english: "", needsEnrichment: true };
    });
}

function ImportPage() {
  const navigate = useNavigate();
  const enrich = useServerFn(enrichSpanishWord);
  const [text, setText] = useState("hola - hello\ngracias - thank you\ncomer\nbiblioteca");
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [useAI, setUseAI] = useState(true);

  const parsed = useMemo(() => parse(text), [text]);

  const preview = () => {
    setRows(parsed);
    toast.success(`Parsed ${parsed.length} rows`);
  };

  const importAll = async () => {
    if (parsed.length === 0) return toast.error("Nothing to import");
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) {
      setBusy(false);
      return toast.error("Not signed in");
    }

    // Dedupe against existing using normalized keys
    const { data: existing } = await db.from("words").select("spanish");
    const existingSet = new Set(
      ((existing ?? []) as { spanish: string }[]).map((w) => getNormalizedKey(w.spanish)),
    );
    const fresh = parsed.filter((p) => !existingSet.has(getNormalizedKey(p.spanish)));

    let enrichedCount = 0;
    const toInsert = [];
    for (const row of fresh) {
      const norm = normalizeSpanishHeadword(row.spanish);
      const cleanSpanish = norm.clean || row.spanish;
      let english = row.english;
      let extra: Record<string, unknown> = {};

      if (useAI) {
        try {
          const r = await enrich({ data: { word: cleanSpanish } });
          english = row.english || r.english || cleanSpanish;
          let notes = r.notes || null;
          if (norm.altGenderNote && !notes?.toLowerCase().includes("feminine")) {
            notes = notes ? `${notes} · ${norm.altGenderNote}` : norm.altGenderNote;
          }
          extra = {
            ipa: r.ipa || null,
            part_of_speech: r.part_of_speech || "other",
            gender: r.gender || "none",
            example_es: r.example_es || null,
            example_en: r.example_en || null,
            difficulty: r.difficulty || "medium",
            notes,
          };
          enrichedCount++;
        } catch {
          if (!english) english = cleanSpanish;
        }
      } else if (norm.altGenderNote) {
        extra.notes = norm.altGenderNote;
      }

      toInsert.push({
        user_id: u.user.id,
        spanish: cleanSpanish,
        english,
        source: "import",
        ...extra,
      });
    }

    if (toInsert.length === 0) {
      setBusy(false);
      return toast.info(`All ${parsed.length} already exist`);
    }
    const { error } = await db.from("words").insert(toInsert);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(
      `Imported ${toInsert.length}${enrichedCount ? ` (${enrichedCount} enriched)` : ""}${
        parsed.length - toInsert.length > 0
          ? ` · ${parsed.length - toInsert.length} duplicates skipped`
          : ""
      }`,
    );
    navigate({ to: "/vocabulary" });
  };

  return (
    <div className="mx-auto max-w-3xl px-6 py-10 md:px-10">
      <button
        onClick={() => navigate({ to: "/vocabulary" })}
        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Vocabulary
      </button>
      <h1 className="mt-4 font-display text-4xl">Import vocabulary</h1>
      <p className="mt-2 max-w-xl text-sm text-muted-foreground">
        Paste one entry per line. Use{" "}
        <code className="rounded bg-secondary px-1 text-xs">spanish - english</code> (any of{" "}
        <code>-</code>, <code>—</code>, <code>:</code>, <code>|</code>, or tab). Lines with only a
        Spanish word can be filled in by AI.
      </p>

      <label className="mt-6 block">
        <span className="mb-1 block text-xs text-muted-foreground">Paste</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={10}
          className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 font-mono text-sm outline-none focus:border-border-strong"
        />
      </label>

      <label className="mt-3 inline-flex items-center gap-2 text-sm text-muted-foreground">
        <input
          type="checkbox"
          checked={useAI}
          onChange={(e) => setUseAI(e.target.checked)}
          className="h-4 w-4"
        />
        <Sparkles className="h-3.5 w-3.5" />
        Autofill missing meanings & examples with AI
      </label>

      <div className="mt-4 flex gap-2">
        <button
          onClick={preview}
          className="rounded-md border border-border bg-surface-elevated px-4 py-2 text-sm"
        >
          Preview ({parsed.length})
        </button>
        <button
          onClick={importAll}
          disabled={busy}
          className="rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
        >
          {busy ? "Importing…" : `Import ${parsed.length}`}
        </button>
      </div>

      {rows.length > 0 && (
        <div className="mt-6 card-quiet overflow-hidden">
          <div className="border-b border-border px-4 py-2 text-xs uppercase tracking-widest text-muted-foreground">
            Preview
          </div>
          <ul className="max-h-72 divide-y divide-border overflow-y-auto">
            {rows.map((r, i) => (
              <li key={i} className="flex items-center justify-between px-4 py-2 text-sm">
                <span className="font-display italic">{r.spanish}</span>
                <span className="text-muted-foreground">
                  {r.english || (r.needsEnrichment ? <em>will be enriched</em> : "—")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
