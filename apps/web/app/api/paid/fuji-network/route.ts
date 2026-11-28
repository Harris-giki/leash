import { paid, preflight } from "@/lib/server/paid";
import { fujiNetwork } from "@/lib/server/data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const OPTIONS = preflight;

export const GET = paid({ price: "$0.02", description: "Live Avalanche Fuji network stats" }, async () =>
  Response.json(await fujiNetwork()),
);
