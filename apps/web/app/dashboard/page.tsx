"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { maxUint256, type Address } from "viem";
import { leashVaultAbi, parseUsd, testUsdcAbi } from "@leash/sdk";
import { config, isDeployed } from "@/lib/config";
import { eventsForOwner, useVaultEvents } from "@/lib/events";
import { TxNote, useTx } from "@/lib/tx";
import { ConnectPrompt, WalletButton } from "@/components/wallet";
import { Addr, Meter, Pill, Section, Stat, usd, PageHead } from "@/components/ui";
import { NewAgent } from "@/components/new-agent";
import { Activity } from "@/components/activity";
import { Approvals } from "@/components/approvals";

export default function Dashboard() {
  const { address, isConnected, chainId } = useAccount();

  if (!isDeployed) {
    return (
      <div className="py-10">
        <ConnectPrompt title="Not deployed" body="Set the vault address in lib/deployment.json." />
      </div>
    );
  }
  if (!isConnected || !address || chainId !== config.chain.id) {
    return (
      <div className="flex flex-col gap-10 py-10">
        <PageHead n="01" eyebrow="Owner console" title="Agent treasury" />
        <div className="card ticks grid gap-px overflow-hidden bg-line md:grid-cols-3">
          {[
            ["01", "Fund", "Deposit test USDC into your vault."],
            ["02", "Set rules", "Give each agent its own limits."],
            ["03", "Approve", "Sign off on anything big."],
          ].map(([n, t, d]) => (
            <div key={n} className="flex flex-col gap-3 bg-panel p-6">
              <span className="label text-accent">{n}</span>
              <span className="font-display text-3xl font-medium uppercase">{t}</span>
              <span className="text-sm text-muted">{d}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <WalletButton />
          <span className="text-sm text-muted">
            No wallet? Try the <Link className="underline underline-offset-4" href="/playground">playground</Link>.
          </span>
        </div>
      </div>
    );
  }
  return <OwnerConsole owner={address} />;
}

function OwnerConsole({ owner }: { owner: Address }) {
  const reads = useReadContracts({
    contracts: [
      { address: config.vault, abi: leashVaultAbi, functionName: "balanceOf", args: [owner] },
      { address: config.vault, abi: leashVaultAbi, functionName: "ownerPaused", args: [owner] },
      { address: config.vault, abi: leashVaultAbi, functionName: "agentsOf", args: [owner] },
      { address: config.token, abi: testUsdcAbi, functionName: "balanceOf", args: [owner] },
      { address: config.token, abi: testUsdcAbi, functionName: "allowance", args: [owner, config.vault] },
    ],
    query: { refetchInterval: 6000 },
  });
  const [vaultBal, paused, agents, walletBal, allowance] = reads.data?.map((r) => r.result) ?? [];
  const agentList = (agents as Address[] | undefined) ?? [];
  const { data: events } = useVaultEvents();
  const mine = useMemo(() => eventsForOwner(events, owner), [events, owner]);
  const spentAll = mine.filter((e) => e.name === "PaymentExecuted").reduce((s, e) => s + (e.args.amount as bigint), 0n);

  return (
    <div className="flex flex-col gap-10 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <PageHead n="01" eyebrow="Owner console" title="Agent treasury" />
        <KillSwitch paused={Boolean(paused)} />
      </header>

      <div className="card ticks grid grid-cols-2 gap-6 p-5 md:grid-cols-4">
        <Stat label="In vault" value={usd(vaultBal as bigint)} sub={config.tokenSymbol} />
        <Stat label="In your wallet" value={usd(walletBal as bigint)} sub={config.tokenSymbol} />
        <Stat label="Agents" value={agentList.length} sub={paused ? "All paused" : "Active"} />
        <Stat label="Paid by agents" value={usd(spentAll)} sub="All time" />
      </div>

      <Treasury owner={owner} walletBal={(walletBal as bigint) ?? 0n} vaultBal={(vaultBal as bigint) ?? 0n} allowance={(allowance as bigint) ?? 0n} />

      <Approvals owner={owner} events={mine} />

      <Section title="Agents" action={<NewAgent existing={agentList} />}>
        {agentList.length === 0 ? (
          <div className="card p-6 text-muted">
            No agents yet.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {agentList.map((a) => (
              <AgentCard key={a} agent={a} events={mine} />
            ))}
          </div>
        )}
      </Section>

      <Section title="Activity">
        <Activity events={mine} />
      </Section>
    </div>
  );
}

function KillSwitch({ paused }: { paused: boolean }) {
  const { run, state } = useTx();
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        className={paused ? "btn-primary" : "btn-danger"}
        disabled={Boolean(state.busy)}
        onClick={() =>
          run(paused ? "Resuming agents" : "Pausing every agent", {
            address: config.vault,
            abi: leashVaultAbi,
            functionName: "setOwnerPaused",
            args: [!paused],
          }, paused ? "Agents can spend again" : "Every agent is paused")
        }
      >
        {paused ? "Resume all agents" : "Pause all agents"}
      </button>
      <TxNote state={state} />
    </div>
  );
}

function Treasury({ owner, walletBal, vaultBal, allowance }: { owner: Address; walletBal: bigint; vaultBal: bigint; allowance: bigint }) {
  const [amount, setAmount] = useState("25");
  const { run, state } = useTx();
  let parsed = 0n;
  try {
    parsed = parseUsd(amount || "0");
  } catch {
    parsed = 0n;
  }
  const isTest = config.tokenSymbol === "tUSDC";

  async function deposit() {
    if (allowance < parsed) {
      const ok = await run("Allowing the vault to receive tUSDC", {
        address: config.token,
        abi: testUsdcAbi,
        functionName: "approve",
        args: [config.vault, maxUint256],
      });
      if (!ok) return;
    }
    await run("Depositing", { address: config.vault, abi: leashVaultAbi, functionName: "deposit", args: [parsed] }, "Deposited");
  }

  return (
    <Section title="Fund the vault">
      <div className="card flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex w-40 flex-col gap-1">
            <span className="label">Amount ($)</span>
            <input id="amount" className="field num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          {isTest && (
            <button
              className="btn-ghost"
              disabled={Boolean(state.busy)}
              onClick={() =>
                run("Minting 100 test USDC", { address: config.token, abi: testUsdcAbi, functionName: "mint", args: [owner, parseUsd("100")] }, "Minted 100 tUSDC to your wallet")
              }
            >
              Get 100 test USDC
            </button>
          )}
          <button className="btn-primary" disabled={Boolean(state.busy) || parsed === 0n || parsed > walletBal} onClick={deposit}>
            Deposit
          </button>
          <button
            className="btn-ghost"
            disabled={Boolean(state.busy) || parsed === 0n || parsed > vaultBal}
            onClick={() => run("Withdrawing", { address: config.vault, abi: leashVaultAbi, functionName: "withdraw", args: [parsed, owner] }, "Withdrawn to your wallet")}
          >
            Withdraw
          </button>
        </div>
        <TxNote state={state} />
        <p className="text-xs text-muted">
          Held in <Addr a={config.vault} />. Withdraw any time.
        </p>
      </div>
    </Section>
  );
}

