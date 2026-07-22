/**
 * Typed wrappers around the auto-generated Supabase client.
 * The generated types.ts is currently a stub; we declare precise row types
 * here so components can query safely without waiting on regeneration.
 */
import { supabase as raw } from "@/integrations/supabase/client";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const db = raw as any;

export type Pos =
  | "noun"
  | "verb"
  | "adjective"
  | "adverb"
  | "pronoun"
  | "preposition"
  | "conjunction"
  | "interjection"
  | "article"
  | "phrase"
  | "other";

export type GenderT = "masculine" | "feminine" | "neuter" | "none";
export type DifficultyT = "easy" | "medium" | "hard";
export type WordStatusT = "pending" | "approved" | "rejected";
export type CardStateT = "new" | "learning" | "review" | "mastered";
export type CardDirectionT = "es_en" | "en_es" | "cloze";

export interface WordRow {
  id: string;
  user_id: string;
  language: string;
  spanish: string;
  english: string;
  ipa: string | null;
  pronunciation_text: string | null;
  gender: GenderT;
  part_of_speech: Pos;
  plural: string | null;
  verb_type: string | null;
  conjugation: unknown;
  example_es: string | null;
  example_en: string | null;
  notes: string | null;
  difficulty: DifficultyT;
  frequency: number | null;
  tags: string[];
  image_url: string | null;
  audio_url: string | null;
  synonyms: string[];
  antonyms: string[];
  favorite: boolean;
  source: string | null;
  status: WordStatusT;
  created_at: string;
  updated_at: string;
}

export interface CardRow {
  id: string;
  user_id: string;
  word_id: string;
  direction: CardDirectionT;
  ease: number;
  interval_days: number;
  repetitions: number;
  lapses: number;
  due_at: string;
  last_reviewed_at: string | null;
  state: CardStateT;
}

export interface CardWithWord extends CardRow {
  word: WordRow;
}

export interface ProfileRow {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  daily_goal: number;
  timezone: string;
  streak_current: number;
  streak_longest: number;
  last_review_date: string | null;
  theme: string;
}
