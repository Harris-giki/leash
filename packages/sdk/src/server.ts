import type { Address, PublicClient } from "viem";
import { leashVaultAbi } from "./abi.js";
import {
  APPROVAL_HEADER,
  LEASH_SCHEME,
  PAYMENT_HEADER,
  PAYMENT_RESPONSE_HEADER,
  X402_VERSION,
  NETWORKS,
  decodeHeader,
  encodeHeader,
  parseUsd,
  resourceHash,
  VAULT_ERROR_MESSAGES,
  type LeashNetwork,
  type PaymentPayload,
  type PaymentRequiredBody,
  type PaymentRequirements,
  type SettlementResponse,
} from "./core.js";
import type { LeashFacilitator } from "./facilitator.js";

export interface PaywallConfig {
  network: LeashNetwork;
  vault: Address;
  /** Stablecoin the vault pays in. */
  asset: Address;
  /** Where the seller wants to be paid. */
  payTo: Address;
  /**
   * How to settle: a facilitator instance (same process) or the URL of a remote x402
   * facilitator that speaks the `leash` scheme (POST {url}/settle).
   */
  facilitator: LeashFacilitator | string;
  /** Needed to honour owner-approved payments (reads the vault). */
  publicClient?: PublicClient;
  tokenSymbol?: string;
}

export interface PriceOptions {
  /** "$0.05", "0.05" or a bigint in 6-decimal units. */
  price: string | bigint;
  description: string;
  mimeType?: string;
  maxTimeoutSeconds?: number;
  /** Override where this route pays out. */
  payTo?: Address;
}

export type PaywallResult =
  | { ok: true; settlement: SettlementResponse | null; responseHeaders: Record<string, string> }
  | { ok: false; response: Response };

/** Build the x402 offer for a resource. */
export function buildRequirements(cfg: PaywallConfig, resource: string, opts: PriceOptions): PaymentRequirements {
  const amount = typeof opts.price === "bigint" ? opts.price : parseUsd(opts.price);
  return {
    scheme: LEASH_SCHEME,
    network: cfg.network,
    maxAmountRequired: amount.toString(),
    resource,
    description: opts.description,
    mimeType: opts.mimeType ?? "application/json",
    payTo: opts.payTo ?? cfg.payTo,
    maxTimeoutSeconds: opts.maxTimeoutSeconds ?? 120,
    asset: cfg.asset,
    extra: {
      vault: cfg.vault,
      chainId: NETWORKS[cfg.network].chainId,
      domainName: "LeashVault",
      domainVersion: "1",
      tokenSymbol: cfg.tokenSymbol ?? "USDC",
      tokenDecimals: 6,
    },
  };
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "access-control-expose-headers": PAYMENT_RESPONSE_HEADER,
      ...headers,
    },
  });
}

function paymentRequired(requirements: PaymentRequirements, error?: string, extra: Partial<PaymentRequiredBody> = {}) {
  const body: PaymentRequiredBody = { x402Version: X402_VERSION, error, accepts: [requirements], ...extra };
  return json(402, body);
}

async function settleRemote(url: string, payload: PaymentPayload, requirements: PaymentRequirements) {
  const res = await fetch(`${url.replace(/\/$/, "")}/settle`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ x402Version: X402_VERSION, paymentPayload: payload, paymentRequirements: requirements }),
  });
  return (await res.json()) as SettlementResponse;
}

/**
 * Charge for one request. Returns `{ ok: true }` when the request is paid (serve the
 * resource and attach `responseHeaders`), or `{ ok: false, response }` to return as-is.
 *
 * Works with any framework that uses the web `Request` type (Next.js route handlers,
 * Hono, Bun, Deno, Cloudflare Workers).
 */
