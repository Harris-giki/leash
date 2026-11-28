import { facilitator } from "@/lib/server/leash";
import { readFacilitatorBody } from "@/lib/server/body";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** x402 facilitator: submit a `leash` payment on-chain (the relayer pays gas). */
export async function POST(req: Request) {
  const b = await readFacilitatorBody(req);
  if (!b) return Response.json({ success: false, errorReason: "invalid_request" }, { status: 400 });
  return Response.json(await facilitator().settle(b.payload, b.requirements));
}
