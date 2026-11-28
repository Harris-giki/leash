import { facilitator } from "@/lib/server/leash";
import { readFacilitatorBody } from "@/lib/server/body";

export const dynamic = "force-dynamic";

/** x402 facilitator: check a `leash` payment against the requirements and the vault rules. */
export async function POST(req: Request) {
  const b = await readFacilitatorBody(req);
  if (!b) return Response.json({ isValid: false, invalidReason: "invalid_request" }, { status: 400 });
  return Response.json(await facilitator().verify(b.payload, b.requirements));
}
