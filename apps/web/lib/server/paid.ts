import "server-only";
import { withPayment, type PriceOptions, type SettlementResponse } from "@leash/sdk";
import { paywall } from "./leash";
import { cors } from "./body";

/** Wrap a route so it only runs after a Leash x402 payment, with CORS for browser agents. */
export function paid(
  opts: PriceOptions,
  handler: (req: Request, settlement: SettlementResponse | null) => Promise<Response> | Response,
  override?: Partial<ReturnType<typeof paywall>>,
) {
  const inner = withPayment(() => ({ ...paywall(), ...override }), opts, (req, _ctx, s) => handler(req, s));
  return async (req: Request) => {
    const res = await inner(req, undefined);
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    return res;
  };
}

export const preflight = () => new Response(null, { status: 204, headers: cors });
