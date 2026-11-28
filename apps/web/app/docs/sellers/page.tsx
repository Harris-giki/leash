import { Callout, DocHead, Step, Steps } from "@/components/docs";
import { Code, Tabs } from "@/components/code";
import { config } from "@/lib/config";

export const metadata = { title: "Charge for your API · Leash Docs" };

const PAYWALL = `import type { PaywallConfig } from "@leash/sdk";

export const paywall: PaywallConfig = {
  network: "avalanche-fuji",
  vault: "${config.vault}",
  asset: "${config.token}",
  payTo: "0xYOUR_WALLET",                                  // where you get paid
  facilitator: "https://leash-pi.vercel.app/api/facilitator",
};`;

const NEXT = `// app/api/prices/route.ts
import { withPayment } from "@leash/sdk";
import { paywall } from "@/lib/paywall";

export const GET = withPayment(
  paywall,
  { price: "$0.01", description: "Live prices" },
  async () => Response.json({ btc: 97000, avax: 6.6 }),
);`;

const HONO = `import { Hono } from "hono";
import { chargeRequest } from "@leash/sdk";
import { paywall } from "./paywall";

const app = new Hono();

app.get("/prices", async (c) => {
  const paid = await chargeRequest(paywall, c.req.raw, { price: "$0.01", description: "Live prices" });
  if (!paid.ok) return paid.response;
  return c.json({ btc: 97000, avax: 6.6 }, 200, paid.responseHeaders);
});`;

const TEST = `curl -i https://your-api.example.com/api/prices
# HTTP/1.1 402 Payment Required
# { "x402Version": 1, "accepts": [{ "scheme": "leash", "maxAmountRequired": "10000", ... }] }`;

export default function SellersGuide() {
  return (
    <>
      <DocHead group="Guides" title="Charge for your API" lead="Put a price on any route. Leash agents pay per request and you receive USDC, settled in about two seconds." />

      <Steps>
        <Step title="Choose where you get paid">
          <p>Any wallet address works. Payments land there as stablecoins.</p>
        </Step>
        <Step title="Configure the paywall">
          <Code code={PAYWALL} lang="ts" title="lib/paywall.ts" />
        </Step>
        <Step title="Protect a route">
          <p>Works with anything that uses web <code>Request</code> and <code>Response</code>.</p>
          <Tabs
            tabs={[
              { label: "Next.js", lang: "ts", code: NEXT },
              { label: "Hono", lang: "ts", code: HONO },
            ]}
          />
        </Step>
        <Step title="Test it">
          <p>An unpaid request gets a 402 with the offer:</p>
          <Code code={TEST} lang="bash" title="terminal" />
          <p>Then call it with a Leash agent. The response includes <code>X-PAYMENT-RESPONSE</code> with the transaction hash.</p>
        </Step>
        <Step title="Ask agents to allow you">
          <p>Agents with &quot;Only pay merchants I allow&quot; turned on need your address on their list. Share it with their owners.</p>
        </Step>
      </Steps>

      <h2>Pricing options</h2>
      <table>
        <thead><tr><th>Option</th><th>Type</th><th>Notes</th></tr></thead>
        <tbody>
          <tr><td><code>price</code></td><td><code>&quot;$0.05&quot;</code> or bigint</td><td>USD with up to 6 decimals</td></tr>
          <tr><td><code>description</code></td><td>string</td><td>Shown to agents in the offer</td></tr>
          <tr><td><code>payTo</code></td><td>address</td><td>Override the payee for one route</td></tr>
          <tr><td><code>maxTimeoutSeconds</code></td><td>number</td><td>How long a signed intent stays valid (default 120)</td></tr>
        </tbody>
      </table>

      <Callout title="Approvals">If a payment needs the agent owner&apos;s approval, <code>withPayment</code> answers 402 with the request id and serves the resource when the agent returns with <code>X-LEASH-APPROVAL</code>. You don&apos;t need extra code.</Callout>
    </>
  );
}
