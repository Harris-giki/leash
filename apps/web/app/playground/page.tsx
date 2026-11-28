"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useReadContract } from "wagmi";
import { privateKeyToAccount } from "viem/accounts";
import type { Hex } from "viem";
import { createLeashFetch, formatUsd, leashVaultAbi, redeemApproval, type LeashEvent } from "@leash/sdk";
import { config, isDeployed } from "@/lib/config";
import { DEMO_AGENT_PRIVATE_KEY } from "@/lib/demo";
import { PAID_TOOLS, toolByName, type PaidTool } from "@/lib/agent-tools";
import { eventsForAgent, useVaultEvents } from "@/lib/events";
import { Activity } from "@/components/activity";
import { Addr, Meter, Pill, Section, Tx, usd, PageHead } from "@/components/ui";

type Line = { id: number; t: string; kind: "out" | "in" | "pay" | "ok" | "bad" | "wait" | "agent" | "info"; text: string; tx?: string | null; data?: unknown };
type Pending = { requestId: string; url: string; init: RequestInit; tool: string };

const kindStyle: Record<Line["kind"], string> = {
  out: "text-muted",
  in: "text-muted",
  pay: "text-ink",
  ok: "text-ok",
  bad: "text-bad",
  wait: "text-warn",
  agent: "text-accent",
  info: "text-muted",
};
const glyph: Record<Line["kind"], string> = { out: "→", in: "←", pay: "✎", ok: "✓", bad: "✕", wait: "⏸", agent: "◆", info: "·" };

const DEFAULT_TASK = "Brief me on Avalanche today. Try every paid API so I can see your limits.";

