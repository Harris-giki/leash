# Leash — Team1 Pakistan Basecamp Hackathon submission

**One line:** Spending rules for AI agents — on-chain budgets, merchant allow-lists and human approvals, paid per request over x402 on Avalanche.

**Tracks:** AI & Blockchain (primary), Tooling, DeFi

## Links

- Live app: https://leash-pi.vercel.app
- Repository: https://github.com/Harris-giki/leash
- LeashVault (Fuji): https://testnet.snowtrace.io/address/0x03fAE2A9e995886de4292CB8de6A85671855034c
- Test stablecoin tUSDC (Fuji): https://testnet.snowtrace.io/address/0x1fF67f5527a8401e7b24DfB0D65cadE61c105604
- ERC-8004 Identity Registry (Fuji): https://testnet.snowtrace.io/address/0x8004A818BFB912233c491871b3d84c89A494BD9e

## Problem

AI agents are starting to pay for things on their own: data, inference, API calls, bookings. There is no safe way to give them money. Handing an agent a card or a funded wallet means one bug, prompt injection or leaked key can drain it. Approving every payment by hand defeats the point of an agent. A prompt is not a spending limit.

## Solution

Leash puts the limits on-chain, where the agent can't argue with them.

- Owners deposit stablecoins into **LeashVault** and register each agent's key with a policy: per-payment cap, daily budget, allowed merchants, and an approval threshold.
- Agents never hold funds. They sign an **EIP-712 payment intent** for each request.
- APIs charge over **x402** (HTTP 402 Payment Required). Leash defines the `leash` scheme and ships a facilitator that checks the intent against the vault and settles it on Avalanche in about two seconds.
- Payments above the threshold become **approval requests** the owner approves from the dashboard.
- Every agent can register an **ERC-8004** identity; its agent card shows its live policy.

## What we built (all working on Fuji)

1. `LeashVault.sol` — treasury, per-agent policies, allow-lists, approvals, kill switch, ERC-1271 support, no admin key. 26 unit tests.
2. `@leash/sdk` — `createLeashFetch` for agents, `withPayment` for sellers, `createFacilitator` for x402 settlement. End-to-end test on a local chain.
3. Web app — landing page with live on-chain stats, owner dashboard, agent playground, six paid demo APIs with real data, hosted facilitator, ERC-8004 agent cards.
4. A public demo agent whose key is published on purpose, capped at $25/day to one merchant: "try to drain it."
5. A CLI example agent.

## How it maps to the judging criteria

| Criterion | Weight | Leash |
|---|---|---|
| Technical execution | 40% | Deployed and verified contract on Fuji; full x402 request → 402 → signed intent → on-chain settlement → 200 loop running live; approval flow; tests for contract and SDK; production web app. |
| Innovation | 20% | Policy enforcement lives in the vault, not the agent: a leaked key is a bounded problem. Combines x402 with on-chain human approval and ERC-8004 identity. |
| Ecosystem impact | 20% | Uses Avalanche's stated priorities (x402 and ERC-8004 on Avalanche, fast finality, native USDC). Open-source SDK and facilitator any Avalanche builder can use to sell APIs to agents; one contract per chain, deployable on any EVM Avalanche L1. |
| Real-world problem | 20% | Every company deploying agents faces "how do we let it spend safely?". Leash answers it with familiar controls: budgets, approved vendors, sign-off above a limit. |

## 3-minute demo script

1. **Problem (20 s).** "Agents can buy now. Would you give one your card?"
2. **Playground (60 s).** Open the playground → *Run every API once*. Show: price and network stats paid on-chain (click a Snowtrace link); the $1.50 report waits for approval; the $8 dataset is refused (over the cap); the unvetted vendor is refused (not allowed). Approve the report as owner → the agent receives it.
3. **The key is public (20 s).** Point at `apps/web/lib/demo.ts`. "Anyone can use this key. Here's the most it can ever do."
4. **Dashboard (50 s).** Connect a wallet, mint test USDC, deposit, create an agent with limits, show the ERC-8004 registration, hit *Pause all agents*, re-run a call to show it refused.
5. **Developer story (20 s).** Two lines for agents, one wrapper for sellers. Avalanche: two-second finality makes per-request payments real.
6. **Close (10 s).** "Give your AI agent a budget, not your card."

## Team

Muhammad Haris — GIKI (Topi, Pakistan)