export async function chargeRequest(
  cfg: PaywallConfig,
  request: Request,
  opts: PriceOptions,
  resourceUrl: string = request.url,
): Promise<PaywallResult> {
  const requirements = buildRequirements(cfg, resourceUrl, opts);

  // An agent whose owner approved a pending payment comes back with the request id.
  const approvalId = request.headers.get(APPROVAL_HEADER);
  if (approvalId) {
    if (!cfg.publicClient) return { ok: false, response: paymentRequired(requirements, "approvals_not_supported") };
    if (!/^\d+$/.test(approvalId)) return { ok: false, response: paymentRequired(requirements, "invalid_approval_id") };
    const r = await cfg.publicClient.readContract({
      address: cfg.vault,
      abi: leashVaultAbi,
      functionName: "getRequest",
      args: [BigInt(approvalId)],
    });
    const covers =
      r.status === 2 &&
      r.payee.toLowerCase() === requirements.payTo.toLowerCase() &&
      r.amount >= BigInt(requirements.maxAmountRequired) &&
      r.resource.toLowerCase() === resourceHash(resourceUrl).toLowerCase();
    if (!covers) {
      const reason = r.status === 1 ? "approval_still_pending" : r.status === 3 ? "approval_rejected" : "approval_does_not_cover_request";
      return { ok: false, response: paymentRequired(requirements, reason) };
    }
    const settlement: SettlementResponse = {
      success: true,
      status: "paid",
      transaction: null,
      network: cfg.network,
      payer: r.agent,
      requestId: approvalId,
    };
    return { ok: true, settlement, responseHeaders: { [PAYMENT_RESPONSE_HEADER]: encodeHeader(settlement) } };
  }

  const header = request.headers.get(PAYMENT_HEADER) ?? request.headers.get("PAYMENT-SIGNATURE");
  if (!header) return { ok: false, response: paymentRequired(requirements, "X-PAYMENT header is required") };

  let payload: PaymentPayload;
  try {
    payload = decodeHeader<PaymentPayload>(header);
  } catch {
    return { ok: false, response: paymentRequired(requirements, "invalid_payment_header") };
  }

  const settlement =
    typeof cfg.facilitator === "string"
      ? await settleRemote(cfg.facilitator, payload, requirements)
      : await cfg.facilitator.settle(payload, requirements);

  const responseHeaders = { [PAYMENT_RESPONSE_HEADER]: encodeHeader(settlement) };
  if (!settlement.success) {
    const reason = settlement.errorReason ?? "payment_failed";
    return {
      ok: false,
      response: json(
        402,
        { x402Version: X402_VERSION, error: reason, message: VAULT_ERROR_MESSAGES[reason] ?? reason, accepts: [requirements] },
        responseHeaders,
      ),
    };
  }
  if (settlement.status === "approval_pending" && settlement.requestId) {
    return {
      ok: false,
      response: json(
        402,
        {
          x402Version: X402_VERSION,
          error: "approval_pending",
          message: "The agent's owner must approve this payment. Retry with the X-LEASH-APPROVAL header once approved.",
          accepts: [requirements],
          approval: { requestId: settlement.requestId, status: "pending", vault: cfg.vault, network: cfg.network },
        },
        responseHeaders,
      ),
    };
  }
  return { ok: true, settlement, responseHeaders };
}

/**
 * Wrap a web-standard route handler so it only runs after payment.
 *
 * ```ts
 * export const GET = withPayment(paywall, { price: "$0.01", description: "AVAX price" },
 *   async () => Response.json({ price: 42 }));
 * ```
 */
export function withPayment<Ctx = unknown>(
  cfg: PaywallConfig | (() => PaywallConfig),
  opts: PriceOptions,
  handler: (req: Request, ctx: Ctx, settlement: SettlementResponse | null) => Promise<Response> | Response,
  resolveResourceUrl?: (req: Request) => string,
) {
  return async (req: Request, ctx?: Ctx): Promise<Response> => {
    const config = typeof cfg === "function" ? cfg() : cfg;
    const result = await chargeRequest(config, req, opts, resolveResourceUrl?.(req));
    if (!result.ok) return result.response;
    const res = await handler(req, ctx as Ctx, result.settlement);
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(result.responseHeaders)) out.headers.set(k, v);
    out.headers.set("access-control-expose-headers", PAYMENT_RESPONSE_HEADER);
    return out;
  };
}
