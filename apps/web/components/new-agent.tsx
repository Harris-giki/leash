"use client";

import { useState } from "react";
import { isAddress, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { leashVaultAbi, parseUsd } from "@leash/sdk";
import { config } from "@/lib/config";
import { TxNote, useTx } from "@/lib/tx";
import { registerIdentity } from "@/lib/identity";

/** Create an agent: a fresh signing key (or one you bring) plus its spending policy. */
export function NewAgent({ existing }: { existing: Address[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("Research agent");
  const [mode, setMode] = useState<"generate" | "bring">("generate");
  const [key, setKey] = useState<Hex | null>(null);
  const [external, setExternal] = useState("");
  const [perPayment, setPerPayment] = useState("2");
  const [daily, setDaily] = useState("10");
  const [threshold, setThreshold] = useState("1");
  const [restrict, setRestrict] = useState(true);
  const [payees, setPayees] = useState<string>(config.merchant);
  const [identity, setIdentity] = useState(true);
  const [created, setCreated] = useState<{ address: Address; key: Hex | null } | null>(null);
  const [copied, setCopied] = useState(false);
  const { run, state } = useTx();

  const agentKey = mode === "generate" ? (key ?? null) : null;
  const agentAddress: Address | null =
    mode === "generate" ? (agentKey ? privateKeyToAccount(agentKey).address : null) : isAddress(external) ? (external as Address) : null;

  const payeeList = payees
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const badPayee = payeeList.find((p) => !isAddress(p));

  let validation: string | null = null;
  let params: { perPaymentLimit: bigint; dailyLimit: bigint; approvalThreshold: bigint; restrictPayees: boolean } | null = null;
  try {
    params = {
      perPaymentLimit: parseUsd(perPayment),
      dailyLimit: parseUsd(daily),
      approvalThreshold: threshold.trim() ? parseUsd(threshold) : 0n,
      restrictPayees: restrict,
    };
    if (params.perPaymentLimit === 0n || params.dailyLimit === 0n) validation = "Limits must be above zero.";
    else if (params.perPaymentLimit > params.dailyLimit && params.approvalThreshold === 0n)
      validation = "The per-payment limit is above the daily budget. Lower it, or set an approval threshold.";
  } catch {
    validation = "Enter amounts like 2 or 0.50.";
  }
  if (!agentAddress) validation = mode === "generate" ? "Generate a key first." : "Enter the agent's address.";
  else if (existing.some((e) => e.toLowerCase() === agentAddress.toLowerCase())) validation = "This agent already exists.";
  if (restrict && badPayee) validation = `Not an address: ${badPayee}`;
  if (restrict && payeeList.length === 0) validation = "Add at least one allowed merchant, or allow any merchant.";

  async function create() {
    if (!params || !agentAddress) return;
    const ok = await run(
      "Registering the agent",
      {
        address: config.vault,
        abi: leashVaultAbi,
        functionName: "registerAgent",
        args: [agentAddress, params, restrict ? (payeeList as Address[]) : [], name.slice(0, 64), ""],
      },
      "Agent created",
    );
    if (!ok) return;
    if (identity) await registerIdentity(run, agentAddress, name);
    setCreated({ address: agentAddress, key: agentKey });
  }

  if (!open) {
    return (
      <button className="btn-primary" onClick={() => setOpen(true)}>
        New agent
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="New agent">
      <div className="card max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-b-none p-5 sm:rounded-xl">
        {created ? (
          <div className="flex flex-col gap-4">
            <h3 className="text-xl font-semibold">{name} is ready</h3>
            <p className="text-sm text-muted">
              Agent address <span className="font-mono">{created.address}</span>
            </p>
            {created.key && (
              <div className="flex flex-col gap-2 rounded-lg border border-warn/40 bg-warn/10 p-3">
                <p className="text-sm font-medium">Agent signing key. Shown once.</p>
                <p className="text-xs text-muted">
                  Give this to your agent (for example as LEASH_AGENT_KEY). It holds no money and can only spend inside the rules you just set. You can pause or remove it any time.
                </p>
                <code className="break-all rounded bg-panel p-2 font-mono text-xs">{created.key}</code>
                <button
                  className="btn-ghost self-start"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(created.key!);
                      setCopied(true);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  {copied ? "Copied" : "Copy key"}
                </button>
              </div>
            )}
            <button
              className="btn-primary self-end"
              onClick={() => {
                setOpen(false);
                setCreated(null);
                setKey(null);
              }}
            >
              Done
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold">New agent</h3>
              <button className="text-sm text-muted hover:text-ink" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="label">Name</span>
              <input id="agent-name" className="field" value={name} maxLength={64} onChange={(e) => setName(e.target.value)} />
            </label>

            <div className="flex flex-col gap-2">
              <span className="label">Agent key</span>
              <div className="flex gap-2">
                <button className={mode === "generate" ? "btn-primary" : "btn-ghost"} onClick={() => setMode("generate")}>
                  Generate a key
                </button>
                <button className={mode === "bring" ? "btn-primary" : "btn-ghost"} onClick={() => setMode("bring")}>
                  I have an address
                </button>
              </div>
              {mode === "generate" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button className="btn-ghost" onClick={() => setKey(generatePrivateKey())}>
                    {key ? "Generate another" : "Generate"}
                  </button>
                  {agentAddress && <span className="font-mono text-xs text-muted">{agentAddress}</span>}
                </div>
              ) : (
                <input id="agent-address" className="field font-mono" placeholder="0x…" value={external} onChange={(e) => setExternal(e.target.value.trim())} />
              )}
              <p className="text-xs text-muted">Keys are generated in your browser and never sent anywhere.</p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <label className="flex flex-col gap-1">
                <span className="label">Per payment ($)</span>
                <input id="per-payment" className="field num" inputMode="decimal" value={perPayment} onChange={(e) => setPerPayment(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="label">Per day ($)</span>
                <input id="daily" className="field num" inputMode="decimal" value={daily} onChange={(e) => setDaily(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="label">Approve from ($)</span>
                <input id="threshold" className="field num" inputMode="decimal" placeholder="off" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
              </label>
            </div>
            <p className="-mt-2 text-xs text-muted">Payments at or above the approval amount wait for you in this dashboard. Leave it empty to turn approvals off.</p>

            <div className="flex flex-col gap-2">
              <label className="flex items-center gap-2 text-sm">
                <input id="restrict" type="checkbox" checked={restrict} onChange={(e) => setRestrict(e.target.checked)} />
                Only pay merchants I allow
              </label>
              {restrict && (
                <textarea
                  id="payees"
                  className="field min-h-20 font-mono text-xs"
                  value={payees}
                  onChange={(e) => setPayees(e.target.value)}
                  placeholder="One merchant address per line"
                />
              )}
              {restrict && <p className="text-xs text-muted">The Leash demo APIs are paid to {config.merchant.slice(0, 10)}…, already filled in.</p>}
            </div>

            <label className="flex items-start gap-2 text-sm">
              <input id="identity" type="checkbox" className="mt-1" checked={identity} onChange={(e) => setIdentity(e.target.checked)} />
              <span>
                Also register an on-chain identity (ERC-8004) so services can discover this agent and read its policy. One extra transaction.
              </span>
            </label>

            {validation && <p className="text-sm text-warn">{validation}</p>}
            <TxNote state={state} />
            <div className="flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button className="btn-primary" disabled={Boolean(validation) || Boolean(state.busy)} onClick={create}>
                Create agent
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
