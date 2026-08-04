/**
 * Lovable AI Gateway client. Server-only.
 * Bidirectional Spanish <-> English enrichment.
 */
export interface EnrichedWord {
  spanish: string;
  english: string;
  ipa?: string;
  part_of_speech?: string;
  gender?: string;
  example_es?: string;
  example_en?: string;
  synonyms?: string[];
  antonyms?: string[];
  difficulty?: "easy" | "medium" | "hard";
  notes?: string;
}

const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-2.5-flash";

// Heuristic language detection: Spanish uses accented chars/ñ, plus common
// Spanish-only short tokens. Falls back to English.
function detectLanguage(input: string): "es" | "en" {
  const s = input.trim().toLowerCase();
  if (/[áéíóúñü¿¡]/.test(s)) return "es";
  // Common Spanish function words / endings
  if (
    /^(el|la|los|las|un|una|unos|unas|de|del|y|o|pero|que|con|por|para|es|soy|estoy|hola|gracias|adiós|sí)$/.test(
      s,
    )
  )
    return "es";
  if (/(ción|dad|mente|ando|iendo|ísimo)$/.test(s)) return "es";
  return "en";
}

import { normalizeSpanishHeadword } from "./utils";

const SYSTEM = `You are a bilingual Spanish<->English lexicographer.

You receive a single word or short phrase. It may be in Spanish OR in English. Detect the source language, then produce the OTHER language and full metadata.

Respond with ONLY a compact JSON object matching this exact shape:
{"spanish":"","english":"","ipa":"","part_of_speech":"noun|verb|adjective|adverb|pronoun|preposition|conjunction|interjection|article|phrase|other","gender":"masculine|feminine|neuter|none","example_es":"","example_en":"","synonyms":[],"antonyms":[],"difficulty":"easy|medium|hard","notes":""}

Strict rules:
- ALWAYS fill BOTH "spanish" and "english" fields with real translations. Never leave either empty.
- Headword & Dual Gender: Clean any slash notation (e.g. "juez/a", "bloguero/a", "cirujano/a") into a single canonical headword in "spanish" (e.g. "juez", "bloguero"). For nouns or adjectives that vary by gender, state the alternate form in "notes" (e.g. "Feminine form: la jueza" or "Feminine form: la bloguera").
- If the input is English (e.g. "hello", "to run", "beautiful"), translate to the most common Spanish equivalent and place it in "spanish". Keep "english" as the natural English form (verbs: bare form without "to").
- If the input is Spanish (e.g. "hola", "correr", "hermoso"), place it in "spanish" and give a short natural English gloss (2-6 words) in "english".
- Verbs: use the Spanish infinitive; mark gender "none".
- Nouns: mark gender masculine/feminine (or "none" if not applicable). Use the singular form unless the input was clearly plural.
- IPA in narrow Spanish transcription when possible (e.g. "ˈola"). Empty string if unsure.
- Provide ONE short natural example sentence in Spanish (example_es) and its English translation (example_en).
- synonyms/antonyms: 0-3 short Spanish items each. Empty arrays if unsure.
- difficulty: easy for CEFR A1-A2, medium for B1-B2, hard for C1+.
- notes: at most one short line (usage/regional/false-friend/alternate gender); empty string if nothing useful.
- Output MUST be valid JSON, no markdown, no commentary.`;

export async function enrichWord(input: string): Promise<EnrichedWord> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("Missing LOVABLE_API_KEY");

  const rawCleaned = input.trim();
  if (!rawCleaned) throw new Error("Empty input");

  const lang = detectLanguage(rawCleaned);
  const normalized = lang === "es" ? normalizeSpanishHeadword(rawCleaned) : { clean: rawCleaned };
  const cleaned = normalized.clean || rawCleaned;

  const userMsg =
    lang === "en"
      ? `English input: "${cleaned}"\nTranslate to Spanish and fill all fields.`
      : `Spanish input: "${cleaned}" (raw: "${rawCleaned}")\nProvide the English translation, clean headword, and fill all fields.`;

  const res = await fetch(GATEWAY, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": key,
      "X-Lovable-AIG-SDK": "custom-fetch",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: userMsg },
      ],
      response_format: { type: "json_object" },
      temperature: 0.2,
    }),
  });

  if (res.status === 429) throw new Error("AI rate limit. Try again in a moment.");
  if (res.status === 402)
    throw new Error("AI credits exhausted. Add credits in workspace billing.");
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`AI gateway error: ${res.status} ${body.slice(0, 120)}`);
  }

  const json = (await res.json()) as {
    choices: { message: { content: string } }[];
  };
  const raw = json.choices?.[0]?.message?.content ?? "{}";

  let parsed: EnrichedWord;
  try {
    parsed = JSON.parse(raw) as EnrichedWord;
  } catch {
    // Attempt to extract a JSON object if the model wrapped it.
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("AI returned invalid JSON");
    parsed = JSON.parse(m[0]) as EnrichedWord;
  }

  // Safety: ensure both sides are populated. If the model echoed the input,
  // at least keep the user's original in the correct slot.
  if (!parsed.spanish && lang === "es") parsed.spanish = cleaned;
  if (!parsed.english && lang === "en") parsed.english = cleaned;

  if (normalized.altGenderNote && !parsed.notes?.toLowerCase().includes("feminine")) {
    parsed.notes = parsed.notes
      ? `${parsed.notes} · ${normalized.altGenderNote}`
      : normalized.altGenderNote;
  }

  return parsed;
}
