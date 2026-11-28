"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import clsx from "clsx";

/* ---------------------------------------------------------------- icons */

const I = {
  user: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" />,
  bot: (
    <>
      <rect x="4" y="8" width="16" height="11" rx="3" />
      <path d="M12 4v4M9 13h.01M15 13h.01" />
    </>
  ),
  store: (
    <>
      <path d="M4 9h16l-1-5H5L4 9Zm0 0v10h16V9" />
      <path d="M9 19v-5h6v5" />
    </>
  ),
  vault: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 8.5V7M12 17v-1.5M15.5 12H17M7 12h1.5" />
    </>
  ),
  cap: <path d="M4 20V10M10 20V4M16 20v-6M3 7h18" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </>
  ),
  list: <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18h3" />,
  check: <path d="m5 12 4 4 10-10" />,
  power: <path d="M12 3v8M7 6.3a7 7 0 1 0 10 0" />,
};

function Icon({ d, className }: { d: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={clsx("h-4 w-4", className)} aria-hidden="true">
      {d}
    </svg>
  );
}

/* ----------------------------------------------------- who is involved */

const ACTORS = [
  { icon: I.user, name: "You, the owner", body: "Fund one vault, set each agent's rules, and approve anything big." },
  { icon: I.bot, name: "Your agent", body: "Has its own key. It can ask to pay, but can't withdraw or change rules." },
  { icon: I.store, name: "The seller", body: "Any API that charges per request with x402, such as a data feed." },
  { icon: I.vault, name: "LeashVault", body: "A contract on Avalanche that checks every payment, then pays the seller." },
];

/** Animated map of the four parties. Dashed lines carry rules, requests and money. */
function VaultMap() {
  const node = "fill-panel stroke-line";
  return (
    <svg viewBox="0 0 520 330" className="h-auto w-full" role="img" aria-label="The owner funds the vault and sets rules. The agent requests data from the seller. The vault pays the seller.">
      <defs>
        <radialGradient id="vglow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgb(var(--accent))" stopOpacity="0.28" />
          <stop offset="100%" stopColor="rgb(var(--accent))" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="260" cy="165" r="120" fill="url(#vglow)" />

      {/* connections */}
      <path id="p-owner" d="M120 62 C 200 62, 220 110, 240 135" className="flow-line stroke-accent" fill="none" strokeWidth="1.5" />
      <path id="p-agent" d="M120 268 L 400 268" className="flow-line stroke-muted/60" fill="none" strokeWidth="1.5" />
      <path id="p-pay" d="M300 190 C 330 220, 360 240, 400 256" className="flow-line stroke-accent" fill="none" strokeWidth="1.5" />

      {/* moving packets */}
      <circle r="3.5" className="fill-accent">
        <animateMotion dur="2.6s" repeatCount="indefinite" path="M120 62 C 200 62, 220 110, 240 135" />
      </circle>
      <circle r="3.5" className="fill-ink">
        <animateMotion dur="3.2s" repeatCount="indefinite" path="M120 268 L 400 268" />
      </circle>
      <circle r="3.5" className="fill-accent">
        <animateMotion dur="2.2s" repeatCount="indefinite" path="M300 190 C 330 220, 360 240, 400 256" />
      </circle>

      {/* labels on lines */}
      <text x="150" y="98" className="fill-muted" fontSize="11" fontFamily="var(--font-mono)">deposit + rules</text>
      <text x="200" y="258" className="fill-muted" fontSize="11" fontFamily="var(--font-mono)">request · 402 · data</text>
      <text x="350" y="210" className="fill-accent" fontSize="11" fontFamily="var(--font-mono)">pays</text>

      {/* nodes */}
      <g>
        <rect x="10" y="36" width="110" height="52" rx="10" className={node} />
        <text x="65" y="67" textAnchor="middle" className="fill-ink" fontSize="13">Owner</text>
      </g>
      <g>
        <rect x="10" y="242" width="110" height="52" rx="10" className={node} />
        <text x="65" y="273" textAnchor="middle" className="fill-ink" fontSize="13">Agent</text>
      </g>
      <g>
        <rect x="400" y="242" width="110" height="52" rx="10" className={node} />
        <text x="455" y="273" textAnchor="middle" className="fill-ink" fontSize="13">Seller API</text>
      </g>
      <g>
        <rect x="200" y="120" width="120" height="90" rx="14" className="fill-panel stroke-accent" strokeWidth="1.5" />
        <text x="260" y="160" textAnchor="middle" className="fill-ink" fontSize="14">LeashVault</text>
        <text x="260" y="180" textAnchor="middle" className="fill-muted" fontSize="10.5" fontFamily="var(--font-mono)">checks 5 rules</text>
      </g>
    </svg>
  );
}

/* ------------------------------------------------------- rule explorer */

