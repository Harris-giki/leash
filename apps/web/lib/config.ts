import type { Address } from "viem";
import { avalancheFuji } from "viem/chains";
import deployment from "./deployment.json";

/** Public, non-secret configuration. Env vars override the committed deployment file. */
export const config = {
  chain: avalancheFuji,
  network: "avalanche-fuji" as const,
  rpcUrl: process.env.NEXT_PUBLIC_FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc",
  /** Browser reads go through our same-origin proxy (the public RPC can drop CORS headers). */
  browserRpcUrl: "/api/rpc",
  explorer: "https://testnet.snowtrace.io",
  vault: (process.env.NEXT_PUBLIC_LEASH_VAULT || deployment.vault) as Address,
  token: (process.env.NEXT_PUBLIC_LEASH_TOKEN || deployment.token) as Address,
  tokenSymbol: deployment.tokenKind === "TestUSDC" ? "tUSDC" : "USDC",
  deployBlock: BigInt(process.env.NEXT_PUBLIC_LEASH_DEPLOY_BLOCK || deployment.deployBlock),
  merchant: (process.env.NEXT_PUBLIC_LEASH_MERCHANT || deployment.merchant) as Address,
  identityRegistry: deployment.identityRegistry as Address,
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "",
};

export const isDeployed = config.vault !== "0x0000000000000000000000000000000000000000";

export const explorerTx = (hash: string) => `${config.explorer}/tx/${hash}`;
export const explorerAddress = (a: string) => `${config.explorer}/address/${a}`;
export const shortAddr = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");
