/**
 * SM-2 spaced repetition (with light modernization).
 * Grades: 0=Again, 1=Hard, 2=Good, 3=Easy.
 */
export type Grade = 0 | 1 | 2 | 3;

export interface CardState {
  ease: number;
  interval_days: number;
  repetitions: number;
  lapses: number;
  state: "new" | "learning" | "review" | "mastered";
}

export interface NextState extends CardState {
  due_at: string;
}

const MIN_EASE = 1.3;
const MASTERY_INTERVAL = 180; // days; after this we consider "mastered" but still review

export function nextReview(prev: CardState, grade: Grade, now = new Date()): NextState {
  let { ease, interval_days, repetitions, lapses, state } = prev;

  // SM-2 grade mapping (Anki-inspired quality): Again=0, Hard=3, Good=4, Easy=5
  const q = grade === 0 ? 0 : grade === 1 ? 3 : grade === 2 ? 4 : 5;

  if (q < 3) {
    // Lapse
    repetitions = 0;
    interval_days = 1;
    lapses += 1;
    state = "learning";
    ease = Math.max(MIN_EASE, ease - 0.2);
  } else {
    // Update ease (SM-2 formula)
    ease = Math.max(MIN_EASE, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
    repetitions += 1;
    if (repetitions === 1) {
      interval_days = grade === 3 ? 3 : 1;
      state = "learning";
    } else if (repetitions === 2) {
      interval_days = grade === 3 ? 7 : grade === 1 ? 3 : 6;
      state = "review";
    } else {
      const factor = grade === 1 ? 1.2 : grade === 3 ? ease * 1.3 : ease;
      interval_days = Math.round(interval_days * factor);
      state = "review";
    }
  }

  if (interval_days >= MASTERY_INTERVAL) state = "mastered";

  const due = new Date(now.getTime() + interval_days * 24 * 60 * 60 * 1000);
  return { ease, interval_days, repetitions, lapses, state, due_at: due.toISOString() };
}

export function humanInterval(days: number): string {
  if (days < 1) return "<1d";
  if (days < 30) return `${days}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${(days / 365).toFixed(1)}y`;
}
