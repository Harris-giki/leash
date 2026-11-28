"use client";

import { useMemo } from "react";
import { formatUsd } from "@leash/sdk";
import { config, explorerTx, shortAddr } from "@/lib/config";
import { useVaultEvents } from "@/lib/events";
import { Marquee, Ticker } from "@/components/fx";

function useStats() {
  const { data: events } = useVaultEvents();
  return useMemo(() => {
    const all = events ?? [];
    const paid = all.filter((e) => e.name === "PaymentExecuted");
    return {
      loaded: events !== undefined,
      payments: paid.length,
      volume: Number(formatUsd(paid.reduce((s, e) => s + (e.args.amount as bigint), 0n))),
      agents: all.filter((e) => e.name === "AgentRegistered").length,
      approvals: all.filter((e) => e.name === "ApprovalRequested").length,
      recent: [...paid].reverse().slice(0, 14),
    };
  }, [events]);
}

/** Live strip of real payments, each linking to Snowtrace. */
export function PaymentStrip() {
  const s = useStats();
  return (
    <section aria-label="Latest payments" className="border-b border-line bg-panel/40 py-6">
      <div className="mx-auto mb-4 flex max-w-7xl items-center justify-between px-4 sm:px-6">
        <span className="label">Latest payments, live from the vault</span>
        <a href={`${config.explorer}/address/${config.vault}`} target="_blank" rel="noreferrer" className="label hover:text-ink">
          View all on Snowtrace ↗
        </a>
      </div>
      {s.recent.length > 0 ? (
        <Marquee duration={Math.max(26, s.recent.length * 4)}>
          {s.recent.map((e) => (
            <a
              key={`${e.txHash}-${e.logIndex}`}
              href={explorerTx(e.txHash)}
              target="_blank"
              rel="noreferrer"
              className="flex min-w-[230px] items-center justify-between gap-4 rounded-md border border-line bg-panel/70 px-4 py-3 backdrop-blur-sm transition hover:border-accent/60"
            >
              <span className="flex flex-col gap-0.5">
                <span className="flex items-center gap-1.5 font-mono text-[11px] text-ok">
                  <span className="h-1.5 w-1.5 rounded-full bg-ok" /> paid
                </span>
                <span className="font-mono text-[11px] text-muted">to {shortAddr(e.args.payee as string)}</span>
              </span>
              <span className="num font-display text-2xl font-medium">${formatUsd(e.args.amount as bigint)}</span>
            </a>
          ))}
        </Marquee>
      ) : (
        <p className="mx-auto max-w-7xl px-4 text-sm text-muted sm:px-6">{s.loaded ? "No payments yet." : "Reading the chain…"}</p>
      )}
    </section>
  );
}

const FACTS = [
  {
    title: "Two-second finality",
    points: ["Each payment is final in about two seconds", "Fees are a fraction of a cent, so $0.01 payments make sense"],
  },
  {
    title: "No admin key",
    points: ["Nobody can move funds or change rules, not even us", "The contract cannot be upgraded or paused by a third party"],
  },
  {
    title: "Open standards",
    points: ["x402 for paying per HTTP request", "ERC-8004 identity: the demo agent is agent #371"],
  },
];

export function Live() {
  const s = useStats();
  const stats = [
    { k: "Payments", v: <Ticker value={s.payments} />, d: "Successful agent payments settled by the vault" },
    { k: "Volume", v: <Ticker value={s.volume} prefix="$" decimals={2} />, d: "Test USDC paid to sellers so far" },
    { k: "Agents", v: <Ticker value={s.agents} />, d: "Agent keys registered with a policy" },
    { k: "Approvals", v: <Ticker value={s.approvals} />, d: "Payments that waited for a human" },
  ];
  return (
    <section id="live" className="border-b border-line">
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <div className="flex max-w-3xl flex-col gap-5">
          <span className="label"><span className="text-accent">03</span> <span className="text-muted/60">/</span> Proof it works</span>
          <h2 className="text-[clamp(34px,4.6vw,56px)] leading-[1.06]">
            Running on Avalanche <span className="text-glow">right now</span>.
          </h2>
          <p className="text-lg text-muted">These numbers are read live from the LeashVault contract on Avalanche&apos;s Fuji test network. Nothing here is mocked.</p>
        </div>

        <div className="glass ticks mt-12 grid sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((x, i) => (
            <div key={x.k} className={`flex flex-col gap-3 p-6 ${i > 0 ? "border-t border-line sm:border-t-0 sm:border-l" : ""} ${i === 2 ? "sm:border-l-0 sm:border-t lg:border-t-0 lg:border-l" : ""} ${i === 3 ? "sm:border-t lg:border-t-0" : ""}`}>
              <span className="label">{x.k}</span>
              <span className="font-display text-6xl font-medium">{x.v}</span>
              <span className="text-sm text-muted">{x.d}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {FACTS.map((f) => (
            <div key={f.title} className="glass flex flex-col gap-4 p-6">
              <span className="font-display text-2xl font-medium uppercase">{f.title}</span>
              <ul className="flex flex-col gap-2.5">
                {f.points.map((p) => (
                  <li key={p} className="flex items-start gap-2.5 text-sm text-muted">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
