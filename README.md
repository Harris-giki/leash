# Leash

**Give your AI agent a budget, not your card.**

Leash lets AI agents pay for APIs and services on their own, per request, in stablecoins — inside spending rules their owner sets on-chain. Owners fund one vault and give each agent a per-payment cap, a daily budget, a list of merchants it may pay, and an amount above which a human must approve. Agents never hold funds; they sign payment intents that the vault checks before any money moves.

Payments speak **x402**, the HTTP-native payment protocol, and settle on **Avalanche** in about two seconds. Every agent can carry an **ERC-8004** identity whose card shows its live policy.

Built for the Team1 Pakistan Basecamp Hackathon (Avalanche × GIKI), tracks: **AI & Blockchain**, **Tooling**, **DeFi**.

| | |
|---|---|
| Live app | https://leash-pi.vercel.app |
| Network | Avalanche Fuji C-Chain (43113) |
| LeashVault | [`0x03fAE2A9e995886de4292CB8de6A85671855034c`](https://testnet.snowtrace.io/address/0x03fAE2A9e995886de4292CB8de6A85671855034c) |
| Test stablecoin (tUSDC) | [`0x1fF67f5527a8401e7b24DfB0D65cadE61c105604`](https://testnet.snowtrace.io/address/0x1fF67f5527a8401e7b24DfB0D65cadE61c105604) |
| ERC-8004 Identity Registry | [`0x8004A818BFB912233c491871b3d84c89A494BD9e`](https://testnet.snowtrace.io/address/0x8004A818BFB912233c491871b3d84c89A494BD9e) |
| Public demo agent | `0x23560d87d3b2522f21fcbe85BfFF0fC2C341Aa99` — ERC-8004 agent #371 |
| Source verification | [Sourcify (exact match)](https://repo.sourcify.dev/contracts/full_match/43113/0x03fAE2A9e995886de4292CB8de6A85671855034c/) |

---

## The problem

Agents can now research, book and buy. To do that they need to pay as they go — for data, inference, APIs. Today there are two bad options:

1. **Hand the agent a card or a funded wallet.** A bug, a prompt injection or a leaked key can drain it in minutes. A prompt saying "don't spend more than $10" is not a limit.
2. **Approve every payment by hand.** Safe, but it defeats the point of an autonomous agent.

Limits need to live somewhere the agent cannot talk its way past.

## How Leash works

```
 Owner ──deposit──▶ ┌──────────────┐ ◀──rules── Owner (dashboard)
                    │  LeashVault  │            per-payment cap · daily budget
                    │  (Avalanche) │            allowed merchants · approval threshold
                    └──────▲───────┘            pause / kill switch
                           │ pay(intent, sig)   checks every rule, then pays merchant
                    ┌──────┴───────┐
                    │ Facilitator  │  x402 /verify /settle — pays gas, never holds funds
                    └──────▲───────┘
         X-PAYMENT         │
 Agent ──GET /data──▶  Paid API ──402 Payment Required (scheme "leash")──▶ Agent
       ◀─200 + data + X-PAYMENT-RESPONSE (tx hash)───────────────────────
```

1. An agent calls a paid API. The API answers **402 Payment Required** with an x402 offer for the `leash` scheme: price, merchant, vault.
2. The agent signs an **EIP-712 payment intent** with its own key (bound to the URL, with a one-time nonce and expiry) and retries with the `X-PAYMENT` header.
3. The API hands it to the **facilitator**, which runs the vault's free `checkIntent` and then submits `pay`. The vault checks the signature, the agent's status, the merchant allow-list, the per-payment cap, the rolling 24-hour budget and the owner's balance, then pays the merchant.
4. At or above the owner's **approval threshold**, the vault opens an approval request instead. The owner approves it in the dashboard, and the agent collects the resource with the request id.

The vault has **no admin key**. Nobody — including the Leash team — can move users' funds or change their rules.

## What's in this repo

```
packages/contracts   LeashVault.sol (+ TestUSDC), 26 Hardhat tests, deploy + seed scripts
packages/sdk         @leash/sdk — agent fetch wrapper, seller paywall, x402 facilitator
apps/web             Next.js app: landing, owner dashboard, agent playground, paid demo APIs,
                     hosted facilitator (/api/facilitator), ERC-8004 agent cards
examples/agent       A 40-line CLI agent that pays for APIs with Leash
```

### The contract — `LeashVault`

- `deposit`, `depositFor`, `withdraw` — owner treasury in a stablecoin (6 decimals).
- `registerAgent(agent, policy, payees, name, metadataURI)` — one owner per agent key.
- `updatePolicy`, `setPayees`, `setAgentActive`, `removeAgent`, `setOwnerPaused` (kill switch).
- `pay(intent, signature)` — the only way money leaves on an agent's behalf.
- `approveRequest` / `rejectRequest` — human-in-the-loop for large payments; requests expire after 24 h.
- `checkIntent` — read-only dry run that reverts with the exact reason, used by facilitators so failed payments never cost gas.
- Agents may be EOAs or smart accounts (ERC-1271 via OpenZeppelin `SignatureChecker`).

### The SDK — `@leash/sdk`

**Agent side**

```ts
import { createLeashFetch } from "@leash/sdk";
import { privateKeyToAccount } from "viem/accounts";

const pay = createLeashFetch({ account: privateKeyToAccount(process.env.LEASH_AGENT_KEY!) });
const res = await pay("https://leash.example/api/paid/avax-price"); // pays $0.01 if the rules allow
```

**Seller side** (any framework with web `Request`/`Response`)

```ts
import { withPayment } from "@leash/sdk";

export const GET = withPayment(paywall, { price: "$0.01", description: "Live data" },
  async () => Response.json({ hello: "paid world" }));
```

**Facilitator** — `createFacilitator({ network, vault, publicClient, walletClient, chain })` exposes `verify`, `settle` and `supported`, matching x402's facilitator endpoints.

### The app

- **Dashboard** — connect a wallet, mint test USDC, fund the vault, create agents (keys generated in the browser), set limits and allowed merchants, approve or reject pending payments, pause one agent or all of them, and see every payment, read live from the chain.
- **Playground** — run the public demo agent with no wallet. Call each paid API by hand, or let the Claude-powered agent plan its own purchases. Watch the x402 exchange step by step, with Snowtrace links.
- **Paid demo APIs** (real data): AVAX price ($0.01), Fuji network stats ($0.02), text summarization ($0.05), a premium market report ($1.50 → needs approval), a bulk dataset ($8 → over the cap), and an unvetted vendor ($0.10 → merchant not allowed).
- **ERC-8004 agent cards** at `/api/agent-card/<address>`, registered in the official Identity Registry on Fuji.

### The public demo agent

Its private key is in [`apps/web/lib/demo.ts`](apps/web/lib/demo.ts) **on purpose**. On-chain it can pay only the Leash demo merchant, at most $5 per payment and $25 per day, and anything from $1 up waits for approval. That is the point of Leash: a leaked agent key is a small, bounded problem.

## Run it locally

Requirements: Node 22+, pnpm 10.

```bash
pnpm install
pnpm contracts:test                       # 26 contract tests
pnpm --filter @leash/contracts exec hardhat node   # in another terminal, for the SDK test
pnpm --filter @leash/sdk test             # end-to-end x402 flow on a local chain
```

Run the app against the Fuji deployment:

```bash
cp .env.example apps/web/.env.local       # add a funded relayer key (Fuji AVAX for gas)
pnpm dev                                  # http://localhost:3300
```

Try the CLI agent:

```bash
LEASH_API=http://localhost:3300 pnpm --filter @leash/example-agent start
```

Deploy your own vault:

```bash
DEPLOYER_PRIVATE_KEY=0x… pnpm --filter @leash/contracts deploy:fuji
# set TOKEN_ADDRESS=0x5425890298aed601595a70AB815c96711a31Bc65 to use Circle's Fuji USDC instead of tUSDC
```

## Security notes

- Agents only sign; they never custody funds. A leaked key is capped by its policy and can be paused or removed instantly.
- Intents are EIP-712 typed, bound to vault, chain, merchant, amount and URL, with single-use nonces and an expiry window.
- Policy checks run on-chain on every payment; the facilitator simulates first so refused payments never reach the chain.
- The relayer key only pays gas. The vault has no owner, no upgrade path and no admin functions.
- Reentrancy-guarded; fee-on-transfer tokens are credited by the amount actually received.
- This is a hackathon build on testnet and has not been audited.

## Why Avalanche

Per-request payments only work when settlement is fast and fees are negligible. Avalanche's C-Chain finalizes in about two seconds with sub-cent fees, Circle's USDC is native on it, and the ecosystem is investing directly in agentic payments (x402 and ERC-8004 on Avalanche, Hack2Build: Payments). Leash is one contract per network and can be deployed on any Avalanche L1 that runs the EVM.

## Roadmap

- Native support for Circle USDC on mainnet and the standard x402 `exact` scheme via ERC-1271 vault accounts
- Spending categories and per-merchant budgets
- Reputation feedback to the ERC-8004 Reputation Registry after each paid call
- Notifications (email / Telegram) for approval requests
- An MCP server so any MCP-capable agent can pay through Leash

## License

MIT
