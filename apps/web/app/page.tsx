"use client";

import Link from "next/link";
import { useMemo } from "react";
import { formatUsd } from "@leash/sdk";
import { config, explorerTx, isDeployed, shortAddr } from "@/lib/config";
import { useVaultEvents } from "@/lib/events";
import { DEMO_AGENT_ADDRESS, DEMO_POLICY } from "@/lib/demo";
import {
  Eyebrow,
  Highlight,
  Marquee,
  Rise,
  SectionDots,
  SplitFlap,
  Spotlight,
  SpotlightCard,
  Terminal,
  Ticker,
  TracingBeam,
  type TermLine,
} from "@/components/fx";

const SECTIONS = [
  { id: "top", label: "Leash" },
  { id: "rules", label: "Rules" },
  { id: "flow", label: "Flow" },
  { id: "proof", label: "Live" },
  { id: "build", label: "Build" },
];

const RULES = [
  { n: "01", title: "Per-payment cap", body: "Nothing above the amount you set." },
  { n: "02", title: "Daily budget", body: "A 24-hour ceiling that resets itself." },
  { n: "03", title: "Allowed merchants", body: "Only vendors on your list get paid." },
  { n: "04", title: "Your approval", body: "Big payments wait for your sign-off." },
  { n: "05", title: "Kill switch", body: "Pause one agent or all of them." },
];

const STEPS = [
  { t: "Request", d: "The agent calls a paid API." },
  { t: "402 Payment Required", d: "The API names a price." },
  { t: "Signed intent", d: "The agent signs. It holds no funds." },
  { t: "On-chain check", d: "The vault applies your rules, then pays." },
  { t: "Response", d: "Data, plus a receipt on Snowtrace." },
];

const TERMINAL: TermLine[] = [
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
  { t: "", tone: "dim" },
  { t: "$ fetch /api/paid/unknown-vendor", tone: "cmd" },
  { t: "✕ refused · merchant not allowed", tone: "bad" },
];

