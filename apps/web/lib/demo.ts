import type { Address, Hex } from "viem";

/**
 * The public demo agent.
 *
 * This private key is published on purpose. Leash exists so that a leaked agent key is
 * not a disaster: on-chain, this agent can only pay the Leash demo merchant, at most
 * $5 per payment and $25 per day, and anything from $1 up needs the owner's approval.
 * It spends worthless test USDC on Fuji. Try to drain it.
 */
export const DEMO_AGENT_PRIVATE_KEY = "0x1edadd59440b3795ea82d12a77a4414e019f3fa5ed9aa44ff2a89aae46a1b6d4" as Hex;
export const DEMO_AGENT_ADDRESS = "0x23560d87d3b2522f21fcbe85BfFF0fC2C341Aa99" as Address;

/** A merchant that is deliberately NOT on the demo agent's allow-list. */
export const UNKNOWN_VENDOR = "0x48edcE8b4fF4D8fE6da4883659ed0C2f42FFe3C4" as Address;

export const DEMO_POLICY = {
  perPaymentLimit: "5",
  dailyLimit: "25",
  approvalThreshold: "1",
} as const;
