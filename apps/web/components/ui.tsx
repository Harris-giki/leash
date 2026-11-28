"use client";

import { formatUsd } from "@leash/sdk";
import { explorerAddress, explorerTx, shortAddr } from "@/lib/config";

export const usd = (v?: bigint | null) => (v == null ? "-" : `$${formatUsd(v)}`);

export function Addr({ a, label }: { a?: string; label?: string }) {
  if (!a) return <span className="text-muted">-</span>;
  return (
    <a href={explorerAddress(a)} target="_blank" rel="noreferrer" className="font-mono text-xs text-ink underline decoration-line underline-offset-4 hover:decoration-accent">
      {label ?? shortAddr(a)}
    </a>
  );
}

export function Tx({ hash }: { hash?: string | null }) {
  if (!hash) return null;
  return (
    <a href={explorerTx(hash)} target="_blank" rel="noreferrer" className="font-mono text-xs text-muted underline decoration-line underline-offset-4 hover:text-ink">
      {hash.slice(0, 10)}…
    </a>
  );
}

type Tone = "ok" | "warn" | "bad" | "muted" | "accent";
const toneClass: Record<Tone, string> = {
  ok: "bg-ok/10 text-ok border-ok/25",
  warn: "bg-warn/10 text-warn border-warn/25",
  bad: "bg-bad/10 text-bad border-bad/25",
  muted: "bg-sunk text-muted border-line",
  accent: "bg-accent/10 text-accent border-accent/25",
};

export function Pill({ tone = "muted", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${toneClass[tone]}`}>{children}</span>;
}

export function Meter({ used, total }: { used: bigint; total: bigint }) {
  const pct = total === 0n ? 0 : Number((used * 1000n) / total) / 10;
  const tone = pct >= 90 ? "bg-bad" : pct >= 70 ? "bg-warn" : "bg-ok";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-sunk" role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full ${tone}`} style={{ width: `${Math.min(100, pct)}%` }} />
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="label">{label}</span>
      <span className="num font-display text-3xl font-medium">{value}</span>
      {sub && <span className="text-xs text-muted">{sub}</span>}
    </div>
  );
}

export function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-mono text-[12px] font-medium uppercase tracking-[0.14em] text-muted"><span className="h-1.5 w-1.5 rounded-full bg-accent" />{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Page header in the instrument style: "01 / OWNER CONSOLE" over a condensed title. */
export function PageHead({ n, eyebrow, title }: { n: string; eyebrow: string; title: string }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="label flex items-center gap-2">
        <span className="text-accent">{n}</span>
        <span className="text-muted/60">/</span>
        {eyebrow}
      </p>
      <h1 className="text-[clamp(34px,5vw,60px)] font-medium uppercase leading-[0.95]">{title}</h1>
    </div>
  );
}
