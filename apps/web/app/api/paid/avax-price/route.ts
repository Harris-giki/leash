import { paid, preflight } from "@/lib/server/paid";
import { avaxPrice } from "@/lib/server/data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const OPTIONS = preflight;

export const GET = paid({ price: "$0.01", description: "Live AVAX/USD price" }, async () =>
  Response.json(await avaxPrice()),
);
