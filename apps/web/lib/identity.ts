"use client";

import type { Address } from "viem";
import { config } from "./config";
import type { useTx } from "./tx";

/** Minimal ERC-8004 IdentityRegistry ABI (register with a registration-file URI). */
export const identityRegistryAbi = [
  {
    type: "function",
    name: "register",
    stateMutability: "nonpayable",
    inputs: [{ name: "agentURI", type: "string" }],
    outputs: [{ name: "agentId", type: "uint256" }],
  },
  {
    type: "event",
    name: "Transfer",
    inputs: [
      { name: "from", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "tokenId", type: "uint256", indexed: true },
    ],
  },
] as const;

export function agentCardUrl(agent: Address, name: string) {
  const origin = config.siteUrl || (typeof window !== "undefined" ? window.location.origin : "");
  return `${origin}/api/agent-card/${agent}?name=${encodeURIComponent(name.slice(0, 80))}`;
}

/** Register the agent in the ERC-8004 Identity Registry on Fuji. The owner's wallet holds the identity NFT. */
export function registerIdentity(run: ReturnType<typeof useTx>["run"], agent: Address, name: string) {
  return run(
    "Registering the agent's ERC-8004 identity",
    {
      address: config.identityRegistry,
      abi: identityRegistryAbi,
      functionName: "register",
      args: [agentCardUrl(agent, name)],
    },
    "Identity registered",
  );
}
