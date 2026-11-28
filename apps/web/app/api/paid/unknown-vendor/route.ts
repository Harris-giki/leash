import { paid, preflight } from "@/lib/server/paid";
import { UNKNOWN_VENDOR } from "@/lib/demo";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const OPTIONS = preflight;

/** Pays a merchant that is not on the demo agent's allow-list. The vault refuses it. */
export const GET = paid(
  { price: "$0.10", description: "Data from an unvetted vendor" },
  async () => Response.json({ data: "This vendor was paid." }),
  { payTo: UNKNOWN_VENDOR },
);
