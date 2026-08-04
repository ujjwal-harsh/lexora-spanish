import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface NormalizedHeadword {
  clean: string;
  altGenderNote?: string;
}

export function normalizeSpanishHeadword(input: string): NormalizedHeadword {
  let s = input.trim();
  if (!s) return { clean: "" };

  // Strip leading articles
  const articleMatch = s.match(/^(el|la|los|las)\s+(.+)$/i);
  if (articleMatch) {
    s = articleMatch[2].trim();
  }

  // Handle slash gender notation: e.g. bloguero/a, juez/a, cirujano/a, ginecólogo/a, simpático/a, vosotros/as
  const slashMatch = s.match(/^(.+?)\/(a|as|o|os)$/i);
  if (slashMatch) {
    const stem = slashMatch[1].trim();
    const suffix = slashMatch[2].toLowerCase();
    let fem = "";

    if (suffix === "a") {
      if (stem.endsWith("o")) {
        fem = stem.slice(0, -1) + "a";
      } else {
        fem = stem + "a";
      }
    } else if (suffix === "as") {
      if (stem.endsWith("os")) {
        fem = stem.slice(0, -2) + "as";
      } else {
        fem = stem + "as";
      }
    }

    const altNote = fem ? `Feminine form: la ${fem}` : undefined;
    return { clean: stem, altGenderNote: altNote };
  }

  return { clean: s };
}

export function getNormalizedKey(spanishWord: string): string {
  const { clean } = normalizeSpanishHeadword(spanishWord);
  return clean
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}
