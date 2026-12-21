import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

/*
 * Admin-only Arabic → English translation for fashion copy (CLAUDE.md §4).
 * Uses @google/genai with gemini-2.5-flash and STRICT JSON output: the model gets a
 * flat { key: arabicText } object and must return the same keys in English.
 * Never called from the storefront; results are saved once into *_en columns.
 */

export const TRANSLATE_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

export class TranslateError extends Error {
  constructor(
    public code: "no_key" | "upstream" | "bad_output",
    message: string,
  ) {
    super(message);
  }
}

export const MAX_KEYS = 80;
export const MAX_CHARS = 4000;

export const textsSchema = z
  .record(z.string().regex(/^[a-zA-Z0-9_.:-]{1,80}$/), z.string().max(MAX_CHARS))
  .refine((r) => Object.keys(r).length <= MAX_KEYS, { message: `at most ${MAX_KEYS} keys` });

const SYSTEM = `You translate an online women's fashion store (Turkish apparel sold in Syria) from Arabic to English.
Rules:
- Output natural, concise e-commerce English as used by fashion retailers (e.g. "tracksuit set", "wide-leg jeans", "ribbed turtleneck", "relaxed fit", "machine wash cold").
- Colors: use standard fashion color names (جملي → Camel, عنابي → Burgundy, كريمي → Cream, زيتي → Olive, موف → Mauve, سماوي → Sky Blue, بيج → Beige, فحمي → Charcoal). Keep compound colors as "X & Y".
- Sizes: keep S/M/L/XL and numbers as-is; "مقاس حر" → "One Size"; "كغ" → "kg"; "سم" → "cm".
- Keep numbers, SKU codes, brand-neutral wording, and emoji unchanged. Do not add marketing claims or information that is not in the source.
- Product titles in Title Case; sentences in sentence case.
- Return ONLY a JSON object with exactly the same keys as the input, each value the English translation.`;

let client: GoogleGenAI | null = null;
function gemini(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new TranslateError("no_key", "GEMINI_API_KEY is not configured");
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

export function translationAvailable(): boolean {
  return !!process.env.GEMINI_API_KEY;
}

/** Translates every non-empty value; empty values are returned as "". */
export async function translateTexts(texts: Record<string, string>): Promise<Record<string, string>> {
  const input = Object.fromEntries(Object.entries(texts).filter(([, v]) => v.trim()));
  const keys = Object.keys(input);
  const result: Record<string, string> = Object.fromEntries(Object.keys(texts).map((k) => [k, ""]));
  if (!keys.length) return result;

  const ai = gemini();
  let raw: string | undefined;
  try {
    const res = await ai.models.generateContent({
      model: TRANSLATE_MODEL,
      contents: JSON.stringify(input),
      config: {
        systemInstruction: SYSTEM,
        temperature: 0.2,
        responseMimeType: "application/json",
        responseJsonSchema: {
          type: "object",
          properties: Object.fromEntries(keys.map((k) => [k, { type: "string" }])),
          required: keys,
        },
      },
    });
    raw = res.text;
  } catch (e) {
    throw new TranslateError("upstream", e instanceof Error ? e.message : "Gemini request failed");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw ?? "");
  } catch {
    throw new TranslateError("bad_output", "Gemini returned non-JSON output");
  }
  const out = z.record(z.string(), z.unknown()).safeParse(parsed);
  if (!out.success) throw new TranslateError("bad_output", "Gemini returned an unexpected shape");
  for (const k of keys) {
    const v = out.data[k];
    if (typeof v === "string") result[k] = v.trim().slice(0, MAX_CHARS);
  }
  return result;
}
