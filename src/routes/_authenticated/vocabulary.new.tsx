import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/db";
import { enrichSpanishWord } from "@/lib/ai.functions";
import { Sparkles, ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/_authenticated/vocabulary/new")({
  head: () => ({
    meta: [{ title: "Add a word — Lexora" }, { name: "robots", content: "noindex" }],
  }),
  component: NewWord,
});

function NewWord() {
  const navigate = useNavigate();
  const enrich = useServerFn(enrichSpanishWord);
  const [saving, setSaving] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [form, setForm] = useState({
    spanish: "",
    english: "",
    ipa: "",
    part_of_speech: "other",
    gender: "none",
    example_es: "",
    example_en: "",
    tags: "",
    notes: "",
    difficulty: "medium",
  });

  const set = <K extends keyof typeof form>(k: K, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const autofill = async () => {
    const source = form.spanish.trim() || form.english.trim();
    if (!source) return toast.error("Enter a Spanish or English word first");
    setEnriching(true);
    try {
      const r = await enrich({ data: { word: source } });
      setForm((f) => ({
        ...f,
        spanish: r.spanish || f.spanish,
        english: r.english || f.english,
        ipa: r.ipa || f.ipa,
        part_of_speech: (r.part_of_speech as string) || f.part_of_speech,
        gender: (r.gender as string) || f.gender,
        example_es: r.example_es || f.example_es,
        example_en: r.example_en || f.example_en,
        difficulty: (r.difficulty as string) || f.difficulty,
        notes: r.notes || f.notes,
      }));
      toast.success("Filled with AI");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI unavailable");
    } finally {
      setEnriching(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.spanish.trim() || !form.english.trim()) {
      return toast.error("Both Spanish and English are required");
    }
    setSaving(true);
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) {
      setSaving(false);
      return toast.error("Not signed in");
    }
    const tags = form.tags
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const { error } = await db.from("words").insert({
      user_id: u.user.id,
      spanish: form.spanish.trim(),
      english: form.english.trim(),
      ipa: form.ipa || null,
      part_of_speech: form.part_of_speech,
      gender: form.gender,
      example_es: form.example_es || null,
      example_en: form.example_en || null,
      tags,
      notes: form.notes || null,
      difficulty: form.difficulty,
      source: "manual",
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Word added");
    navigate({ to: "/vocabulary" });
  };

  return (
    <div className="mx-auto max-w-2xl px-6 py-10 md:px-10">
      <button
        onClick={() => navigate({ to: "/vocabulary" })}
        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Vocabulary
      </button>
      <h1 className="mt-4 font-display text-4xl">Add a word</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Fill in what you know — or use AI to complete the rest.
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <div className="grid gap-3 md:grid-cols-2">
          <Field
            label="Spanish"
            value={form.spanish}
            onChange={(v) => set("spanish", v)}
            placeholder="hola"
            autoFocus
          />
          <Field
            label="English"
            value={form.english}
            onChange={(v) => set("english", v)}
            placeholder="hello"
          />
        </div>

        <button
          type="button"
          onClick={autofill}
          disabled={enriching}
          className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-border-strong disabled:opacity-60"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {enriching ? "Fetching…" : "Autofill with AI"}
        </button>

        <div className="grid gap-3 md:grid-cols-3">
          <Field label="IPA" value={form.ipa} onChange={(v) => set("ipa", v)} placeholder="ˈola" />
          <Select
            label="Part of speech"
            value={form.part_of_speech}
            onChange={(v) => set("part_of_speech", v)}
            options={[
              "noun",
              "verb",
              "adjective",
              "adverb",
              "pronoun",
              "preposition",
              "conjunction",
              "interjection",
              "article",
              "phrase",
              "other",
            ]}
          />
          <Select
            label="Gender"
            value={form.gender}
            onChange={(v) => set("gender", v)}
            options={["none", "masculine", "feminine", "neuter"]}
          />
        </div>

        <Field
          label="Example (Spanish)"
          value={form.example_es}
          onChange={(v) => set("example_es", v)}
          placeholder="Hola, ¿cómo estás?"
        />
        <Field
          label="Example (English)"
          value={form.example_en}
          onChange={(v) => set("example_en", v)}
          placeholder="Hi, how are you?"
        />

        <div className="grid gap-3 md:grid-cols-2">
          <Field
            label="Tags (comma separated)"
            value={form.tags}
            onChange={(v) => set("tags", v)}
            placeholder="greetings, basics"
          />
          <Select
            label="Difficulty"
            value={form.difficulty}
            onChange={(v) => set("difficulty", v)}
            options={["easy", "medium", "hard"]}
          />
        </div>

        <label className="block">
          <span className="mb-1 block text-xs text-muted-foreground">Notes</span>
          <textarea
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            rows={3}
            className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm outline-none focus:border-border-strong"
          />
        </label>

        <div className="flex justify-end gap-2 pt-4">
          <button
            type="button"
            onClick={() => navigate({ to: "/vocabulary" })}
            className="rounded-md border border-border bg-surface-elevated px-4 py-2 text-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save word"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-muted-foreground">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm outline-none focus:border-border-strong"
      />
    </label>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-muted-foreground">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm outline-none focus:border-border-strong"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
