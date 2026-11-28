export const dynamic = "force-dynamic";

/**
 * Same-origin JSON-RPC proxy for the browser. The public Fuji endpoint sometimes answers
 * without CORS headers when it rate-limits, which browsers then block. Reads go through
 * here instead, with a fallback node. Only read methods are allowed.
 */
const UPSTREAMS = [
  process.env.FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc",
  "https://avalanche-fuji-c-chain-rpc.publicnode.com",
];

const ALLOWED = new Set([
  "eth_chainId",
  "net_version",
  "eth_blockNumber",
  "eth_call",
  "eth_getLogs",
  "eth_getBlockByNumber",
  "eth_getBlockByHash",
  "eth_getTransactionReceipt",
  "eth_getTransactionByHash",
  "eth_getBalance",
  "eth_getCode",
  "eth_getTransactionCount",
  "eth_gasPrice",
  "eth_maxPriorityFeePerGas",
  "eth_feeHistory",
  "eth_estimateGas",
]);

type RpcReq = { jsonrpc: "2.0"; id: number | string; method: string; params?: unknown[] };

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as RpcReq | RpcReq[] | null;
  const calls = Array.isArray(body) ? body : body ? [body] : [];
  if (calls.length === 0 || calls.length > 50) {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } }, { status: 400 });
  }
  const blocked = calls.find((c) => !ALLOWED.has(c?.method));
  if (blocked) {
    return Response.json(
      { jsonrpc: "2.0", id: blocked?.id ?? null, error: { code: -32601, message: `Method not allowed: ${blocked?.method}` } },
      { status: 403 },
    );
  }

  for (const url of UPSTREAMS) {
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      });
      if (!r.ok) continue;
      return new Response(await r.text(), { headers: { "content-type": "application/json" } });
    } catch {
      /* try the next upstream */
    }
  }
  return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32603, message: "Upstream unavailable" } }, { status: 502 });
}