function AgentCard({ agent, events }: { agent: Address; events: ReturnType<typeof eventsForOwner> }) {
  const { data: policy } = useReadContract({ address: config.vault, abi: leashVaultAbi, functionName: "getPolicy", args: [agent], query: { refetchInterval: 6000 } });
  const { data: remaining } = useReadContract({ address: config.vault, abi: leashVaultAbi, functionName: "remainingToday", args: [agent], query: { refetchInterval: 6000 } });
  const name = (events.find((e) => e.name === "AgentRegistered" && String(e.args.agent).toLowerCase() === agent.toLowerCase())?.args.name as string) || "Agent";
  const payments = events.filter((e) => e.name === "PaymentExecuted" && String(e.args.agent).toLowerCase() === agent.toLowerCase()).length;
  if (!policy) return <div className="card h-36 animate-pulse p-5" />;
  const used = policy.dailyLimit - (remaining ?? policy.dailyLimit);
  return (
    <Link href={`/dashboard/agent/${agent}`} className="card flex flex-col gap-3 p-5 transition hover:border-accent/50">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{name}</p>
          <p className="font-mono text-xs text-muted">{agent.slice(0, 10)}…{agent.slice(-6)}</p>
        </div>
        {policy.active ? <Pill tone="ok">Active</Pill> : <Pill tone="bad">Paused</Pill>}
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-sm">
          <span className="text-muted">Spent today</span>
          <span className="num">
            {usd(used)} / {usd(policy.dailyLimit)}
          </span>
        </div>
        <Meter used={used} total={policy.dailyLimit} />
      </div>
      <div className="flex flex-wrap gap-2 text-xs text-muted">
        <span>Max {usd(policy.perPaymentLimit)} per payment</span>
        <span>·</span>
        <span>{policy.approvalThreshold === 0n ? "No approvals" : `You approve ≥ ${usd(policy.approvalThreshold)}`}</span>
        <span>·</span>
        <span>{policy.restrictPayees ? "Allowed merchants only" : "Any merchant"}</span>
        <span>·</span>
        <span>{payments} payments</span>
      </div>
    </Link>
  );
}
