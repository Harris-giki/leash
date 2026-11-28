"use client";

import { useReadContracts } from "wagmi";
import type { Address } from "viem";
import { leashVaultAbi } from "@leash/sdk";
import { config } from "@/lib/config";
import type { VaultEvent } from "@/lib/events";
import { TxNote, useTx } from "@/lib/tx";
import { Addr, Section, usd } from "./ui";

/** Payments waiting for the owner. Approving pays the merchant from the vault. */
export function Approvals({ owner, events }: { owner: Address; events: VaultEvent[] }) {
  const requested = events.filter((e) => e.name === "ApprovalRequested");
  const resolved = new Set(events.filter((e) => e.name === "ApprovalResolved").map((e) => String(e.args.requestId)));
  const open = requested.filter((e) => !resolved.has(String(e.args.requestId)));
  const { data } = useReadContracts({
    contracts: open.map((e) => ({ address: config.vault, abi: leashVaultAbi, functionName: "getRequest", args: [e.args.requestId as bigint] }) as const),
    query: { enabled: open.length > 0, refetchInterval: 6000 },
  });
  const { run, state } = useTx();
  const now = BigInt(Math.floor(Date.now() / 1000));
  const pending = open
    .map((e, i) => ({ e, r: data?.[i]?.result as { status: number; expiresAt: bigint; amount: bigint; payee: Address; agent: Address } | undefined }))
    .filter(({ r }) => r && r.status === 1 && r.expiresAt > now);

  if (pending.length === 0) return null;
  return (
    <Section title={`Waiting for you (${pending.length})`}>
      <div className="card divide-y divide-line border-warn/40">
        {pending.map(({ e, r }) => (
          <div key={String(e.args.requestId)} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1 text-sm">
              <span className="num font-semibold">{usd(r!.amount)}</span> from agent <Addr a={r!.agent} /> to <Addr a={r!.payee} />
              <span className="block text-xs text-muted">Request #{String(e.args.requestId)} · expires {new Date(Number(r!.expiresAt) * 1000).toLocaleString()}</span>
            </div>
            <button
              className="btn-ghost"
              disabled={Boolean(state.busy)}
              onClick={() => run("Rejecting", { address: config.vault, abi: leashVaultAbi, functionName: "rejectRequest", args: [e.args.requestId as bigint] }, "Rejected")}
            >
              Reject
            </button>
            <button
              className="btn-primary"
              disabled={Boolean(state.busy)}
              onClick={() => run("Approving and paying", { address: config.vault, abi: leashVaultAbi, functionName: "approveRequest", args: [e.args.requestId as bigint] }, "Approved and paid")}
            >
              Approve and pay
            </button>
          </div>
        ))}
      </div>
      <TxNote state={state} />
      <span className="sr-only">{owner}</span>
    </Section>
  );
}