export default function Home() {
  const { data: events } = useVaultEvents();
  const stats = useMemo(() => {
    const all = events ?? [];
    const paid = all.filter((e) => e.name === "PaymentExecuted");
    return {
      payments: paid.length,
      volume: Number(formatUsd(paid.reduce((s, e) => s + (e.args.amount as bigint), 0n))),
      agents: all.filter((e) => e.name === "AgentRegistered").length,
      approvals: all.filter((e) => e.name === "ApprovalRequested").length,
      recent: [...paid].reverse().slice(0, 14),
    };
  }, [events]);

  return (
    <>
      <SectionDots ids={SECTIONS} />

      {/* HERO */}
      <section id="top" className="relative -mx-4 overflow-hidden border-b border-line px-4 pb-16 pt-14 sm:-mx-8 sm:px-8 sm:pt-20">
        <div aria-hidden="true" className="bg-grid mask-fade absolute inset-0" />
        <Spotlight className="-left-40 -top-40" />
        <div className="relative flex flex-col gap-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Eyebrow n="00">Agent payments on Avalanche</Eyebrow>
            <span className="label flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-ok" />
              </span>
              Live on Fuji
            </span>
          </div>

          <h1 className="sr-only">Leash: spending rules for AI agents</h1>
          <div className="font-wordmark text-[clamp(84px,17vw,248px)] leading-none" aria-hidden="true">
            <SplitFlap text="LEASH" delay={150} />
          </div>

          <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
            <div className="flex flex-col gap-6">
              <p className="font-display text-[clamp(30px,3.8vw,52px)] font-medium uppercase leading-[1.0] tracking-tight">
                Give your AI agent a budget,{" "}
                <br className="hidden sm:block" />
                <span className="text-muted">not your card.</span>
              </p>
              <p className="max-w-md text-lg text-muted">Agents pay per request. You set the limits on-chain.</p>
              <div className="flex flex-wrap gap-3">
                <Link href="/playground" className="moving-border inline-flex items-center gap-2 rounded-md px-5 py-3 font-mono text-xs font-medium uppercase tracking-[0.14em] text-accent-ink">
                  Try the demo <span aria-hidden="true">↗</span>
                </Link>
                <Link href="/dashboard" className="btn-mono px-5 py-3">Dashboard</Link>
              </div>
            </div>

            <div className="ticks rounded-lg border border-line bg-panel/80 backdrop-blur">
              <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                <span className="label">Demo agent policy</span>
                <span className="label text-accent">public key</span>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 p-4 font-mono text-[13px]">
                <dt className="text-muted">per payment</dt>
                <dd className="num text-right">${DEMO_POLICY.perPaymentLimit}</dd>
                <dt className="text-muted">per day</dt>
                <dd className="num text-right">${DEMO_POLICY.dailyLimit}</dd>
                <dt className="text-muted">approve from</dt>
                <dd className="num text-right">${DEMO_POLICY.approvalThreshold}</dd>
                <dt className="text-muted">merchants</dt>
                <dd className="text-right">1 allowed</dd>
                <dt className="text-muted">agent</dt>
                <dd className="text-right">{shortAddr(DEMO_AGENT_ADDRESS)}</dd>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* LIVE TICKER */}
      <section aria-label="Latest payments" className="-mx-4 border-b border-line py-5 sm:-mx-8">
        <div className="mb-3 flex items-center justify-between px-4 sm:px-8">
          <span className="label">Latest payments</span>
          <span className="label">on-chain</span>
        </div>
        {stats.recent.length > 0 ? (
          <Marquee duration={Math.max(24, stats.recent.length * 4)}>
            {stats.recent.map((e) => (
              <a
                key={`${e.txHash}-${e.logIndex}`}
                href={explorerTx(e.txHash)}
                target="_blank"
                rel="noreferrer"
                className="flex min-w-[220px] items-center justify-between gap-4 rounded-md border border-line bg-panel px-4 py-3 transition hover:border-accent/60"
              >
                <span className="flex flex-col gap-0.5">
                  <span className="label">Block {e.blockNumber.toString()}</span>
                  <span className="font-mono text-xs text-muted">{shortAddr(e.args.payee as string)}</span>
                </span>
                <span className="num font-display text-2xl font-medium">${formatUsd(e.args.amount as bigint)}</span>
              </a>
            ))}
          </Marquee>
        ) : (
          <p className="px-4 text-sm text-muted sm:px-8">{isDeployed ? "Loading…" : "Not deployed yet."}</p>
        )}
      </section>

      {/* RULES */}
      <section id="rules" className="border-b border-line py-20 lg:py-28">
        <Rise className="mb-12 flex flex-col gap-5">
          <Eyebrow n="01">Rules</Eyebrow>
          <h2 className="max-w-4xl text-[clamp(40px,6vw,88px)] font-medium uppercase leading-[0.95]">
            A prompt is not a <Highlight>spending limit</Highlight>
          </h2>
        </Rise>
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:-mx-8 sm:px-8 [scrollbar-width:thin]">
          {RULES.map((r, i) => (
            <Rise key={r.n} delay={i * 0.06} className="w-[280px] shrink-0 snap-start sm:w-[300px]">
              <SpotlightCard className="h-full min-h-[220px]" innerClassName="flex flex-col gap-5 p-6">
                <span className="label">No. {r.n}</span>
                <h3 className="text-3xl font-medium leading-tight">{r.title}</h3>
                <span className="block h-px w-8 bg-accent transition-all duration-300 group-hover:w-16" />
                <p className="mt-auto text-sm text-muted">{r.body}</p>
              </SpotlightCard>
            </Rise>
          ))}
        </div>
      </section>

      {/* FLOW */}
      <section id="flow" className="grid gap-12 border-b border-line py-20 lg:grid-cols-2 lg:py-28">
        <div className="flex flex-col gap-10">
          <Rise className="flex flex-col gap-5">
            <Eyebrow n="02">Flow</Eyebrow>
            <h2 className="text-[clamp(36px,4.8vw,68px)] font-medium uppercase leading-none">
              One request.
              <br />
              Two seconds.
            </h2>
          </Rise>
          <TracingBeam>
            <ol className="flex flex-col gap-8">
              {STEPS.map((s, i) => (
                <li key={s.t} className="flex items-baseline gap-4">
                  <span className="label w-6 shrink-0 text-accent">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex flex-col gap-1">
                    <span className="text-xl font-medium">{s.t}</span>
                    <span className="text-sm text-muted">{s.d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </TracingBeam>
        </div>
        <div className="lg:sticky lg:top-28 lg:self-start">
          <Terminal lines={TERMINAL} title="demo agent · fuji" />
        </div>
      </section>

      {/* LIVE PROOF */}
      <section id="proof" className="border-b border-line py-20 lg:py-28">
        <Rise className="mb-12 flex flex-col gap-5">
          <Eyebrow n="03">Live</Eyebrow>
          <h2 className="text-[clamp(36px,4.8vw,68px)] font-medium uppercase leading-none">
            <Highlight>Running</Highlight> on Fuji
          </h2>
        </Rise>
        <div className="grid gap-3 md:grid-cols-4">
          {[
            ["Payments", <Ticker key="p" value={stats.payments} />],
            ["Volume", <Ticker key="v" value={stats.volume} prefix="$" decimals={2} />],
            ["Agents", <Ticker key="a" value={stats.agents} />],
            ["Approvals", <Ticker key="r" value={stats.approvals} />],
          ].map(([k, v]) => (
            <SpotlightCard key={k as string} innerClassName="flex flex-col gap-6 p-6">
              <span className="label">{k}</span>
              <span className="font-display text-6xl font-medium">{v}</span>
            </SpotlightCard>
          ))}
          <SpotlightCard className="md:col-span-2" innerClassName="flex flex-col justify-between gap-6 p-6">
            <span className="label">Settlement</span>
            <p className="font-display text-4xl font-medium">2s finality <span className="text-muted">on Avalanche</span></p>
          </SpotlightCard>
          <SpotlightCard innerClassName="flex flex-col justify-between gap-6 p-6">
            <span className="label">Custody</span>
            <p className="font-display text-3xl font-medium xl:text-4xl">No admin key</p>
          </SpotlightCard>
          <SpotlightCard innerClassName="flex flex-col justify-between gap-6 p-6">
            <span className="label">Standards</span>
            <p className="whitespace-nowrap font-display text-3xl font-medium xl:text-4xl">x402 + ERC-8004</p>
          </SpotlightCard>
        </div>
      </section>

      {/* BUILD */}
      <section id="build" className="grid gap-10 border-b border-line py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-28">
        <Rise className="flex flex-col gap-6">
          <Eyebrow n="04">Build</Eyebrow>
          <h2 className="text-[clamp(36px,4.8vw,68px)] font-medium uppercase leading-none">Three lines</h2>
          <Link href="/docs" className="btn-mono self-start px-5 py-3">Docs ↗</Link>
        </Rise>
        <Rise delay={0.1} className="grid gap-3">
          <div className="ticks overflow-hidden rounded-lg border border-line bg-panel">
            <div className="border-b border-line px-4 py-2.5"><span className="label">agent</span></div>
            <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6">
              {"const pay = createLeashFetch({ account });\n"}
              {"await pay("}<span className="text-accent">{'"https://api.example.com/data"'}</span>{");"}
            </pre>
          </div>
          <div className="overflow-hidden rounded-lg border border-line bg-panel">
            <div className="border-b border-line px-4 py-2.5"><span className="label">seller</span></div>
            <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6">
              {"export const GET = withPayment(paywall, { price: "}<span className="text-accent">{'"$0.01"'}</span>{" }, handler);"}
            </pre>
          </div>
        </Rise>
      </section>

      {/* CTA */}
      <section className="relative -mx-4 overflow-hidden px-4 py-24 sm:-mx-8 sm:px-8 lg:py-32">
        <div aria-hidden="true" className="bg-dots mask-fade absolute inset-0" />
        <div className="relative flex flex-col items-start gap-8">
          <h2 className="text-[clamp(48px,8.5vw,128px)] font-medium uppercase leading-[0.9]">
            Watch it <Highlight>stop</Highlight>
            <br />a payment
          </h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/playground" className="moving-border inline-flex items-center gap-2 rounded-md px-6 py-3.5 font-mono text-xs font-medium uppercase tracking-[0.14em] text-accent-ink">
              Open playground <span aria-hidden="true">↗</span>
            </Link>
            <a href={`${config.explorer}/address/${config.vault}`} target="_blank" rel="noreferrer" className="btn-mono px-6 py-3.5">
              Contract
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
