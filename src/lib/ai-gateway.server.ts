/**
 * Lovable AI Gateway client. Server-only.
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
const MODEL = "google/gemini-2.5-flash-lite";

const SYSTEM = `You are a Spanish vocabulary lexicographer. Given a Spanish word or a bare English word, respond ONLY with a compact JSON object matching this shape:
{"spanish":"...","english":"short English gloss","ipa":"","part_of_speech":"noun|verb|adjective|adverb|pronoun|preposition|conjunction|interjection|article|phrase|other","gender":"masculine|feminine|neuter|none","example_es":"","example_en":"","synonyms":[],"antonyms":[],"difficulty":"easy|medium|hard","notes":""}
Rules: pick the most common meaning; keep gloss short (2-6 words); for verbs use infinitive in spanish and mark gender "none"; give a natural short example sentence in Spanish and its English translation.`;

export async function enrichWord(input: string): Promise<EnrichedWord> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("Missing LOVABLE_API_KEY");

  const res = await fetch(GATEWAY, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": key,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: input.trim() },
      ],
      response_format: { type: "json_object" },
    }),
  });

  if (res.status === 429) throw new Error("AI rate limit. Try again in a moment.");
  if (res.status === 402) throw new Error("AI credits exhausted. Add credits in workspace billing.");
  if (!res.ok) throw new Error(`AI gateway error: ${res.status}`);

  const json = (await res.json()) as {
    choices: { message: { content: string } }[];
  };
  const raw = json.choices?.[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(raw) as EnrichedWord;
  return parsed;
}
