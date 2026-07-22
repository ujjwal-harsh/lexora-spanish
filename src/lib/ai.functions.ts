import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({ word: z.string().min(1).max(120) });

export const enrichSpanishWord = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => Input.parse(data))
  .handler(async ({ data }) => {
    const { enrichWord } = await import("./ai-gateway.server");
    return enrichWord(data.word);
  });
