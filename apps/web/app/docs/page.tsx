import { config } from "@/lib/config";

export const metadata = { title: "Leash · Developers" };

function Code({ children }: { children: string }) {
  return <pre className="card overflow-x-auto p-4 font-mono text-xs leading-relaxed">{children}</pre>;
}

export default function Docs() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10 py-10">
      <header className="flex flex-col gap-2">
        <p className="label">Developers</p>
        <h1 className="text-4xl font-semibold">Build with Leash</h1>
        <p className="text-muted">
          Leash has three parts: the LeashVault contract that holds funds and enforces each agent&apos;s rules, an x402 scheme called <code>leash</code>, and a TypeScript SDK for agents, sellers and facilitators.
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">Deployed contracts (Avalanche Fuji, chain 43113)</h2>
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
        <h2 className="text-2xl font-semibold">For agents</h2>
        <p className="text-muted">
          Create an agent in the dashboard to get its key. The key holds no money; it signs payment intents that the vault checks against the owner&apos;s rules. Wrap fetch once and call paid APIs like any other.
        </p>
        <Code>{`import { createLeashFetch, getSettlement } from "@leash/sdk";
import { privateKeyToAccount } from "viem/accounts";

const pay = createLeashFetch({
  account: privateKeyToAccount(process.env.LEASH_AGENT_KEY as \`0x\${string}\`),
  maxPaymentPerRequest: 2_000_000n, // optional client-side guard: $2
});

const res = await pay("https://leash.example/api/paid/avax-price");
console.log(await res.json(), getSettlement(res)?.transaction);`}</Code>
        <p className="text-sm text-muted">
          If a payment needs the owner&apos;s approval, the server answers 402 with <code>approval.requestId</code>. Once the owner approves in the dashboard, collect the resource with <code>redeemApproval(url, requestId)</code>.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">For sellers</h2>
        <p className="text-muted">Put a price on any route that uses web-standard Request and Response (Next.js, Hono, Bun, Workers).</p>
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
        <h2 className="text-2xl font-semibold">The <code>leash</code> x402 scheme</h2>
        <p className="text-muted">
          A 402 response lists an offer in <code>accepts</code> with <code>scheme: &quot;leash&quot;</code>, the price in <code>maxAmountRequired</code> (6-decimal units), <code>payTo</code>, and <code>extra.vault</code>. The agent signs this EIP-712 message with its key and sends it base64-encoded in the <code>X-PAYMENT</code> header:
        </p>
        <Code>{`PaymentIntent(
  address agent, address payee, uint256 amount, bytes32 nonce,
  uint256 validAfter, uint256 validBefore, bytes32 resource  // keccak256(url)
)
domain: { name: "LeashVault", version: "1", chainId: 43113, verifyingContract: vault }`}</Code>
        <p className="text-muted">
          The facilitator runs <code>checkIntent</code> (a free, read-only call that fails with the vault&apos;s reason), then submits <code>pay</code> and returns <code>X-PAYMENT-RESPONSE</code> with the transaction hash. Agents can also be smart accounts: signatures are checked with ERC-1271.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">Rules the vault enforces</h2>
        <ul className="card flex flex-col gap-2 p-4 text-sm">
          <li>Signature from the agent key (EOA or ERC-1271), unused nonce, inside the validity window</li>
          <li>Agent registered, active, and its owner not paused</li>
          <li>Merchant on the allow-list, when the owner turned that on</li>
          <li>Amount at most the per-payment cap and within the rolling 24-hour budget</li>
          <li>At or above the approval threshold: an approval request instead of a payment, valid for 24 hours</li>
          <li>Owner&apos;s vault balance covers it</li>
        </ul>
      </section>
    </div>
  );
}