function CapVisual() {
  // 15px per dollar; the cap line sits at $5. Amount labels take 24px under each bar.
  const PX = 15;
  const LABEL = 24;
  const bars = [
    { amt: 0.01, ok: true },
    { amt: 1.5, ok: true },
    { amt: 4, ok: true },
    { amt: 8, ok: false },
  ];
  return (
    <div className="relative flex h-52 items-end gap-6 px-2 pt-6">
      <div className="absolute inset-x-0 border-t border-dashed border-accent" style={{ bottom: LABEL + 5 * PX }}>
        <span className="absolute -top-5 left-0 font-mono text-[11px] text-accent">cap $5.00</span>
      </div>
      {bars.map((b) => (
        <div key={b.amt} className="flex h-full flex-1 flex-col items-center justify-end">
          <span className={clsx("mb-1.5 font-mono text-[11px]", b.ok ? "text-ok" : "text-bad")}>{b.ok ? "paid" : "refused"}</span>
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: Math.max(2, b.amt * PX) }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className={clsx("w-full max-w-12 rounded-t-sm", b.ok ? "bg-accent/40" : "bg-bad")}
          />
          <span className="num flex h-6 items-end font-mono text-xs text-muted">${b.amt.toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
}

function BudgetVisual() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-muted">Spent today</span>
        <span className="num font-mono text-sm">$18.40 / $25.00</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-sunk">
        <motion.div initial={{ width: 0 }} animate={{ width: "73.6%" }} transition={{ duration: 0.8 }} className="h-full bg-accent" />
      </div>
      <ul className="flex flex-col gap-2 font-mono text-xs">
        <li className="flex justify-between text-muted"><span>09:12 market data</span><span>$12.00</span></li>
        <li className="flex justify-between text-muted"><span>11:40 summaries</span><span>$6.40</span></li>
        <li className="flex justify-between text-bad"><span>14:05 bulk export</span><span>$8.00 · over budget</span></li>
      </ul>
      <span className="font-mono text-[11px] text-muted">Window resets 24 hours after it opened.</span>
    </div>
  );
}

function MerchantsVisual() {
  const rows = [
    { name: "api.marketdata.io", ok: true },
    { name: "llm.summaries.dev", ok: true },
    { name: "unknown-vendor.xyz", ok: false },
  ];
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r) => (
        <li key={r.name} className="flex items-center justify-between rounded-md border border-line bg-bg px-3 py-2.5">
          <span className="font-mono text-[13px]">{r.name}</span>
          <span className={clsx("font-mono text-[11px]", r.ok ? "text-ok" : "text-bad")}>{r.ok ? "on your list" : "blocked"}</span>
        </li>
      ))}
    </ul>
  );
}

function ApprovalVisual() {
  return (
    <div className="rounded-lg border border-warn/40 bg-bg p-4">
      <div className="flex items-center justify-between">
        <span className="label text-warn">Needs approval</span>
        <span className="font-mono text-[11px] text-muted">request #4</span>
      </div>
      <p className="mt-3 text-2xl">$1.50</p>
      <p className="text-sm text-muted">Premium market report · from your research agent</p>
      <div className="mt-4 flex gap-2">
        <span className="btn-ghost pointer-events-none px-3 py-1.5 text-xs">Reject</span>
        <span className="btn-primary pointer-events-none px-3 py-1.5 text-xs">Approve and pay</span>
      </div>
    </div>
  );
}

function KillVisual() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const id = setInterval(() => setOn((v) => !v), 2200);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between rounded-md border border-line bg-bg px-3 py-3">
        <span className="text-sm">Pause all agents</span>
        <span className={clsx("relative h-5 w-9 rounded-full transition", on ? "bg-bad" : "bg-sunk")}>
          <span className={clsx("absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all", on ? "left-[18px]" : "left-0.5")} />
        </span>
      </div>
      {["Research agent", "Booking agent", "Support agent"].map((a) => (
        <div key={a} className="flex items-center justify-between px-1 text-sm">
          <span className="text-muted">{a}</span>
          <span className={clsx("font-mono text-[11px]", on ? "text-bad" : "text-ok")}>{on ? "paused" : "active"}</span>
        </div>
      ))}
    </div>
  );
}

const RULES = [
  {
    icon: I.cap,
    name: "Per-payment cap",
    short: "No single payment above a set amount",
    what: "Every payment is compared with a maximum you choose. Anything larger is refused before money moves.",
    bullets: ["Set per agent, for example $5", "Stops one huge mistaken purchase", "Checked by the contract, not the agent"],
    visual: <CapVisual />,
  },
  {
    icon: I.clock,
    name: "Daily budget",
    short: "A 24-hour spending ceiling",
    what: "The vault keeps a running total for the current 24-hour window. Once it is spent, payments stop until the window resets.",
    bullets: ["Caps the damage from any bug or leak", "Resets by itself, no action needed", "You can raise it any time"],
    visual: <BudgetVisual />,
  },
  {
    icon: I.list,
    name: "Allowed merchants",
    short: "Only sellers you approve get paid",
    what: "Optionally keep a list of seller addresses. A payment to anyone else is refused, even if it is small.",
    bullets: ["Blocks scams and prompt injection", "Add or remove sellers in the dashboard", "Turn the list off for open-ended agents"],
    visual: <MerchantsVisual />,
  },
  {
    icon: I.check,
    name: "Your approval",
    short: "Big payments wait for your sign-off",
    what: "At or above an amount you choose, the vault opens a request instead of paying. You approve or reject it, then the agent continues.",
    bullets: ["Small calls stay automatic", "Requests expire after 24 hours", "The agent collects its data once approved"],
    visual: <ApprovalVisual />,
  },
  {
    icon: I.power,
    name: "Kill switch",
    short: "Stop one agent or all of them",
    what: "Pause a single agent, or every agent you own, in one transaction. Nothing can be spent until you turn them back on.",
    bullets: ["Takes effect in about two seconds", "Funds stay safely in the vault", "Remove an agent to revoke its key for good"],
    visual: <KillVisual />,
  },
];

