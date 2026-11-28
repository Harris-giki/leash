import { Callout, DocHead, Step, Steps } from "@/components/docs";
import { Code } from "@/components/code";

export const metadata = { title: "Build a paying agent · Leash Docs" };

const BASIC = `import { createLeashFetch } from "@leash/sdk";
import { privateKeyToAccount } from "viem/accounts";

const account = privateKeyToAccount(process.env.LEASH_AGENT_KEY as \`0x\${string}\`);

export const pay = createLeashFetch({
  account,
  maxPaymentPerRequest: 2_000_000n, // optional: never sign above $2 (6 decimals)
  onEvent: (e) => console.log(e.type, e.url),
});`;

const USE = `const res = await pay("https://leash-pi.vercel.app/api/paid/fuji-network");

if (res.ok) {
  const data = await res.json();
} else {
  const body = await res.json();
  // body.error is the vault's reason, e.g. "ExceedsDailyLimit"
}`;

const APPROVAL = `import { redeemApproval } from "@leash/sdk";

const res = await pay(url);
if (res.status === 402) {
  const body = await res.json();
  if (body.approval) {
    const id = body.approval.requestId;
    // ...later, after the owner approves in the dashboard:
    const ok = await redeemApproval(url, id);
    console.log(await ok.json());
  }
}`;

const TOOL = `// Give an LLM agent a paid tool. The rules still apply on-chain.
const tools = {
  get_prices: async () => (await pay("https://api.example.com/v1/prices")).json(),
};`;

export default function AgentsGuide() {
  return (
    <>
      <DocHead group="Guides" title="Build a paying agent" lead="Give any agent the ability to pay for APIs, while the owner's rules decide what actually goes through." />

      <Steps>
        <Step title="Get an agent key">
          <p>Create an agent in the dashboard and copy its key. The key never holds money; it only signs payment intents against the owner&apos;s vault.</p>
        </Step>
        <Step title="Create a paying fetch">
          <Code code={BASIC} lang="ts" title="lib/pay.ts" />
          <p><code>maxPaymentPerRequest</code> is an extra guard on the agent side. The vault enforces the real limits either way.</p>
        </Step>
        <Step title="Call paid APIs">
          <Code code={USE} lang="ts" title="agent.ts" />
          <p>When an API answers 402, the SDK signs and retries automatically. If the vault refuses, you get a 402 with a clear reason.</p>
        </Step>
        <Step title="Handle approvals">
          <p>Payments at or above the owner&apos;s threshold wait for approval. Keep the request id and collect the resource once approved.</p>
          <Code code={APPROVAL} lang="ts" title="approval.ts" />
        </Step>
        <Step title="Use it as an LLM tool">
          <Code code={TOOL} lang="ts" title="tools.ts" />
        </Step>
      </Steps>

      <h2>Events</h2>
      <table>
        <thead><tr><th>Event</th><th>When</th></tr></thead>
        <tbody>
          <tr><td><code>request</code></td><td>Before the first request</td></tr>
          <tr><td><code>payment_required</code></td><td>The server answered 402 with a Leash offer</td></tr>
          <tr><td><code>signed</code></td><td>The agent signed an intent</td></tr>
          <tr><td><code>paid</code></td><td>Settled on-chain; includes the transaction hash</td></tr>
          <tr><td><code>approval_pending</code></td><td>The owner must approve; includes the request id</td></tr>
          <tr><td><code>refused</code></td><td>A client-side guard refused to sign</td></tr>
        </tbody>
      </table>

      <h2>Refusal reasons</h2>
      <table>
        <thead><tr><th>Reason</th><th>Meaning</th></tr></thead>
        <tbody>
          <tr><td><code>ExceedsPerPaymentLimit</code></td><td>Price is above the per-payment cap</td></tr>
          <tr><td><code>ExceedsDailyLimit</code></td><td>Would go over today&apos;s budget</td></tr>
          <tr><td><code>PayeeNotAllowed</code></td><td>Seller is not on the allowed list</td></tr>
          <tr><td><code>AgentInactive</code> / <code>OwnerIsPaused</code></td><td>Agent or owner is paused</td></tr>
          <tr><td><code>InsufficientBalance</code></td><td>The owner&apos;s vault is too low</td></tr>
          <tr><td><code>UnknownAgent</code></td><td>This key has no policy</td></tr>
        </tbody>
      </table>

      <Callout kind="warn" title="Keep the key secret anyway">A leaked key is bounded by its policy, but store it like any credential and pause the agent if you suspect a leak.</Callout>
    </>
  );
}
