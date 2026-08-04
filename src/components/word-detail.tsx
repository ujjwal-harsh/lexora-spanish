import { useEffect, useState } from "react";
import { X, Volume2, Star, Sparkles } from "lucide-react";
import type { WordRow } from "@/lib/db";

function speak(text: string) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "es-ES";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* speech synthesis unavailable */
  }
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}

export function WordDetail({
  word,
  onClose,
  isOwner,
  onToggleFavorite,
  onEnrich,
}: {
  word: WordRow;
  onClose: () => void;
  isOwner: boolean;
  onToggleFavorite: () => void;
  onEnrich?: () => Promise<void>;
}) {
  const [enriching, setEnriching] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/20 backdrop-blur-sm md:items-center">
      <button className="absolute inset-0 cursor-default" aria-label="Close" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${word.spanish} details`}
        className="relative max-h-[85vh] w-full overflow-y-auto rounded-t-2xl border border-border bg-surface-elevated p-6 shadow-xl md:max-w-lg md:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <h2 className="font-display text-3xl italic">{word.spanish}</h2>
              <button
                onClick={() => speak(word.spanish)}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Play pronunciation"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-lg text-muted-foreground">{word.english}</p>
            {(word.ipa || word.pronunciation_text) && (
              <p className="mt-1 text-sm text-muted-foreground">
                {word.ipa && <span>/{word.ipa.replace(/^\/|\/$/g, "")}/</span>}
                {word.ipa && word.pronunciation_text && <span> · </span>}
                {word.pronunciation_text}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {onEnrich && (
              <button
                disabled={enriching}
                onClick={async () => {
                  setEnriching(true);
                  try {
                    await onEnrich();
                  } finally {
                    setEnriching(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground transition hover:border-border-strong hover:text-foreground disabled:opacity-50"
                title="Enrich word details using AI"
              >
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                <span>{enriching ? "Enriching…" : "Enrich with AI"}</span>
              </button>
            )}
            {isOwner && (
              <button
                onClick={onToggleFavorite}
                className={
                  word.favorite ? "text-accent" : "text-muted-foreground hover:text-foreground"
                }
                aria-label={word.favorite ? "Unfavorite" : "Favorite"}
              >
                <Star className="h-4 w-4" fill={word.favorite ? "currentColor" : "none"} />
              </button>
            )}
            <button
              onClick={onClose}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {(() => {
          const femMatch = word.notes?.match(/Feminine\s*(?:form)?:?\s*([^·\n]+)/i);
          const femForm = femMatch ? femMatch[1].trim() : null;
          return (
            <div className="mt-6 grid grid-cols-2 gap-4">
              <Field label="Part of speech" value={word.part_of_speech} />
              <Field
                label="Gender"
                value={
                  femForm
                    ? `${word.gender} (${femForm.startsWith("la ") ? femForm : `la ${femForm}`})`
                    : word.gender
                }
              />
              <Field label="Difficulty" value={word.difficulty} />
              {word.plural && <Field label="Plural" value={word.plural} />}
              {word.verb_type && <Field label="Verb type" value={word.verb_type} />}
            </div>
          );
        })()}

        {(word.example_es || word.example_en) && (
          <div className="mt-6 rounded-lg border border-border bg-surface p-4">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Example</p>
            {word.example_es && (
              <p className="mt-2 font-display text-lg italic">{word.example_es}</p>
            )}
            {word.example_en && (
              <p className="mt-1 text-sm text-muted-foreground">{word.example_en}</p>
            )}
          </div>
        )}

        {(word.synonyms ?? []).length > 0 && (
          <Field label="Synonyms" value={(word.synonyms ?? []).join(", ")} />
        )}
        {(word.antonyms ?? []).length > 0 && (
          <Field label="Antonyms" value={(word.antonyms ?? []).join(", ")} />
        )}
        {word.notes && (
          <div className="mt-6">
            <Field label="Notes" value={word.notes} />
          </div>
        )}

        {Array.isArray(word.tags) && word.tags.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {word.tags.map((t) => (
              <span key={t} className="rounded-full border border-border px-2 py-0.5 text-[10px]">
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
