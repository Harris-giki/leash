import { Callout, DocHead } from "@/components/docs";
import { Code } from "@/components/code";

export const metadata = { title: "The facilitator · Leash Docs" };

const VERIFY = `POST /api/facilitator/verify
Content-Type: application/json

{
  "x402Version": 1,
  "paymentPayload": { "x402Version": 1, "scheme": "leash", "network": "avalanche-fuji",
                      "payload": { "intent": { ... }, "signature": "0x..." } },
  "paymentRequirements": { "scheme": "leash", "maxAmountRequired": "10000", "payTo": "0x...", ... }
}`;

const VERIFY_RES = `{ "isValid": true, "payer": "0x2356...Aa99", "needsApproval": false }
{ "isValid": false, "invalidReason": "ExceedsPerPaymentLimit", "payer": "0x2356...Aa99" }`;

const SETTLE_RES = `{ "success": true, "status": "paid", "transaction": "0x9170...cab1",
  "network": "avalanche-fuji", "payer": "0x2356...Aa99" }

{ "success": true, "status": "approval_pending", "requestId": "4", "transaction": "0x...", ... }`;

const SELF = `import { createFacilitator } from "@leash/sdk";
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { avalancheFuji } from "viem/chains";

const facilitator = createFacilitator({
  network: "avalanche-fuji",
  vault: "0x03fAE2A9e995886de4292CB8de6A85671855034c",
  chain: avalancheFuji,
  publicClient: createPublicClient({ chain: avalancheFuji, transport: http() }),
  walletClient: createWalletClient({
    account: privateKeyToAccount(process.env.RELAYER_PRIVATE_KEY as \`0x\${string}\`),
    chain: avalancheFuji,
    transport: http(),
  }),
});`;

export default function Facilitator() {
  return (
    <>
      <DocHead group="Guides" title="The facilitator" lead="The service that checks a signed payment and submits it to the chain. It pays gas but can never touch user funds." />

      <h2>Endpoints</h2>
      <table>
        <thead><tr><th>Method</th><th>Path</th><th>Purpose</th></tr></thead>
        <tbody>
          <tr><td>POST</td><td><code>/api/facilitator/verify</code></td><td>Dry-run a payment against the vault rules</td></tr>
          <tr><td>POST</td><td><code>/api/facilitator/settle</code></td><td>Submit it on-chain and return the transaction</td></tr>
          <tr><td>GET</td><td><code>/api/facilitator/supported</code></td><td>Schemes and networks this facilitator handles</td></tr>
        </tbody>
      </table>

      <h3>Verify</h3>
      <Code code={VERIFY} lang="http" title="request" />
      <Code code={VERIFY_RES} lang="json" title="response" />

      <h3>Settle</h3>
      <p>Same request body as verify. Refused payments never reach the chain, because settle runs the same dry run first.</p>
      <Code code={SETTLE_RES} lang="json" title="response" />

      <h2>Self-host</h2>
      <p>Run your own facilitator with a funded gas wallet:</p>
      <Code code={SELF} lang="ts" title="facilitator.ts" />
      <Callout title="Gas only">The relayer key needs a little AVAX for gas. It has no special rights in the vault.</Callout>
    </>
  );
}
