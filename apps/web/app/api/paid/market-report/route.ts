import { paid, preflight } from "@/lib/server/paid";
import { avaxPrice, fujiNetwork } from "@/lib/server/data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const OPTIONS = preflight;

/** Priced above the demo agent's approval threshold, so its owner has to approve it. */
export const GET = paid({ price: "$1.50", description: "Premium Avalanche market report" }, async () => {
  const [price, net] = await Promise.all([avaxPrice(), fujiNetwork()]);
  const change = price.change24hPct ?? 0;
  const direction = change >= 0 ? "up" : "down";
  const summary =
    price.usd == null
      ? "Price data is unavailable right now; network data is live."
      : "AVAX trades at $" +
        price.usd +
        " (" +
        direction +
        " " +
        Math.abs(change) +
        "% in 24h). Fuji is at block " +
        net.latestBlock +
        " with gas at " +
        net.gasPriceGwei +
        " gwei.";
  return Response.json({
    title: "Avalanche market report",
    generatedAt: new Date().toISOString(),
    price,
    network: net,
    summary,
  });
});
