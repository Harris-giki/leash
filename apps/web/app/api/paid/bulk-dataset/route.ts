import { paid, preflight } from "@/lib/server/paid";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const OPTIONS = preflight;

/** Priced above the demo agent's per-payment cap. The vault refuses it. */
export const GET = paid({ price: "$8.00", description: "Bulk historical dataset" }, async () =>
  Response.json({ rows: [], note: "Bulk dataset delivered." }),
);
