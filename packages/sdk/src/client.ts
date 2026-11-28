import type { Address, Hex, LocalAccount } from "viem";
import {
  APPROVAL_HEADER,
  LEASH_SCHEME,
  PAYMENT_HEADER,
  PAYMENT_RESPONSE_HEADER,
  PAYMENT_INTENT_TYPES,
  X402_VERSION,
  decodeHeader,
  encodeHeader,
  resourceHash,
  serializeIntent,
  type PaymentIntent,
  type PaymentPayload,
  type PaymentRequiredBody,
  type PaymentRequirements,
  type SettlementResponse,
} from "./core.js";

export type LeashEvent =
  | { type: "request"; url: string; method: string }
  | { type: "payment_required"; url: string; requirements: PaymentRequirements }
  | { type: "signed"; url: string; intent: PaymentIntent }
  | { type: "paid"; url: string; settlement: SettlementResponse }
  | { type: "approval_pending"; url: string; requestId: string }
  | { type: "refused"; url: string; reason: string; status: number }
  | { type: "response"; url: string; status: number };

export interface LeashFetchOptions {
  /** The agent's signing key. It never holds funds; it only authorizes payments from the owner's vault. */
  account: LocalAccount;
  /** Client-side guard: never sign a single payment above this amount (6-decimal units). */
  maxPaymentPerRequest?: bigint;
  /** Only pay these merchants. The vault enforces its own allow-list as well. */
  allowedPayees?: Address[];
  /** Underlying fetch (defaults to globalThis.fetch). */
  fetch?: typeof fetch;
  onEvent?: (e: LeashEvent) => void;
}

export class LeashPaymentError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "LeashPaymentError";
  }
}

const randomNonce = (): Hex => {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}` as Hex;
};

/** Sign a LeashVault payment intent with the agent key. */
export async function signPaymentIntent(
  account: LocalAccount,
  req: Pick<PaymentRequirements, "payTo" | "maxAmountRequired" | "resource" | "maxTimeoutSeconds" | "extra">,
): Promise<{ intent: PaymentIntent; signature: Hex }> {
  const now = BigInt(Math.floor(Date.now() / 1000));
  const intent: PaymentIntent = {
    agent: account.address,
    payee: req.payTo,
    amount: BigInt(req.maxAmountRequired),
    nonce: randomNonce(),
    validAfter: 0n,
    validBefore: now + BigInt(Math.max(30, req.maxTimeoutSeconds)),
    resource: resourceHash(req.resource),
  };
  const signature = await account.signTypedData({
    domain: {
      name: req.extra.domainName,
      version: req.extra.domainVersion,
      chainId: req.extra.chainId,
      verifyingContract: req.extra.vault,
    },
    types: PAYMENT_INTENT_TYPES,
    primaryType: "PaymentIntent",
    message: intent,
  });
  return { intent, signature };
}

/**
 * A drop-in `fetch` for AI agents. When a server answers 402 Payment Required with a
 * `leash` x402 offer, it signs a payment intent and retries with the X-PAYMENT header.
 * The owner's on-chain policy decides whether the payment goes through.
 */
export function createLeashFetch(opts: LeashFetchOptions): typeof fetch {
  const baseFetch = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const emit = (e: LeashEvent) => opts.onEvent?.(e);

  return async function leashFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const method = init?.method ?? (input instanceof Request ? input.method : "GET");
    emit({ type: "request", url, method });

    const first = await baseFetch(input, init);
    if (first.status !== 402) {
      emit({ type: "response", url, status: first.status });
      return first;
    }

    const body = (await first.clone().json().catch(() => null)) as PaymentRequiredBody | null;
    const offer = body?.accepts?.find((a) => a.scheme === LEASH_SCHEME);
    if (!offer) {
      emit({ type: "refused", url, reason: "Server does not accept Leash payments", status: 402 });
      return first;
    }
    emit({ type: "payment_required", url, requirements: offer });

    const amount = BigInt(offer.maxAmountRequired);
    if (opts.maxPaymentPerRequest !== undefined && amount > opts.maxPaymentPerRequest) {
      const reason = `Price ${amount} is above this agent's client-side cap`;
      emit({ type: "refused", url, reason, status: 402 });
      throw new LeashPaymentError(reason, 402, body);
    }
    if (opts.allowedPayees && !opts.allowedPayees.some((p) => p.toLowerCase() === offer.payTo.toLowerCase())) {
      const reason = `Merchant ${offer.payTo} is not on this agent's allowed list`;
      emit({ type: "refused", url, reason, status: 402 });
      throw new LeashPaymentError(reason, 402, body);
    }

    const { intent, signature } = await signPaymentIntent(opts.account, offer);
    emit({ type: "signed", url, intent });

    const payment: PaymentPayload = {
      x402Version: X402_VERSION,
      scheme: LEASH_SCHEME,
      network: offer.network,
      payload: { intent: serializeIntent(intent), signature },
    };
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set(PAYMENT_HEADER, encodeHeader(payment));

    const retry = await baseFetch(input instanceof Request ? new Request(input, { headers }) : input, {
      ...init,
      headers,
    });

    const settlementHeader = retry.headers.get(PAYMENT_RESPONSE_HEADER);
    const settlement = settlementHeader ? decodeHeader<SettlementResponse>(settlementHeader) : null;

    if (retry.status === 402) {
      const retryBody = (await retry.clone().json().catch(() => null)) as PaymentRequiredBody | null;
      if (retryBody?.approval?.requestId) {
        emit({ type: "approval_pending", url, requestId: retryBody.approval.requestId });
      } else {
        emit({ type: "refused", url, reason: retryBody?.error ?? "Payment refused", status: 402 });
      }
      return retry;
    }
    if (settlement?.success) emit({ type: "paid", url, settlement });
    emit({ type: "response", url, status: retry.status });
    return retry;
  };
}

/**
 * After the owner approves a pending payment in the dashboard, fetch the resource again
 * with the approval id. The server checks on-chain that the approved payment covers it.
 */
export function redeemApproval(
  url: string,
  requestId: string,
  init: RequestInit = {},
  baseFetch: typeof fetch = globalThis.fetch.bind(globalThis),
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set(APPROVAL_HEADER, requestId);
  return baseFetch(url, { ...init, headers });
}

/** Read the settlement details a Leash-paid response carries. */
export function getSettlement(res: Response): SettlementResponse | null {
  const h = res.headers.get(PAYMENT_RESPONSE_HEADER);
  return h ? decodeHeader<SettlementResponse>(h) : null;
}
