import "server-only";
import { createPublicClient, createWalletClient, fallback, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { createFacilitator, type PaywallConfig } from "@leash/sdk";
import { config } from "../config";

export const publicClient = createPublicClient({
  chain: config.chain,
  transport: fallback([http(process.env.FUJI_RPC_URL || config.rpcUrl), http("https://avalanche-fuji-c-chain-rpc.publicnode.com")]),
});

let cached: ReturnType<typeof createFacilitator> | null = null;

/** The hosted facilitator. Its relayer key only pays gas; it cannot move user funds. */
export function facilitator() {
  if (cached) return cached;
  const key = process.env.RELAYER_PRIVATE_KEY as Hex | undefined;
  if (!key) throw new Error("RELAYER_PRIVATE_KEY is not set");
  const walletClient = createWalletClient({
    account: privateKeyToAccount(key),
    chain: config.chain,
    transport: http(process.env.FUJI_RPC_URL || config.rpcUrl),
  });
  cached = createFacilitator({ network: config.network, vault: config.vault, publicClient, walletClient, chain: config.chain });
  return cached;
}

export function paywall(): PaywallConfig {
  return {
    network: config.network,
    vault: config.vault,
    asset: config.token,
    payTo: config.merchant,
    facilitator: facilitator(),
    publicClient,
    tokenSymbol: config.tokenSymbol,
  };
}

export const hasRelayer = () => Boolean(process.env.RELAYER_PRIVATE_KEY);
