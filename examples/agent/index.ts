/**
 * A minimal autonomous agent that pays for APIs with Leash.
 *
 *   LEASH_AGENT_KEY=0x... LEASH_API=https://your-leash-app pnpm start
 *
 * Without LEASH_AGENT_KEY it uses the public demo agent, whose key is published on
 * purpose: its on-chain policy caps it at $25 a day, paid only to the demo merchant.
 */
import { privateKeyToAccount } from "viem/accounts";
import type { Hex } from "viem";
import { createLeashFetch, formatUsd, getSettlement, type LeashEvent } from "@leash/sdk";
import { DEMO_AGENT_PRIVATE_KEY } from "../../apps/web/lib/demo";

const API = (process.env.LEASH_API ?? "http://localhost:3300").replace(/\/$/, "");
const key = (process.env.LEASH_AGENT_KEY ?? DEMO_AGENT_PRIVATE_KEY) as Hex;
const account = privateKeyToAccount(key);

const log = (e: LeashEvent) => {
  const path = new URL(e.url).pathname;
  if (e.type === "payment_required") console.log(`  402  ${path} asks $${formatUsd(e.requirements.maxAmountRequired)}`);
  if (e.type === "paid") console.log(`  paid on-chain: ${e.settlement.transaction}`);
  if (e.type === "approval_pending") console.log(`  waiting for owner approval (request #${e.requestId})`);
};

const pay = createLeashFetch({ account, onEvent: log });

const calls: [string, RequestInit?][] = [
  ["/api/paid/avax-price"],
  ["/api/paid/fuji-network"],
  ["/api/paid/summarize", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "Leash gives AI agents spending money with rules. Owners set limits on-chain. Agents pay per request over x402 on Avalanche." }) }],
  ["/api/paid/market-report"],
  ["/api/paid/bulk-dataset"],
  ["/api/paid/unknown-vendor"],
];

console.log(`Agent ${account.address} → ${API}\n`);
for (const [path, init] of calls) {
  console.log(`${init?.method ?? "GET"} ${path}`);
  const res = await pay(`${API}${path}`, init);
  const body = await res.json().catch(() => ({}));
  if (res.ok) {
    const s = getSettlement(res);
    console.log(`  200  ${JSON.stringify(body).slice(0, 140)}${s?.transaction ? "" : ""}\n`);
  } else if (body?.approval) {
    console.log(`  owner must approve request #${body.approval.requestId} in the dashboard\n`);
  } else {
    console.log(`  refused: ${body?.message ?? body?.error ?? res.status}\n`);
  }
}
