"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import clsx from "clsx";
import { Terminal, type TermLine } from "@/components/fx";

const LANES = ["Agent", "Seller API", "Facilitator", "LeashVault"];

/** from lane → to lane, label, explanation */
const STEPS = [
  { from: 0, to: 1, label: "GET /data", title: "The agent asks", body: "A normal HTTP request to a paid API. No wallet popup, no card number." },
  { from: 1, to: 0, label: "402 · $0.01", title: "The API names a price", body: "HTTP 402 Payment Required, with the price, the seller and the vault." },
  { from: 0, to: 1, label: "signed intent", title: "The agent signs", body: "It signs a one-time message for that exact URL and amount. It holds no money." },
  { from: 1, to: 2, label: "settle", title: "The seller forwards it", body: "The facilitator dry-runs the payment for free, then submits it and pays the gas." },
  { from: 2, to: 3, label: "pay()", title: "The vault checks the rules", body: "Cap, daily budget, allowed sellers, approval threshold, balance. Then it pays." },
  { from: 1, to: 0, label: "200 + receipt", title: "The data comes back", body: "The response carries the transaction hash. Anyone can verify it on Snowtrace." },
];

function Sequence({ step }: { step: number }) {
  const W = 760;
  const laneX = (i: number) => 70 + i * ((W - 140) / 3);
  const rowY = (i: number) => 78 + i * 46;
  return (
    <svg viewBox={`0 0 ${W} 370`} className="h-auto w-full min-w-[620px]" role="img" aria-label="Sequence of a Leash payment between agent, seller API, facilitator and vault">
      <defs>
        <marker id="sq-a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" className="fill-accent" />
        </marker>
        <marker id="sq-m" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" className="fill-muted/60" />
        </marker>
      </defs>
      {LANES.map((l, i) => (
        <g key={l}>
          <rect x={laneX(i) - 58} y={10} width={116} height={34} rx={8} className={clsx(i === 3 ? "fill-panel stroke-accent" : "fill-panel stroke-line")} />
          <text x={laneX(i)} y={32} textAnchor="middle" fontSize="13" className="fill-ink">{l}</text>
          <line x1={laneX(i)} y1={44} x2={laneX(i)} y2={360} className="stroke-line" strokeDasharray="3 5" />
        </g>
      ))}
      {STEPS.map((s, i) => {
        const x1 = laneX(s.from);
        const x2 = laneX(s.to);
        const y = rowY(i);
        const on = i === step;
        const done = i < step;
        const dir = x2 > x1 ? 1 : -1;
        return (
          <g key={i} opacity={on || done ? 1 : 0.35}>
            <line
              x1={x1 + dir * 6}
              y1={y}
              x2={x2 - dir * 8}
              y2={y}
              className={on ? "stroke-accent" : "stroke-muted/60"}
              strokeWidth={on ? 1.8 : 1.2}
              markerEnd={on ? "url(#sq-a)" : "url(#sq-m)"}
            />
            <circle cx={Math.min(x1, x2) - 22} cy={y} r={9} className={on ? "fill-accent" : "fill-sunk"} />
            <text x={Math.min(x1, x2) - 22} y={y + 3.5} textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono)" className={on ? "fill-white" : "fill-muted"}>
              {i + 1}
            </text>
            <text x={(x1 + x2) / 2} y={y - 8} textAnchor="middle" fontSize="11.5" fontFamily="var(--font-mono)" className={on ? "fill-accent" : "fill-muted"}>
              {s.label}
            </text>
            {on && (
              <motion.circle
                key={`dot-${i}`}
                r={4}
                className="fill-accent"
                cy={y}
                initial={{ cx: x1 }}
                animate={{ cx: x2 - dir * 8 }}
                transition={{ duration: 0.9, ease: "easeInOut" }}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

const TERM: TermLine[] = [
  { t: "$ fetch /api/paid/avax-price", tone: "cmd" },
  { t: "← 402 · $0.01", tone: "dim" },
  { t: "✓ paid · tx 0x9170…cab1 · 2.1s", tone: "ok" },
  { t: "← 200 { usd: 6.65 }", tone: "cmd" },
  { t: "", tone: "dim" },
  { t: "$ fetch /api/paid/market-report   $1.50", tone: "cmd" },
  { t: "⏸ waiting for owner approval", tone: "wait" },
  { t: "", tone: "dim" },
  { t: "$ fetch /api/paid/bulk-dataset    $8.00", tone: "cmd" },
  { t: "✕ refused · over per-payment cap", tone: "bad" },
];

const OUTCOMES = [
  { tone: "text-ok", dot: "bg-ok", title: "Paid instantly", body: "Inside every rule. Settled on-chain in about two seconds, and the data is returned." },
  { tone: "text-warn", dot: "bg-warn", title: "Waits for you", body: "At or above your approval amount. You approve in the dashboard, then the agent gets the data." },
  { tone: "text-bad", dot: "bg-bad", title: "Refused", body: "Breaks a rule, like the cap or the seller list. No money moves and the agent is told why." },
];

export function Flow() {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(true);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-25% 0px" });
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!auto || !inView || reduce) return;
    const id = setTimeout(() => setStep((s) => (s + 1) % STEPS.length), 2400);
    return () => clearTimeout(id);
  }, [step, auto, inView, reduce]);

  return (
    <section id="flow" className="border-b border-line">
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <div className="flex max-w-3xl flex-col gap-5">
          <span className="label"><span className="text-accent">02</span> <span className="text-muted/60">/</span> How a payment works</span>
          <h2 className="text-[clamp(34px,4.6vw,56px)] leading-[1.06]">
            One request. <span className="text-glow">Two seconds.</span>
          </h2>
          <p className="text-lg text-muted">Leash uses x402, which gives the web&apos;s forgotten HTTP 402 status a job: asking for payment. Here is every hop of a single paid call.</p>
        </div>

        <div ref={ref} className="glass ticks mt-12">
          <div className="overflow-x-auto p-4 sm:p-6">
            <Sequence step={step} />
          </div>
          <div className="grid border-t border-line sm:grid-cols-3 lg:grid-cols-6">
            {STEPS.map((s, i) => (
              <button
                key={s.title}
                onClick={() => {
                  setStep(i);
                  setAuto(false);
                }}
                className={clsx(
                  "flex flex-col gap-2 border-line p-4 text-left transition sm:border-r [&:nth-child(3n)]:sm:border-r-0 lg:[&:nth-child(3n)]:border-r lg:last:border-r-0",
                  i === step ? "bg-bg" : "hover:bg-bg/60",
                  "border-b lg:border-b-0",
                )}
              >
                <span className={clsx("font-mono text-[11px]", i === step ? "text-accent" : "text-muted")}>{String(i + 1).padStart(2, "0")}</span>
                <span className="text-sm">{s.title}</span>
                <span className="text-xs leading-relaxed text-muted">{s.body}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-16 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center">
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <span className="label"><span className="text-accent">02.1</span> <span className="text-muted/60">/</span> Three possible outcomes</span>
              <h3 className="text-[clamp(24px,2.6vw,32px)]">Every payment ends one of three ways.</h3>
            </div>
            <ul className="flex flex-col gap-5">
              {OUTCOMES.map((o) => (
                <li key={o.title} className="flex items-start gap-3">
                  <span className={clsx("mt-2 h-2 w-2 shrink-0 rounded-full", o.dot)} />
                  <span className="flex flex-col gap-1">
                    <span className={clsx("text-[15px]", o.tone)}>{o.title}</span>
                    <span className="text-sm text-muted">{o.body}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <Terminal lines={TERM} title="demo agent · real run on fuji" />
        </div>
      </div>
    </section>
  );
}
