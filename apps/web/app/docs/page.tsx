import { config } from "@/lib/config";
import { PageHead } from "@/components/ui";

export const metadata = { title: "Leash · Developers" };

function Code({ children }: { children: string }) {
  return <pre className="card overflow-x-auto p-4 font-mono text-xs leading-relaxed">{children}</pre>;
}

export default function Docs() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10 py-10">
      <header className="flex flex-col gap-2">
        <PageHead n="03" eyebrow="Developers" title="Build with Leash" />
        <p className="text-muted">A vault contract, an x402 scheme called <code>leash</code>, and a TypeScript SDK.</p>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="text-3xl font-medium uppercase">Contracts on Fuji</h2>
        <dl className="card grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 p-4 text-sm">
          <dt className="text-muted">LeashVault</dt>
          <dd className="break-all font-mono text-xs">{config.vault}</dd>
          <dt className="text-muted">Stablecoin</dt>
          <dd className="break-all font-mono text-xs">{config.token} ({config.tokenSymbol}, 6 decimals)</dd>
          <dt className="text-muted">ERC-8004 registry</dt>
          <dd className="break-all font-mono text-xs">{config.identityRegistry}</dd>
          <dt className="text-muted">Facilitator</dt>
          <dd className="break-all font-mono text-xs">/api/facilitator (verify, settle, supported)</dd>
        </dl>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-3xl font-medium uppercase">For agents</h2>
        <p className="text-muted">Create an agent in the dashboard, then wrap fetch with its key.</p>
        <Code>{`import { createLeashFetch, getSettlement } from "@leash/sdk";
import { privateKeyToAccount } from "viem/accounts";

const pay = createLeashFetch({
  account: privateKeyToAccount(process.env.LEASH_AGENT_KEY as \`0x\${string}\`),
  maxPaymentPerRequest: 2_000_000n, // optional client-side guard: $2
});

const res = await pay("https://leash.example/api/paid/avax-price");
console.log(await res.json(), getSettlement(res)?.transaction);`}</Code>
        <p className="text-sm text-muted">Waiting for approval? Collect it later with <code>redeemApproval(url, requestId)</code>.</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-3xl font-medium uppercase">For sellers</h2>
        <p className="text-muted">Price any route that uses web Request and Response.</p>
        <Code>{`import { withPayment } from "@leash/sdk";

const paywall = {
  network: "avalanche-fuji",
  vault: "${config.vault}",
  asset: "${config.token}",
  payTo: "0xYourAddress",
  facilitator: "https://leash.example/api/facilitator",
};

export const GET = withPayment(paywall, { price: "$0.01", description: "Live data" },
  async () => Response.json({ hello: "paid world" }));`}</Code>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-3xl font-medium uppercase">The <code>leash</code> x402 scheme</h2>
        <p className="text-muted">The agent signs this EIP-712 message and sends it in the <code>X-PAYMENT</code> header.</p>
        <Code>{`PaymentIntent(
  address agent, address payee, uint256 amount, bytes32 nonce,
  uint256 validAfter, uint256 validBefore, bytes32 resource  // keccak256(url)
)
domain: { name: "LeashVault", version: "1", chainId: 43113, verifyingContract: vault }`}</Code>
        <p className="text-muted">The facilitator dry-runs <code>checkIntent</code>, then submits <code>pay</code>. Smart-account agents work via ERC-1271.</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-3xl font-medium uppercase">What the vault checks</h2>
        <ul className="card flex flex-col gap-2 p-4 text-sm">
          <li>Valid agent signature, fresh nonce, not expired</li>
          <li>Agent active, owner not paused</li>
          <li>Merchant on the allow-list</li>
          <li>Within the per-payment cap and daily budget</li>
          <li>Above the threshold: owner approval first</li>
          <li>Enough balance in the vault</li>
        </ul>
      </section>
    </div>
  );
}