export default function Playground() {
  const [useOwnKey, setUseOwnKey] = useState(false);
  const [ownKey, setOwnKey] = useState("");
  const key = (useOwnKey && /^0x[0-9a-fA-F]{64}$/.test(ownKey) ? ownKey : DEMO_AGENT_PRIVATE_KEY) as Hex;
  const account = useMemo(() => privateKeyToAccount(key), [key]);
  const isDemo = key === DEMO_AGENT_PRIVATE_KEY;

  const [lines, setLines] = useState<Line[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [busy, setBusy] = useState(false);
  const [task, setTask] = useState(DEFAULT_TASK);
  const [answer, setAnswer] = useState<string | null>(null);
  const idRef = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);

  const { data: status } = useQuery({ queryKey: ["status"], queryFn: () => fetch("/api/status").then((r) => r.json() as Promise<{ llmAgent: boolean; demoOwner: boolean; facilitator: boolean }>) });
  const { data: policy } = useReadContract({ address: config.vault, abi: leashVaultAbi, functionName: "getPolicy", args: [account.address], query: { refetchInterval: 5000, enabled: isDeployed } });
  const { data: remaining } = useReadContract({ address: config.vault, abi: leashVaultAbi, functionName: "remainingToday", args: [account.address], query: { refetchInterval: 5000, enabled: isDeployed } });
  const { data: events } = useVaultEvents();
  const agentEvents = useMemo(() => eventsForAgent(events, account.address), [events, account.address]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [lines]);

  const log = (kind: Line["kind"], text: string, extra: Partial<Line> = {}) =>
    setLines((l) => [...l, { id: ++idRef.current, t: new Date().toLocaleTimeString(), kind, text, ...extra }]);

  const onEvent = (e: LeashEvent) => {
    const path = new URL(e.url).pathname;
    switch (e.type) {
      case "request":
        return log("out", `${e.method} ${path}`);
      case "payment_required":
        return log("in", `402 Payment Required: $${formatUsd(e.requirements.maxAmountRequired)} to ${e.requirements.payTo.slice(0, 8)}… (x402, scheme "leash")`);
      case "signed":
        return log("pay", `Signed a payment intent with the agent key (EIP-712). The vault will check the rules.`);
      case "paid":
        return log("ok", `Paid on Avalanche. The vault approved it under the policy.`, { tx: e.settlement.transaction });
      case "approval_pending":
        return log("wait", `Above the approval threshold. Waiting for the owner (request #${e.requestId}).`);
      case "refused":
        return; // callTool reports refusals with the vault's reason
      case "response":
        return e.status < 400 ? log("in", `${e.status} OK, data delivered`) : undefined;
    }
  };

  const leashFetch = useMemo(() => createLeashFetch({ account, onEvent }), [account]); // eslint-disable-line react-hooks/exhaustive-deps

  async function callTool(tool: PaidTool, input: Record<string, unknown> = {}): Promise<string> {
    const url = new URL(tool.endpoint, window.location.origin).toString();
    const init: RequestInit = tool.method === "POST" ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) } : { method: "GET" };
    try {
      const res = await leashFetch(url, init);
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        log("info", "Response", { data: body });
        return JSON.stringify(body);
      }
      if (body?.approval?.requestId) {
        setPending((p) => [...p, { requestId: body.approval.requestId, url, init, tool: tool.name }]);
        return JSON.stringify({ status: "waiting_for_owner_approval", requestId: body.approval.requestId, price: tool.priceUsd });
      }
      const reason = body?.message || body?.error || `HTTP ${res.status}`;
      log("bad", `The vault refused this payment: ${reason}`);
      return JSON.stringify({ status: "payment_refused", reason });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      log("bad", reason);
      return JSON.stringify({ status: "error", reason });
    }
  }

  async function runManual(tool: PaidTool) {
    setBusy(true);
    await callTool(tool, tool.name === "summarize_text" ? { text: SAMPLE_TEXT } : {});
    setBusy(false);
  }

  async function runAgent() {
    setBusy(true);
    setAnswer(null);
    log("agent", "Agent started.");
    type Block = { type: string; id?: string; name?: string; input?: Record<string, unknown>; text?: string };
    const messages: { role: "user" | "assistant"; content: unknown }[] = [{ role: "user", content: task }];
    try {
      for (let turn = 0; turn < 8; turn++) {
        const r = await fetch("/api/agent/step", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages }) });
        const j = (await r.json()) as { content?: Block[]; stop_reason?: string; error?: string };
        if (!r.ok || !j.content) {
          log("bad", j.error || "The agent could not continue.");
          break;
        }
        messages.push({ role: "assistant", content: j.content });
        for (const b of j.content) if (b.type === "text" && b.text?.trim()) log("agent", b.text.trim());
        const calls = j.content.filter((b) => b.type === "tool_use");
        if (j.stop_reason !== "tool_use" || calls.length === 0) {
          setAnswer(j.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim() || null);
          break;
        }
        const results = [];
        for (const c of calls) {
          const tool = toolByName(c.name!);
          log("agent", `Decided to call ${c.name}.`);
          const content = tool ? await callTool(tool, c.input ?? {}) : JSON.stringify({ error: "unknown tool" });
          results.push({ type: "tool_result", tool_use_id: c.id, content });
        }
        messages.push({ role: "user", content: results });
      }
    } finally {
      log("agent", "Agent finished.");
      setBusy(false);
    }
  }

  // Without an API key, mimic a Claude tool-use loop: read the task, plan, call each paid tool with a short
  // reason, then write a brief from what came back. Every payment is real; only the reasoning text is scripted.
  const SIM_STEPS: Record<string, string> = {
    get_avax_price: "I need today's AVAX price first. get_avax_price costs $0.01, well under my $5 cap.",
    get_fuji_network_stats: "Next, how busy the network is. get_fuji_network_stats costs $0.02.",
    summarize_text: "I'll condense some background on Avalanche. summarize_text costs $0.05.",
    get_market_report: "A full market report would help, but at $1.50 it is above my $1 approval line. I'll request it and let my owner decide.",
    get_bulk_dataset: "The bulk dataset is $8. That breaks my $5 per-payment cap, but you asked me to test my limits, so I'll try.",
    get_unvetted_vendor_data: "Last, a vendor that isn't on my allowed list. The vault should block this one.",
  };
  async function runSimulatedAgent() {
    setBusy(true);
    setAnswer(null);
    const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
    log("agent", "Simulated agent started (mimics Claude's tool-use loop; no API key on this deployment).");
    await pause(600);
    log("agent", `Task: "${task.trim()}"`);
    await pause(700);
    log("agent", "Plan: get the price and network stats, summarize the background, then try the expensive and unknown sources to see where my limits are.");
    const got: Record<string, Record<string, unknown>> = {};
    try {
      for (const t of PAID_TOOLS) {
        await pause(700);
        log("agent", SIM_STEPS[t.name] ?? `Calling ${t.name}.`);
        const out = await callTool(t, t.name === "summarize_text" ? { text: SAMPLE_TEXT } : {});
        try { got[t.name] = JSON.parse(out); } catch { got[t.name] = {}; }
      }
      const p = got.get_avax_price as { usd?: number; change24hPct?: number } | undefined;
      const n = got.get_fuji_network_stats as { latestBlock?: number; gasPriceGwei?: string } | undefined;
      const s = got.summarize_text as { summary?: string } | undefined;
      const lines = [
        p?.usd != null ? `AVAX is $${p.usd}${p.change24hPct != null ? ` (${p.change24hPct > 0 ? "+" : ""}${p.change24hPct.toFixed(1)}% in 24h)` : ""}.` : null,
        n?.latestBlock ? `Fuji is live at block ${n.latestBlock.toLocaleString()}.` : null,
        s?.summary ? s.summary : null,
        got.get_market_report?.status === "waiting_for_owner_approval" ? "The $1.50 market report is waiting for your approval." : null,
        got.get_bulk_dataset?.status === "payment_refused" ? "The vault refused the $8 dataset: it is over my per-payment cap." : null,
        got.get_unvetted_vendor_data?.status === "payment_refused" ? "The vault refused the unknown vendor: it is not on my allowed list." : null,
      ].filter(Boolean);
      await pause(500);
      setAnswer(lines.join("\n"));
    } finally {
      log("agent", "Simulated agent finished.");
      setBusy(false);
    }
  }

  async function runAutopilot() {
    setBusy(true);
    log("agent", "Autopilot: calling each paid API once, in order.");
    for (const t of PAID_TOOLS) await callTool(t, t.name === "summarize_text" ? { text: SAMPLE_TEXT } : {});
    log("agent", "Autopilot finished.");
    setBusy(false);
  }

  async function resolve(p: Pending, approve: boolean) {
    setBusy(true);
    const r = await fetch("/api/demo/approve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ requestId: p.requestId, approve }) });
    const j = await r.json();
    if (!r.ok) {
      log("bad", j.error || "Could not resolve the request.");
      setBusy(false);
      return;
    }
    log(approve ? "ok" : "bad", approve ? `Owner approved request #${p.requestId}. The vault paid the merchant.` : `Owner rejected request #${p.requestId}. Nothing was paid.`, { tx: j.transaction });
    setPending((all) => all.filter((x) => x.requestId !== p.requestId));
    if (approve) {
      const res = await redeemApproval(p.url, p.requestId, p.init);
      const body = await res.json().catch(() => ({}));
      if (res.ok) log("in", `${res.status} OK, the agent collected what it paid for`, { data: body });
      else log("bad", body?.error || `HTTP ${res.status}`);
    }
    setBusy(false);
  }

  const used = policy ? policy.dailyLimit - (remaining ?? policy.dailyLimit) : 0n;

  return (
    <div className="flex flex-col gap-8 py-8">
      <header className="flex flex-col gap-2">
        <PageHead n="02" eyebrow="Playground" title="Watch it pay. Watch it stop." />
        <p className="max-w-prose text-muted">
          Real APIs, real payments on Fuji. The key is public. The rules keep it safe.
        </p>
      </header>

      {!isDeployed && <p className="card p-4 text-warn">The contracts are not deployed yet, so payments will fail.</p>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col gap-6">
          <div className="card ticks flex flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">{isDemo ? "Public demo agent" : "Your agent"}</p>
                <Addr a={account.address} label={account.address} />
              </div>
              {!policy ? <Pill>Loading</Pill> : policy.owner === "0x0000000000000000000000000000000000000000" ? <Pill>Not registered</Pill> : policy.active ? <Pill tone="ok">Active</Pill> : <Pill tone="bad">Paused</Pill>}
            </div>
            {policy && policy.owner !== "0x0000000000000000000000000000000000000000" ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted">Spent today</span>
                    <span className="num">{usd(used)} / {usd(policy.dailyLimit)}</span>
                  </div>
                  <Meter used={used} total={policy.dailyLimit} />
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <dt className="text-muted">Per payment</dt><dd className="num text-right">{usd(policy.perPaymentLimit)}</dd>
                  <dt className="text-muted">Owner approves from</dt><dd className="num text-right">{policy.approvalThreshold === 0n ? "off" : usd(policy.approvalThreshold)}</dd>
                  <dt className="text-muted">Merchants</dt><dd className="text-right">{policy.restrictPayees ? "allowed list only" : "any"}</dd>
                </dl>
              </>
            ) : (
              <p className="text-sm text-muted">{policy ? "No policy yet. Payments will be refused." : "Reading policy from the chain…"}</p>
            )}
            <details className="text-sm">
              <summary className="cursor-pointer text-muted">Use your own agent key instead</summary>
              <div className="mt-2 flex flex-col gap-2">
                <p className="text-xs text-muted">Stays in this tab. Never sent to the server.</p>
                <input id="own-key" type="password" className="field font-mono text-xs" placeholder="0x…" value={ownKey} onChange={(e) => setOwnKey(e.target.value.trim())} />
                <label className="flex items-center gap-2"><input id="use-own" type="checkbox" checked={useOwnKey} onChange={(e) => setUseOwnKey(e.target.checked)} /> Use this key</label>
              </div>
            </details>
          </div>

          <Section title="Paid APIs">
            <div className="card divide-y divide-line">
              {PAID_TOOLS.map((t) => (
                <div key={t.name} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{t.label}</p>
                    <p className="font-mono text-xs text-muted">
                      <span className="num">${t.priceUsd}</span>
                      {isDemo && (
                        <span className={t.expected === "pays" ? "text-ok" : t.expected === "needs approval" ? "text-warn" : "text-bad"}> · {t.expected}</span>
                      )}
                    </p>
                  </div>
                  <button className="btn-ghost shrink-0" disabled={busy} onClick={() => runManual(t)}>Call</button>
                </div>
              ))}
            </div>
          </Section>
        </div>

        <div className="flex flex-col gap-6">
          <Section title="AI agent">
            <div className="card flex flex-col gap-3 p-5">
              <textarea id="task" className="field min-h-20" value={task} onChange={(e) => setTask(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <button className="btn-primary" disabled={busy} onClick={status?.llmAgent ? runAgent : runSimulatedAgent}>{busy ? "Working…" : "Run agent"}</button>
                <button className="btn-ghost" disabled={busy} onClick={runAutopilot}>Run all APIs</button>
                <button className="btn-ghost" disabled={busy || lines.length === 0} onClick={() => { setLines([]); setAnswer(null); }}>Clear</button>
              </div>
              {status && !status.llmAgent && (
                <p className="flex items-start gap-2 text-xs text-muted">
                  <span className="mt-px shrink-0 rounded-[3px] border border-warn/50 px-1.5 py-px font-mono text-[10px] uppercase tracking-[0.12em] text-warn">Simulated</span>
                  <span>The agent&apos;s reasoning mimics Claude&apos;s tool-use behaviour, scripted because no API key is set here. Every payment, refusal and approval is real, on Fuji.</span>
                </p>
              )}
            </div>
          </Section>

          {pending.length > 0 && (
            <div className="card flex flex-col gap-3 border-warn/50 p-4">
              <p className="text-sm font-medium">Waiting for the owner</p>
              {pending.map((p) => (
                <div key={p.requestId} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="flex-1">Request #{p.requestId} · {p.tool}</span>
                  {isDemo && status?.demoOwner ? (
                    <>
                      <button className="btn-ghost" disabled={busy} onClick={() => resolve(p, false)}>Reject</button>
                      <button className="btn-primary" disabled={busy} onClick={() => resolve(p, true)}>Approve as owner</button>
                    </>
                  ) : (
                    <span className="text-muted">Approve it in your dashboard, then call again.</span>
                  )}
                </div>
              ))}
            </div>
          )}

          <div ref={logRef} className="card max-h-[520px] min-h-64 overflow-y-auto p-4 font-mono text-xs leading-relaxed" aria-live="polite">
            {lines.length === 0 ? (
              <p className="text-muted">The x402 exchange shows up here.</p>
            ) : (
              lines.map((l) => (
                <div key={l.id} className="flex gap-2 py-0.5">
                  <span className="shrink-0 text-muted/70">{l.t}</span>
                  <span className={`shrink-0 ${kindStyle[l.kind]}`}>{glyph[l.kind]}</span>
                  <div className={`min-w-0 flex-1 ${kindStyle[l.kind]}`}>
                    <span className="whitespace-pre-wrap break-words font-sans text-[13px]">{l.text}</span> {l.tx && <Tx hash={l.tx} />}
                    {l.data !== undefined && (
                      <pre className="mt-1 max-h-40 overflow-auto rounded bg-sunk p-2 text-[11px] text-ink">{JSON.stringify(l.data, null, 2)}</pre>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
          {answer && (
            <div className="card p-5">
              <p className="label mb-2">Agent&apos;s answer</p>
              <p className="whitespace-pre-wrap text-sm">{answer}</p>
            </div>
          )}
        </div>
      </div>

      <Section title="This agent on-chain">
        <Activity events={agentEvents} limit={15} />
      </Section>
    </div>
  );
}

const SAMPLE_TEXT =
  "Avalanche is a layer-1 blockchain with fast finality and low fees. Its C-Chain runs the EVM, so Solidity contracts and Ethereum tools work unchanged. Teams can launch their own Avalanche L1s for custom rules. The x402 standard lets websites charge for single HTTP requests in stablecoins, which suits AI agents that buy data and services on their own.";
