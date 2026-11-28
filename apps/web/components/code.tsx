import { highlight, type Lang } from "@/lib/highlight";
import { CodeTabs, CopyButton } from "./code-client";

const LANG_LABEL: Record<Lang, string> = {
  ts: "TypeScript",
  tsx: "TSX",
  bash: "Shell",
  json: "JSON",
  solidity: "Solidity",
  http: "HTTP",
};

/** A highlighted code block with a file name, language label and copy button. */
export async function Code({ code, lang, title }: { code: string; lang: Lang; title?: string }) {
  const html = await highlight(code, lang);
  return (
    <div className="my-5 overflow-hidden rounded-md border border-line bg-[rgb(var(--code-bg))]">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-1.5">
        <span className="font-mono text-[11px] text-muted">{title ?? LANG_LABEL[lang]}</span>
        <div className="flex items-center gap-2">
          {title && <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted/70">{LANG_LABEL[lang]}</span>}
          <CopyButton text={code.trim()} />
        </div>
      </div>
      <div className="overflow-x-auto px-4 py-3.5" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

/** Several variants of the same snippet behind tabs. */
export async function Tabs({ tabs, title }: { tabs: { label: string; lang: Lang; code: string }[]; title?: string }) {
  const rendered = await Promise.all(
    tabs.map(async (t) => ({ label: t.label, lang: LANG_LABEL[t.lang], raw: t.code.trim(), html: await highlight(t.code, t.lang) })),
  );
  return <CodeTabs tabs={rendered} title={title} />;
}
