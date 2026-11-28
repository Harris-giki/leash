import { createWalletClient, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { explainVaultError, leashVaultAbi } from "@leash/sdk";
import { config } from "@/lib/config";
import { DEMO_AGENT_ADDRESS } from "@/lib/demo";
import { publicClient } from "@/lib/server/leash";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Lets visitors play the demo agent's owner and approve or reject its pending payments.
 * Only requests made by the public demo agent can be resolved here; real owners approve
 * from their own wallet in the dashboard.
 */
export async function POST(req: Request) {
  const key = process.env.DEMO_OWNER_PRIVATE_KEY as Hex | undefined;
  if (!key) return Response.json({ error: "The demo owner is not configured" }, { status: 501 });
  const body = (await req.json().catch(() => null)) as { requestId?: string; approve?: boolean } | null;
  if (!body?.requestId || !/^\d+$/.test(body.requestId)) {
    return Response.json({ error: "requestId is required" }, { status: 400 });
  }
  const id = BigInt(body.requestId);
  const r = await publicClient.readContract({ address: config.vault, abi: leashVaultAbi, functionName: "getRequest", args: [id] });
  if (r.agent.toLowerCase() !== DEMO_AGENT_ADDRESS.toLowerCase()) {
    return Response.json({ error: "Only the demo agent's requests can be resolved here" }, { status: 403 });
  }
  if (r.status !== 1) return Response.json({ error: "This request is no longer pending" }, { status: 409 });

  const wallet = createWalletClient({ account: privateKeyToAccount(key), chain: config.chain, transport: http(config.rpcUrl) });
  try {
    const hash = await wallet.writeContract({
      address: config.vault,
      abi: leashVaultAbi,
      functionName: body.approve === false ? "rejectRequest" : "approveRequest",
      args: [id],
    });
    await publicClient.waitForTransactionReceipt({ hash, timeout: 60_000 });
    return Response.json({ ok: true, transaction: hash, approved: body.approve !== false });
  } catch (err) {
    return Response.json({ error: explainVaultError(err) }, { status: 400 });
  }
}
