"use client";

import Link from "next/link";
import { useMemo } from "react";
import { formatUsd } from "@leash/sdk";
import { config, isDeployed } from "@/lib/config";
import { useVaultEvents } from "@/lib/events";
import { DEMO_POLICY } from "@/lib/demo";
import { Addr, Tx } from "@/components/ui";

export default function Home() {
  const { data: events } = useVaultEvents();
  const stats = useMemo(() => {
    const paid = (events ?? []).filter((e) => e.name === "PaymentExecuted");
    return {
      payments: paid.length,
      volume: paid.reduce((s, e) => s + (e.args.amount as bigint), 0n),
      agents: (events ?? []).filter((e) => e.name === "AgentRegistered").length,
      approvals: (events ?? []).filter((e) => e.name === "ApprovalRequested").length,
      recent: [...paid].reverse().slice(0, 5),
    };
  }, [events]);

  return (
    <div className="flex flex-col gap-24 py-12 sm:py-16">
      <section className="grid items-center gap-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <div className="flex flex-col gap-6">
          <p className="label">x402 payments · Avalanche · ERC-8004</p>
          <h1 className="text-4xl font-semibold leading-[1.05] sm:text-6xl">Give your AI agent a budget, not your card.</h1>
          <p className="max-w-xl text-lg text-muted">
            Leash lets AI agents pay for APIs and services on their own, per request, in stablecoins. You set the rules on-chain: how much per payment, how much per day, which merchants, and what needs your approval. The agent never holds your money.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/playground" className="btn-primary px-5 py-2.5 text-base">Try the demo agent</Link>
            <Link href="/dashboard" className="btn-ghost px-5 py-2.5 text-base">Open the dashboard</Link>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line bg-sunk px-4 py-2.5">
            <span className="label">Policy · demo agent</span>
            <span className="font-mono text-xs text-muted">LeashVault on Fuji</span>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 text-sm">
            <dt className="text-muted">Per payment</dt>
            <dd className="num text-right font-medium">${DEMO_POLICY.perPaymentLimit}.00</dd>
            <dt className="text-muted">Per day</dt>
            <dd className="num text-right font-medium">${DEMO_POLICY.dailyLimit}.00</dd>
            <dt className="text-muted">Owner approves from</dt>
            <dd className="num text-right font-medium">${DEMO_POLICY.approvalThreshold}.00</dd>
            <dt className="text-muted">May pay</dt>
            <dd className="text-right font-medium">1 allowed merchant</dd>
            <dt className="text-muted">Key</dt>
            <dd className="text-right font-medium text-accent">Public. Try to drain it.</dd>
          </dl>
          <div className="border-t border-line px-4 py-3">
            <p className="label mb-2">Latest payments on-chain</p>
            {stats.recent.length === 0 ? (
              <p className="text-sm text-muted">{isDeployed ? "No payments yet. Run the demo agent." : "Waiting for deployment."}</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {stats.recent.map((e) => (
                  <li key={`${e.txHash}-${e.logIndex}`} className="flex items-center justify-between gap-2 text-sm">
                    <span className="num">${formatUsd(e.args.amount as bigint)}</span>
                    <Addr a={e.args.payee as string} />
                    <Tx hash={e.txHash} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section className="card grid grid-cols-2 gap-6 p-6 md:grid-cols-4">
        {[
          ["Payments settled", stats.payments.toString()],
          ["Volume", `$${formatUsd(stats.volume)}`],
          ["Agents on Leash", stats.agents.toString()],
          ["Sent for approval", stats.approvals.toString()],
        ].map(([k, v]) => (
          <div key={k} className="flex flex-col gap-1">
            <span className="label">{k}</span>
            <span className="num font-display text-3xl font-semibold">{v}</span>
          </div>
        ))}
        <p className="col-span-2 text-xs text-muted md:col-span-4">Live from the LeashVault contract on Avalanche Fuji.</p>
      </section>

      <section className="grid gap-10 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2 className="text-3xl font-semibold">Agents can now buy things. Nobody gave them a safe wallet.</h2>
          <p className="text-muted">
            An agent that books, researches or calls paid APIs needs to pay as it goes. Today that means one of two bad options: hand it a card or a funded wallet and hope nothing goes wrong, or approve every cent by hand and lose the point of having an agent.
          </p>
          <p className="text-muted">
            A prompt is not a spending limit. A bug, a prompt injection or a leaked key can empty a wallet in minutes. Limits have to live somewhere the agent cannot talk its way past.
          </p>
        </div>
        <ol className="flex flex-col gap-4">
          {[
            ["Fund one vault", "Deposit stablecoins into LeashVault. They stay yours; withdraw any time. The contract has no admin key."],
            ["Give each agent rules", "Per-payment cap, daily budget, allowed merchants, and an amount above which you approve. All enforced by the contract."],
            ["Agents pay per request", "Over x402, an API answers 402 Payment Required. The agent signs an intent; the vault checks the rules and pays in about two seconds on Avalanche."],
            ["You stay in control", "Approve big payments from the dashboard, pause one agent or all of them instantly, and see every payment on-chain."],
          ].map(([t, d], i) => (
            <li key={t} className="card flex gap-4 p-4">
              <span className="num font-display text-2xl font-semibold text-accent">{i + 1}</span>
              <div>
                <p className="font-semibold">{t}</p>
                <p className="text-sm text-muted">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-6 md:grid-cols-3">
        {[
          ["Standards, not lock-in", "Payments speak x402, the HTTP-native payment protocol. Agents get a verifiable ERC-8004 identity whose card shows their live policy."],
          ["Built for Avalanche", "Sub-second finality and fees under a cent make per-request payments practical. Deployed on the C-Chain; one contract per network."],
          ["Safe by construction", "Agents only sign intents; they never custody funds. Every rule is checked on-chain before money moves, with a replay-proof nonce per payment."],
        ].map(([t, d]) => (
          <div key={t} className="card p-5">
            <p className="font-semibold">{t}</p>
            <p className="mt-2 text-sm text-muted">{d}</p>
          </div>
        ))}
      </section>

      <section className="grid items-start gap-8 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h2 className="text-3xl font-semibold">Two lines for agents. One for sellers.</h2>
          <p className="text-muted">
            The Leash SDK wraps fetch for agents and wraps route handlers for sellers. A hosted facilitator settles payments and pays the gas.
          </p>
          <Link href="/docs" className="btn-ghost self-start">Read the developer guide</Link>
        </div>
        <pre className="card overflow-x-auto p-4 font-mono text-xs leading-relaxed">{`// Agent
const pay = createLeashFetch({ account: privateKeyToAccount(KEY) });
const res = await pay("https://api.example.com/v1/data");

// Seller (Next.js route)
export const GET = withPayment(paywall, { price: "$0.01",
  description: "Live data" }, () => Response.json(data));`}</pre>
      </section>

      <section className="flex flex-col items-start gap-4 rounded-2xl bg-ink p-8 text-bg sm:p-10">
        <h2 className="text-3xl font-semibold">See it stop a payment.</h2>
        <p className="max-w-xl opacity-80">Run the public demo agent. It pays for live data, waits for approval on the expensive report, and gets refused when it tries to overspend or pay a vendor it is not allowed to.</p>
        <Link href="/playground" className="btn-primary px-5 py-2.5 text-base">Open the playground</Link>
        <p className="text-xs opacity-60">Vault: {config.vault}</p>
      </section>
    </div>
  );
}
