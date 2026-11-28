import { config, isDeployed } from "@/lib/config";

export const dynamic = "force-dynamic";

/**
 * Raw LeashVault logs from the Snowtrace (Routescan) indexer. The public Fuji RPC caps
 * eth_getLogs at 100 blocks, so history comes from the indexer and the browser only
 * reads the newest blocks from the RPC itself.
 */
const API = "https://api.routescan.io/v2/network/testnet/evm/43113/etherscan/api";

interface RawLog {
  topics: string[];
  data: string;
  blockNumber: string;
  transactionHash: string;
  logIndex: string;
}

let cache: { at: number; body: { logs: RawLog[]; indexedTo: number } } | null = null;

export async function GET() {
  if (!isDeployed) return Response.json({ logs: [], indexedTo: 0 });
  if (cache && Date.now() - cache.at < 5000) return Response.json(cache.body);

  const logs: RawLog[] = [];
  for (let page = 1; page <= 10; page++) {
    const url = `${API}?module=logs&action=getLogs&address=${config.vault}&fromBlock=${config.deployBlock}&toBlock=latest&page=${page}&offset=1000`;
    const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (!r?.ok) break;
    const j = (await r.json().catch(() => null)) as { result?: RawLog[] | string } | null;
    if (!j || !Array.isArray(j.result) || j.result.length === 0) break;
    for (const l of j.result) {
      logs.push({ topics: l.topics, data: l.data, blockNumber: l.blockNumber, transactionHash: l.transactionHash, logIndex: l.logIndex });
    }
    if (j.result.length < 1000) break;
  }
  const indexedTo = logs.reduce((m, l) => Math.max(m, parseInt(l.blockNumber, 16)), Number(config.deployBlock));
  const body = { logs, indexedTo };
  cache = { at: Date.now(), body };
  return Response.json(body, { headers: { "cache-control": "public, max-age=5" } });
}
