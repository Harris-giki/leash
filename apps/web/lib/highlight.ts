import "server-only";
import { createHighlighter, type Highlighter } from "shiki";

// Cached on globalThis so dev hot reloads reuse one highlighter.
const g = globalThis as unknown as { __leashShiki?: Promise<Highlighter> };

const LANGS = ["ts", "tsx", "bash", "json", "solidity", "http"] as const;
export type Lang = (typeof LANGS)[number];

function highlighter() {
  g.__leashShiki ??= createHighlighter({ themes: ["github-light", "github-dark-default"], langs: [...LANGS] });
  return g.__leashShiki;
}

/** Highlight code at build/render time. Light colors inline, dark colors as --shiki-dark. */
export async function highlight(code: string, lang: Lang): Promise<string> {
  const h = await highlighter();
  return h.codeToHtml(code.trim(), {
    lang,
    themes: { light: "github-light", dark: "github-dark-default" },
    defaultColor: "light",
  });
}
