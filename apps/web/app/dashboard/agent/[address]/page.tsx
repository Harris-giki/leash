"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useAccount, useReadContract } from "wagmi";
import { isAddress, type Address } from "viem";
import { formatUsd, leashVaultAbi, parseUsd } from "@leash/sdk";
import { config } from "@/lib/config";
import { eventsForAgent, useVaultEvents } from "@/lib/events";
import { TxNote, useTx } from "@/lib/tx";
import { agentCardUrl, registerIdentity } from "@/lib/identity";
import { Activity } from "@/components/activity";
import { Addr, Meter, Pill, Section, Stat, usd } from "@/components/ui";
import { ConnectPrompt } from "@/components/wallet";

export default function AgentPage() {
  const params = useParams<{ address: string }>();
  const agent = params.address;
  const { address: owner } = useAccount();
  if (!isAddress(agent)) return <p className="py-10 text-muted">That is not an agent address.</p>;
  if (!owner) return <div className="py-10"><ConnectPrompt title="Connect the owner wallet" body="Only the agent's owner can change its rules." /></div>;
  return <AgentDetail agent={agent as Address} owner={owner} />;
}

function AgentDetail({ agent, owner }: { agent: Address; owner: Address }) {
  const router = useRouter();
  const { data: policy } = useReadContract({ address: config.vault, abi: leashVaultAbi, functionName: "getPolicy", args: [agent], query: { refetchInterval: 6000 } });
  const { data: remaining } = useReadContract({ address: config.vault, abi: leashVaultAbi, functionName: "remainingToday", args: [agent], query: { refetchInterval: 6000 } });
  const { data: events } = useVaultEvents();
  const mine = useMemo(() => eventsForAgent(events, agent), [events, agent]);
  const name = (mine.find((e) => e.name === "AgentRegistered")?.args.name as string) || "Agent";
  const payees = useMemo(() => {
    const m = new Map<string, boolean>();
    for (const e of mine.filter((x) => x.name === "PayeeAllowed")) m.set(String(e.args.payee).toLowerCase(), Boolean(e.args.allowed));
    return [...m.entries()].filter(([, ok]) => ok).map(([p]) => p as Address);
  }, [mine]);
  const { run, state } = useTx();

  if (!policy) return <div className="card mt-8 h-40 animate-pulse" />;
  if (policy.owner === "0x0000000000000000000000000000000000000000") {
    return <p className="py-10 text-muted">This agent is not registered (or was removed). <Link className="underline" href="/dashboard">Back</Link></p>;
  }
  const isOwner = policy.owner.toLowerCase() === owner.toLowerCase();
  const used = policy.dailyLimit - (remaining ?? policy.dailyLimit);
  const spent = mine.filter((e) => e.name === "PaymentExecuted").reduce((s, e) => s + (e.args.amount as bigint), 0n);

  return (
    <div className="flex flex-col gap-8 py-8">
      <Link href="/dashboard" className="text-sm text-muted hover:text-ink">← Treasury</Link>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-3xl font-semibold">{name}</h1>
            {policy.active ? <Pill tone="ok">Active</Pill> : <Pill tone="bad">Paused</Pill>}
          </div>
          <p className="mt-1 break-all font-mono text-xs text-muted">{agent}</p>
        </div>
        {isOwner && (
          <div className="flex flex-wrap gap-2">
            <button
              className={policy.active ? "btn-danger" : "btn-primary"}
              disabled={Boolean(state.busy)}
              onClick={() => run(policy.active ? "Pausing" : "Resuming", { address: config.vault, abi: leashVaultAbi, functionName: "setAgentActive", args: [agent, !policy.active] }, policy.active ? "Paused" : "Resumed")}
            >
              {policy.active ? "Pause agent" : "Resume agent"}
            </button>
            <button
              className="btn-ghost"
              disabled={Boolean(state.busy)}
              onClick={async () => {
                const ok = await run("Removing the agent", { address: config.vault, abi: leashVaultAbi, functionName: "removeAgent", args: [agent] }, "Removed");
                if (ok) router.push("/dashboard");
              }}
            >
              Remove
            </button>
          </div>
        )}
      </header>
      <TxNote state={state} />
      {!isOwner && <p className="text-sm text-warn">You are not this agent&apos;s owner. You can view it but not change it.</p>}

      <div className="card grid grid-cols-2 gap-6 p-5 md:grid-cols-4">
        <Stat label="Spent today" value={usd(used)} sub={<Meter used={used} total={policy.dailyLimit} />} />
        <Stat label="Left today" value={usd(remaining ?? 0n)} sub={`of ${usd(policy.dailyLimit)}`} />
        <Stat label="Paid all time" value={usd(spent)} />
        <Stat label="Owner" value={<Addr a={policy.owner} />} />
      </div>

      {isOwner && (
        <PolicyEditor
          agent={agent}
          initial={{
            perPayment: formatUsd(policy.perPaymentLimit),
            daily: formatUsd(policy.dailyLimit),
            threshold: policy.approvalThreshold === 0n ? "" : formatUsd(policy.approvalThreshold),
            restrict: policy.restrictPayees,
          }}
        />
      )}

      <Section title="Allowed merchants">
        <div className="card flex flex-col gap-3 p-5">
          {!policy.restrictPayees && <p className="text-sm text-warn">This agent may pay any merchant. Turn on &quot;Only pay merchants I allow&quot; above to enforce this list.</p>}
          {payees.length === 0 ? (
            <p className="text-sm text-muted">No merchants on the list.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {payees.map((p) => (
                <li key={p} className="flex items-center justify-between gap-2">
                  <span>
                    <Addr a={p} /> {p === config.merchant.toLowerCase() && <span className="text-xs text-muted">Leash demo APIs</span>}
                  </span>
                  {isOwner && (
                    <button className="text-sm text-bad hover:underline" onClick={() => run("Removing merchant", { address: config.vault, abi: leashVaultAbi, functionName: "setPayees", args: [agent, [p], false] }, "Merchant removed")}>
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {isOwner && <AddPayee agent={agent} />}
        </div>
      </Section>

      <Section title="On-chain identity (ERC-8004)">
        <div className="card flex flex-col gap-3 p-5 text-sm">
          <p className="text-muted">
            The agent card below is this agent&apos;s ERC-8004 registration file. Services can read who owns the agent and what it is allowed to spend, live from LeashVault.
          </p>
          <a className="break-all font-mono text-xs underline" href={agentCardUrl(agent, name)} target="_blank" rel="noreferrer">
            {agentCardUrl(agent, name)}
          </a>
          {isOwner && (
            <button className="btn-ghost self-start" disabled={Boolean(state.busy)} onClick={() => registerIdentity(run, agent, name)}>
              Register identity in the ERC-8004 registry
            </button>
          )}
          <p className="text-xs text-muted">Registry: <Addr a={config.identityRegistry} /></p>
        </div>
      </Section>

      <Section title="Activity">
        <Activity events={mine} />
      </Section>
    </div>
  );
}

function PolicyEditor({ agent, initial }: { agent: Address; initial: { perPayment: string; daily: string; threshold: string; restrict: boolean } }) {
  const [v, setV] = useState(initial);
  const { run, state } = useTx();
  let params = null as null | { perPaymentLimit: bigint; dailyLimit: bigint; approvalThreshold: bigint; restrictPayees: boolean };
  let err: string | null = null;
  try {
    params = { perPaymentLimit: parseUsd(v.perPayment), dailyLimit: parseUsd(v.daily), approvalThreshold: v.threshold ? parseUsd(v.threshold) : 0n, restrictPayees: v.restrict };
    if (params.perPaymentLimit === 0n || params.dailyLimit === 0n) err = "Limits must be above zero.";
    else if (params.perPaymentLimit > params.dailyLimit && params.approvalThreshold === 0n) err = "Per-payment limit is above the daily budget; set an approval threshold or lower it.";
  } catch {
    err = "Enter amounts like 2 or 0.50.";
  }
  return (
    <Section title="Spending rules">
      <div className="card flex flex-col gap-4 p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1"><span className="label">Per payment ($)</span><input id="edit-per" className="field num" value={v.perPayment} onChange={(e) => setV({ ...v, perPayment: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className="label">Per day ($)</span><input id="edit-daily" className="field num" value={v.daily} onChange={(e) => setV({ ...v, daily: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className="label">Approve from ($)</span><input id="edit-threshold" className="field num" placeholder="off" value={v.threshold} onChange={(e) => setV({ ...v, threshold: e.target.value })} /></label>
        </div>
        <label className="flex items-center gap-2 text-sm"><input id="edit-restrict" type="checkbox" checked={v.restrict} onChange={(e) => setV({ ...v, restrict: e.target.checked })} /> Only pay merchants I allow</label>
        {err && <p className="text-sm text-warn">{err}</p>}
        <TxNote state={state} />
        <button className="btn-primary self-start" disabled={Boolean(err) || Boolean(state.busy)} onClick={() => params && run("Saving rules", { address: config.vault, abi: leashVaultAbi, functionName: "updatePolicy", args: [agent, params] }, "Rules saved on-chain")}>
          Save rules
        </button>
      </div>
    </Section>
  );
}

function AddPayee({ agent }: { agent: Address }) {
  const [p, setP] = useState("");
  const { run, state } = useTx();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input id="add-payee" className="field font-mono" placeholder="Merchant address 0x…" value={p} onChange={(e) => setP(e.target.value.trim())} />
        <button className="btn-ghost shrink-0" disabled={!isAddress(p) || Boolean(state.busy)} onClick={async () => { if (await run("Allowing merchant", { address: config.vault, abi: leashVaultAbi, functionName: "setPayees", args: [agent, [p as Address], true] }, "Merchant allowed")) setP(""); }}>
          Allow
        </button>
      </div>
      <TxNote state={state} />
    </div>
  );
}
