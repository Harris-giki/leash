"use client";

import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          setDone(false);
        }
      }}
      className="rounded px-2 py-1 font-mono text-[11px] text-muted transition hover:bg-sunk hover:text-ink"
      aria-label="Copy code"
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

export interface CodeTab {
  label: string;
  lang: string;
  raw: string;
  html: string;
}

/** Code block with language tabs (for example pnpm / npm / yarn, or Next.js / Hono). */
export function CodeTabs({ tabs, title }: { tabs: CodeTab[]; title?: string }) {
  const [i, setI] = useState(0);
  const t = tabs[i];
  return (
    <div className="my-5 overflow-hidden rounded-lg border border-line bg-[rgb(var(--code-bg))]">
      <div className="flex items-center justify-between gap-2 border-b border-line pl-1 pr-2">
        <div className="flex items-center">
          {title && <span className="px-3 py-2 font-mono text-[11px] text-muted">{title}</span>}
          {tabs.map((tab, j) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => setI(j)}
              className={`border-b-2 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.1em] transition ${
                j === i ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted/70">{t.lang}</span>
          <CopyButton text={t.raw} />
        </div>
      </div>
      <div className="overflow-x-auto px-4 py-3.5" dangerouslySetInnerHTML={{ __html: t.html }} />
    </div>
  );
}
