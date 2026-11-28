import { facilitator } from "@/lib/server/leash";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(facilitator().supported());
}
