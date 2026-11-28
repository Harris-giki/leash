"use client";

import { formatUsd } from "@leash/sdk";
import type { VaultEvent } from "@/lib/events";
import { Addr, Pill, Tx } from "./ui";

function describe(e: VaultEvent): { tone: "ok" | "warn" | "bad" | "muted" | "accent"; tag: string; text: React.ReactNode } {
  const a = e.args;
  const amt = (k = "amount") => `$${formatUsd(a[k] as bigint)}`;
  switch (e.name) {
    case "PaymentExecuted":
      return {
        tone: "ok",
        tag: a.requestId && (a.requestId as bigint) > 0n ? "Paid (approved)" : "Paid",
        text: (
          <>
            <Addr a={a.agent as string} /> paid {amt()} to <Addr a={a.payee as string} />
          </>
        ),
      };
    case "ApprovalRequested":
      return { tone: "warn", tag: "Needs approval", text: <>Request #{String(a.requestId)}: {amt()} to <Addr a={a.payee as string} /></> };
    case "ApprovalResolved":
      return { tone: a.approved ? "ok" : "bad", tag: a.approved ? "Approved" : "Rejected", text: <>Request #{String(a.requestId)}</> };
    case "Deposited":
      return { tone: "muted", tag: "Deposit", text: <>{amt()} added to the vault</> };
    case "Withdrawn":
      return { tone: "muted", tag: "Withdrawal", text: <>{amt()} withdrawn</> };
    case "AgentRegistered":
      return { tone: "accent", tag: "New agent", text: <>{String(a.name || "Agent")} <Addr a={a.agent as string} /></> };
    case "PolicyUpdated":
      return {
        tone: "muted",
        tag: "Rules",
        text: (
          <>
            <Addr a={a.agent as string} />: max {amt("perPaymentLimit")}/payment, {amt("dailyLimit")}/day
          </>
        ),
      };
    case "PayeeAllowed":
      return { tone: "muted", tag: a.allowed ? "Merchant allowed" : "Merchant removed", text: <Addr a={a.payee as string} /> };
    case "AgentStatusChanged":
      return { tone: a.active ? "ok" : "bad", tag: a.active ? "Resumed" : "Paused", text: <Addr a={a.agent as string} /> };
    case "AgentRemoved":
      return { tone: "bad", tag: "Removed", text: <Addr a={a.agent as string} /> };
    case "OwnerPauseChanged":
      return { tone: a.paused ? "bad" : "ok", tag: a.paused ? "All paused" : "All resumed", text: "Kill switch" };
    default:
      return { tone: "muted", tag: e.name, text: "" };
  }
}

export function Activity({ events, limit = 30 }: { events: VaultEvent[]; limit?: number }) {
  const rows = [...events].sort((x, y) => Number(y.blockNumber - x.blockNumber) || y.logIndex - x.logIndex).slice(0, limit);
  if (rows.length === 0) return <div className="card p-6 text-sm text-muted">Nothing yet. Deposits, payments and rule changes show up here, read straight from the chain.</div>;
  return (
    <div className="card divide-y divide-line">
      {rows.map((e) => {
        const d = describe(e);
        return (
          <div key={`${e.txHash}-${e.logIndex}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
            <Pill tone={d.tone}>{d.tag}</Pill>
            <span className="min-w-0 flex-1">{d.text}</span>
            <span className="num font-mono text-xs text-muted">#{e.blockNumber.toString()}</span>
            <Tx hash={e.txHash} />
          </div>
        );
      })}
    </div>
  );
}
