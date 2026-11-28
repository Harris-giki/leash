/**
 * End-to-end: a local Hardhat chain, a real LeashVault, a seller route behind the
 * paywall, the facilitator settling on-chain, and an agent paying with createLeashFetch.
 * Start a node first: `pnpm --filter @leash/contracts exec hardhat node`.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createPublicClient, createWalletClient, http, parseUnits, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { hardhat } from "viem/chains";
import { readFileSync } from "node:fs";
import { leashVaultAbi, testUsdcAbi } from "../src/abi.js";
import { createLeashFetch, redeemApproval, getSettlement, type LeashEvent } from "../src/client.js";
import { createFacilitator } from "../src/facilitator.js";
import { withPayment, type PaywallConfig } from "../src/server.js";

const RPC = process.env.E2E_RPC ?? "http://127.0.0.1:8545";
// Hardhat's well-known dev account #0 (a public test key, never used on real networks)
// and a throwaway relayer that the test funds itself.
const OWNER_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" as Hex;
const RELAYER_KEY = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f3603b6b78690d" as Hex;

const usdc = (n: string) => parseUnits(n, 6);
const artifact = (p: string) => JSON.parse(readFileSync(new URL(`../../contracts/artifacts/contracts/${p}`, import.meta.url), "utf8"));

const owner = privateKeyToAccount(OWNER_KEY);
const relayer = privateKeyToAccount(RELAYER_KEY);
const agent = privateKeyToAccount(generatePrivateKey());
const merchant = privateKeyToAccount(generatePrivateKey()).address;
const stranger = privateKeyToAccount(generatePrivateKey()).address;

const publicClient = createPublicClient({ chain: hardhat, transport: http(RPC) });
const ownerWallet = createWalletClient({ account: owner, chain: hardhat, transport: http(RPC) });
const relayerWallet = createWalletClient({ account: relayer, chain: hardhat, transport: http(RPC) });

let vault: Address;
let token: Address;
let paywall: PaywallConfig;

async function deploy(path: string, args: unknown[] = []) {
  const a = artifact(path);
  const hash = await ownerWallet.deployContract({ abi: a.abi, bytecode: a.bytecode, args });
  const r = await publicClient.waitForTransactionReceipt({ hash });
  return r.contractAddress!;
}
async function send(fn: () => Promise<Hex>) {
  await publicClient.waitForTransactionReceipt({ hash: await fn() });
}

// A tiny in-process "HTTP" layer: the agent's fetch calls these route handlers directly.
const routes: Record<string, (req: Request) => Promise<Response>> = {};
const localFetch: typeof fetch = async (input, init) => {
  const req = new Request(input as RequestInfo, init);
  const handler = routes[new URL(req.url).pathname];
  return handler ? handler(req) : new Response("not found", { status: 404 });
};

beforeAll(async () => {
  await send(() => ownerWallet.sendTransaction({ to: relayer.address, value: 10n ** 18n }));
  token = await deploy("test/TestUSDC.sol/TestUSDC.json");
  vault = await deploy("LeashVault.sol/LeashVault.json", [token]);

  await send(() => ownerWallet.writeContract({ address: token, abi: testUsdcAbi, functionName: "mint", args: [owner.address, usdc("1000")] }));
  await send(() => ownerWallet.writeContract({ address: token, abi: testUsdcAbi, functionName: "approve", args: [vault, usdc("1000")] }));
  await send(() => ownerWallet.writeContract({ address: vault, abi: leashVaultAbi, functionName: "deposit", args: [usdc("100")] }));
  await send(() =>
    ownerWallet.writeContract({
      address: vault,
      abi: leashVaultAbi,
      functionName: "registerAgent",
      args: [agent.address, { perPaymentLimit: usdc("5"), dailyLimit: usdc("10"), approvalThreshold: usdc("2"), restrictPayees: true }, [merchant], "e2e agent", ""],
    }),
  );

  const facilitator = createFacilitator({ network: "avalanche-fuji", vault, publicClient, walletClient: relayerWallet, chain: hardhat });
  // The facilitator signs for chainId 31337 here; the paywall advertises the same.
  paywall = { network: "avalanche-fuji", vault, asset: token, payTo: merchant, facilitator, publicClient };
  const local = () => ({ ...paywall });

  const fix = (cfg: PaywallConfig) => cfg;
  routes["/price"] = withPayment(local, { price: "$0.25", description: "price" }, async () => Response.json({ avax: 42 }));
  routes["/report"] = withPayment(local, { price: "$3", description: "premium report" }, async () => Response.json({ report: "deep" }));
  routes["/huge"] = withPayment(local, { price: "$9", description: "too big" }, async () => Response.json({}));
  routes["/elsewhere"] = withPayment(() => ({ ...paywall, payTo: stranger }), { price: "$0.10", description: "unknown merchant" }, async () => Response.json({}));
  void fix;
});

// Hardhat's chain id differs from Fuji's, so point the advertised chainId at the local chain.
const chainFix: typeof fetch = async (input, init) => {
  const res = await localFetch(input, init);
  if (res.status !== 402) return res;
  const body = await res.clone().json();
  for (const a of body.accepts ?? []) a.extra.chainId = hardhat.id;
  return new Response(JSON.stringify(body), { status: 402, headers: res.headers });
};

describe("Leash end to end", () => {
  const events: LeashEvent[] = [];
  const pay = () => createLeashFetch({ account: agent, fetch: chainFix, onEvent: (e) => events.push(e) });

  it("pays for a resource inside the policy and the merchant receives funds", async () => {
    const res = await pay()("http://api.test/price");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ avax: 42 });
    const s = getSettlement(res);
    expect(s?.success).toBe(true);
    expect(s?.transaction).toMatch(/^0x/);
    const bal = await publicClient.readContract({ address: token, abi: testUsdcAbi, functionName: "balanceOf", args: [merchant] });
    expect(bal).toBe(usdc("0.25"));
    expect(events.map((e) => e.type)).toEqual(["request", "payment_required", "signed", "paid", "response"]);
  });

  it("blocks a payment above the per-payment cap", async () => {
    const res = await pay()("http://api.test/huge");
    expect(res.status).toBe(402);
    expect((await res.json()).error).toBe("ExceedsPerPaymentLimit");
  });

  it("blocks a merchant that is not allow-listed", async () => {
    const res = await pay()("http://api.test/elsewhere");
    expect(res.status).toBe(402);
    expect((await res.json()).error).toBe("PayeeNotAllowed");
  });

  it("asks the owner to approve large payments, then serves the resource", async () => {
    const res = await pay()("http://api.test/report");
    expect(res.status).toBe(402);
    const body = await res.json();
    expect(body.error).toBe("approval_pending");
    const id = body.approval.requestId as string;

    const early = await redeemApproval("http://api.test/report", id, {}, localFetch);
    expect((await early.json()).error).toBe("approval_still_pending");

    await send(() => ownerWallet.writeContract({ address: vault, abi: leashVaultAbi, functionName: "approveRequest", args: [BigInt(id)] }));
    const ok = await redeemApproval("http://api.test/report", id, {}, localFetch);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ report: "deep" });
  });

  it("stops everything when the owner pauses the agent", async () => {
    await send(() => ownerWallet.writeContract({ address: vault, abi: leashVaultAbi, functionName: "setAgentActive", args: [agent.address, false] }));
    const res = await pay()("http://api.test/price");
    expect((await res.json()).error).toBe("AgentInactive");
  });
});
