import { isAddress, type Address } from "viem";
import { formatUsd, leashVaultAbi } from "@leash/sdk";
import { config } from "@/lib/config";
import { publicClient } from "@/lib/server/leash";
import { cors } from "@/lib/server/body";

export const dynamic = "force-dynamic";

/**
 * ERC-8004 agent registration file. Owners register this URL as the agent's `agentURI`
 * in the Identity Registry, so anyone can discover the agent and read its live spending
 * policy straight from LeashVault.
 */
export async function GET(req: Request, ctx: { params: Promise<{ address: string }> }) {
  const { address } = await ctx.params;
  if (!isAddress(address)) return Response.json({ error: "Not an address" }, { status: 400, headers: cors });
  const agent = address as Address;
  const url = new URL(req.url);
  const agentId = url.searchParams.get("agentId");
  const name = url.searchParams.get("name")?.slice(0, 80) || "Leash agent";

  const policy = await publicClient.readContract({
    address: config.vault,
    abi: leashVaultAbi,
    functionName: "getPolicy",
    args: [agent],
  });
  const registered = policy.owner !== "0x0000000000000000000000000000000000000000";

  const card = {
    type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
    name,
    description:
      "An AI agent whose spending is governed by a Leash policy on Avalanche. It pays per request over x402 from its owner's vault, inside on-chain limits.",
    image: `${url.origin}/icon.svg`,
    services: [{ name: "agentWallet", endpoint: `eip155:${config.chain.id}:${agent}` }],
    x402Support: true,
    active: registered && policy.active,
    registrations: agentId
      ? [{ agentId: Number(agentId), agentRegistry: `eip155:${config.chain.id}:${config.identityRegistry}` }]
      : [],
    supportedTrust: ["reputation"],
    leash: registered
      ? {
          vault: `eip155:${config.chain.id}:${config.vault}`,
          owner: policy.owner,
          active: policy.active,
          perPaymentLimitUsd: formatUsd(policy.perPaymentLimit),
          dailyLimitUsd: formatUsd(policy.dailyLimit),
          approvalThresholdUsd: policy.approvalThreshold === 0n ? null : formatUsd(policy.approvalThreshold),
          restrictPayees: policy.restrictPayees,
        }
      : null,
  };
  return Response.json(card, { headers: { ...cors, "cache-control": "public, max-age=30" } });
}