function RuleExplorer() {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-20% 0px" });
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!auto || !inView || reduce) return;
    const id = setTimeout(() => setActive((a) => (a + 1) % RULES.length), 5500);
    return () => clearTimeout(id);
  }, [active, auto, inView, reduce]);

  const r = RULES[active];
  return (
    <div ref={ref} className="glass ticks grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="flex flex-col border-b border-line lg:border-b-0 lg:border-r" role="tablist" aria-label="Rules">
        {RULES.map((rule, i) => (
          <button
            key={rule.name}
            role="tab"
            aria-selected={i === active}
            onClick={() => {
              setActive(i);
              setAuto(false);
            }}
            className={clsx(
              "relative flex items-start gap-3 border-b border-line px-5 py-4 text-left transition last:border-b-0",
              i === active ? "bg-bg" : "hover:bg-bg/60",
            )}
          >
            {i === active && (
              <motion.span layoutId="rule-bar" className="absolute inset-y-0 left-0 w-0.5 bg-accent" transition={{ type: "spring", stiffness: 400, damping: 34 }} />
            )}
            <span className={clsx("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border", i === active ? "border-accent/50 text-accent" : "border-line text-muted")}>
              <Icon d={rule.icon} />
            </span>
            <span className="flex flex-col gap-0.5">
              <span className={clsx("text-[15px]", i === active ? "text-ink" : "text-ink/80")}>{rule.name}</span>
              <span className="text-sm text-muted">{rule.short}</span>
            </span>
            {i === active && auto && inView && !reduce && (
              <motion.span key={`p-${active}`} className="absolute bottom-0 left-0 h-px bg-accent/60" initial={{ width: 0 }} animate={{ width: "100%" }} transition={{ duration: 5.5, ease: "linear" }} />
            )}
          </button>
        ))}
      </div>

      <div className="relative min-h-[420px] p-6 sm:p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={r.name}
            initial={{ opacity: 0.4, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0.4, y: -8 }}
            transition={{ duration: 0.25 }}
            className="grid gap-8 md:grid-cols-2"
          >
            <div className="flex flex-col gap-4">
              <span className="label">Rule {String(active + 1).padStart(2, "0")} of 05</span>
              <h3 className="text-2xl">{r.name}</h3>
              <p className="text-muted">{r.what}</p>
              <ul className="mt-1 flex flex-col gap-2.5">
                {r.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                    {b}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-md border border-line bg-bg/60 p-5">{r.visual}</div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- section */

export function Idea() {
  return (
    <section id="idea" className="border-b border-line">
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <div className="flex max-w-3xl flex-col gap-5">
          <span className="label"><span className="text-accent">01</span> <span className="text-muted/60">/</span> The basic idea</span>
          <h2 className="text-[clamp(34px,4.6vw,56px)] leading-[1.06]">
            A prompt is not a <span className="text-glow">spending limit</span>.
          </h2>
          <p className="text-lg text-muted">
            An agent that buys things needs money. Leash keeps that money in a vault and lets the agent spend it only inside rules you set. The rules live in a smart contract, so they hold even if the agent is buggy, tricked or its key is stolen.
          </p>
        </div>

        <div className="mt-14 grid items-center gap-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
          <div className="glass ticks p-4 sm:p-6">
            <VaultMap />
          </div>
          <ul className="flex flex-col divide-y divide-line">
            {ACTORS.map((a) => (
              <li key={a.name} className="flex items-start gap-4 py-5 first:pt-0 last:pb-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-line bg-panel/70 text-accent">
                  <Icon d={a.icon} className="h-[18px] w-[18px]" />
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-[15px]">{a.name}</span>
                  <span className="text-sm text-muted">{a.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-20 flex flex-col gap-3">
          <span className="label"><span className="text-accent">01.1</span> <span className="text-muted/60">/</span> Five rules you control</span>
          <h3 className="text-[clamp(26px,3vw,36px)]">Set them once per agent. The vault enforces them on every payment.</h3>
        </div>
        <div className="mt-8">
          <RuleExplorer />
        </div>
      </div>
    </section>
  );
}
