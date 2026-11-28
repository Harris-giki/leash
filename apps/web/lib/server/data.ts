import "server-only";
import { formatGwei } from "viem";
import { publicClient } from "./leash";

export async function avaxPrice() {
  try {
    const r = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=avalanche-2&vs_currencies=usd&include_24hr_change=true",
      { next: { revalidate: 60 }, signal: AbortSignal.timeout(4000) },
    );
    const j = (await r.json()) as { "avalanche-2"?: { usd: number; usd_24h_change: number } };
    const p = j["avalanche-2"];
    if (!p) throw new Error("no price");
    return {
      symbol: "AVAX",
      usd: p.usd,
      change24hPct: Number(p.usd_24h_change.toFixed(2)),
      source: "CoinGecko",
      at: new Date().toISOString(),
    };
  } catch {
    return { symbol: "AVAX", usd: null, change24hPct: null, source: "unavailable", at: new Date().toISOString() };
  }
}

export async function fujiNetwork() {
  const [block, gasPrice] = await Promise.all([publicClient.getBlock(), publicClient.getGasPrice()]);
  return {
    network: "Avalanche Fuji C-Chain",
    chainId: 43113,
    latestBlock: Number(block.number),
    blockTime: new Date(Number(block.timestamp) * 1000).toISOString(),
    transactionsInBlock: block.transactions.length,
    baseFeeGwei: block.baseFeePerGas != null ? formatGwei(block.baseFeePerGas) : null,
    gasPriceGwei: formatGwei(gasPrice),
  };
}
