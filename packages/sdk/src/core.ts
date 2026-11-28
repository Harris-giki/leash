import { keccak256, toBytes, type Address, type Hex } from "viem";

/** x402 scheme name for payments settled through a LeashVault. */
export const LEASH_SCHEME = "leash" as const;
export const X402_VERSION = 1 as const;

export const PAYMENT_HEADER = "X-PAYMENT";
export const PAYMENT_RESPONSE_HEADER = "X-PAYMENT-RESPONSE";
/** Header an agent sends to collect a resource after its owner approved the payment. */
export const APPROVAL_HEADER = "X-LEASH-APPROVAL";

export type LeashNetwork = "avalanche-fuji" | "avalanche";

export const NETWORKS: Record<LeashNetwork, { chainId: number; caip2: string; rpcUrl: string; explorer: string }> = {
  "avalanche-fuji": {
    chainId: 43113,
    caip2: "eip155:43113",
    rpcUrl: "https://api.avax-test.network/ext/bc/C/rpc",
    explorer: "https://testnet.snowtrace.io",
  },
  avalanche: {
    chainId: 43114,
    caip2: "eip155:43114",
    rpcUrl: "https://api.avax.network/ext/bc/C/rpc",
    explorer: "https://snowtrace.io",
  },
};

export const PAYMENT_INTENT_TYPES = {
  PaymentIntent: [
    { name: "agent", type: "address" },
    { name: "payee", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "nonce", type: "bytes32" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "resource", type: "bytes32" },
  ],
} as const;

export interface PaymentIntent {
  agent: Address;
  payee: Address;
  amount: bigint;
  nonce: Hex;
  validAfter: bigint;
  validBefore: bigint;
  resource: Hex;
}

/** One entry of the `accepts` array in an x402 402 response. */
export interface PaymentRequirements {
  scheme: typeof LEASH_SCHEME;
  network: LeashNetwork;
  /** Price in the token's smallest unit (USDC has 6 decimals), as a decimal string. */
  maxAmountRequired: string;
  resource: string;
  description: string;
  mimeType: string;
  payTo: Address;
  maxTimeoutSeconds: number;
  /** Stablecoin the vault pays out. */
  asset: Address;
  extra: {
    vault: Address;
    chainId: number;
    domainName: "LeashVault";
    domainVersion: "1";
    tokenSymbol?: string;
    tokenDecimals?: number;
  };
}

export interface PaymentRequiredBody {
  x402Version: typeof X402_VERSION;
  error?: string;
  accepts: PaymentRequirements[];
  /** Set when a payment was accepted but is waiting for the owner's approval. */
  approval?: { requestId: string; status: "pending"; vault: Address; network: LeashNetwork };
}

/** Wire form of an intent: bigints as decimal strings so it survives JSON. */
export interface SerializedIntent {
  agent: Address;
  payee: Address;
  amount: string;
  nonce: Hex;
  validAfter: string;
  validBefore: string;
  resource: Hex;
}

export interface PaymentPayload {
  x402Version: typeof X402_VERSION;
  scheme: typeof LEASH_SCHEME;
  network: LeashNetwork;
  payload: { intent: SerializedIntent; signature: Hex };
}

export interface SettlementResponse {
  success: boolean;
  /** "paid" when funds moved now, "approval_pending" when the owner must approve. */
  status: "paid" | "approval_pending";
  transaction: Hex | null;
  network: LeashNetwork;
  payer: Address;
  requestId?: string;
  errorReason?: string;
}

export interface VerifyResponse {
  isValid: boolean;
  invalidReason?: string;
  payer?: Address;
  needsApproval?: boolean;
}

export const resourceHash = (resource: string): Hex => keccak256(toBytes(resource));

export function serializeIntent(i: PaymentIntent): SerializedIntent {
  return {
    ...i,
    amount: i.amount.toString(),
    validAfter: i.validAfter.toString(),
    validBefore: i.validBefore.toString(),
  };
}

export function deserializeIntent(i: SerializedIntent): PaymentIntent {
  return {
    agent: i.agent,
    payee: i.payee,
    amount: BigInt(i.amount),
    nonce: i.nonce,
    validAfter: BigInt(i.validAfter),
    validBefore: BigInt(i.validBefore),
    resource: i.resource,
  };
}

const b64 = {
  encode(s: string): string {
    if (typeof Buffer !== "undefined") return Buffer.from(s, "utf8").toString("base64");
    return btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  },
  decode(s: string): string {
    if (typeof Buffer !== "undefined") return Buffer.from(s, "base64").toString("utf8");
    return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
  },
};

export const encodeHeader = (value: unknown): string => b64.encode(JSON.stringify(value));
export function decodeHeader<T>(value: string): T {
  return JSON.parse(b64.decode(value)) as T;
}

/** Format a 6-decimal stablecoin amount for people: 1500000n -> "1.50". */
export function formatUsd(amount: bigint | string, decimals = 6): string {
  const v = typeof amount === "string" ? BigInt(amount) : amount;
  const base = 10n ** BigInt(decimals);
  const whole = v / base;
  const frac = (v % base).toString().padStart(decimals, "0");
  const trimmed = frac.replace(/0+$/, "");
  const shown = trimmed.length < 2 ? frac.slice(0, 2) : trimmed;
  return `${whole}.${shown}`;
}

/** Parse "$0.05" or "0.05" into 6-decimal units. */
export function parseUsd(value: string | number, decimals = 6): bigint {
  const s = String(value).replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error(`Invalid amount: ${value}`);
  const [w, f = ""] = s.split(".");
  if (f.length > decimals) throw new Error(`Too many decimals in ${value}`);
  return BigInt(w) * 10n ** BigInt(decimals) + BigInt(f.padEnd(decimals, "0") || "0");
}

/** Human-readable explanations for LeashVault custom errors. */
export const VAULT_ERROR_MESSAGES: Record<string, string> = {
  ExceedsPerPaymentLimit: "This payment is larger than the agent's per-payment limit.",
  ExceedsDailyLimit: "This payment would go over the agent's daily budget.",
  PayeeNotAllowed: "This merchant is not on the agent's allowed list.",
  AgentInactive: "The owner has paused this agent.",
  OwnerIsPaused: "The owner has paused all of their agents.",
  UnknownAgent: "This agent key is not registered with Leash.",
  InsufficientBalance: "The owner's vault balance is too low.",
  InvalidSignature: "The payment signature is not valid for this agent.",
  NonceAlreadyUsed: "This payment was already used.",
  IntentExpired: "This payment authorization has expired.",
  IntentNotYetValid: "This payment authorization is not valid yet.",
  ZeroAmount: "The payment amount is zero.",
};
