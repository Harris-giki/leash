import { Callout, DocHead } from "@/components/docs";

export const metadata = { title: "How Leash works · Leash Docs" };

export default function Concepts() {
  return (
    <>
      <DocHead group="Get started" title="How Leash works" lead="The four parties, the five rules, and what happens during a single payment." />

      <h2>The four parties</h2>
      <table>
        <thead>
          <tr><th>Party</th><th>Role</th><th>Holds money?</th></tr>
        </thead>
        <tbody>
          <tr><td>Owner</td><td>Funds the vault, sets each agent&apos;s rules, approves big payments</td><td>Yes, in the vault</td></tr>
          <tr><td>Agent</td><td>Signs payment intents with its own key</td><td>No</td></tr>
          <tr><td>Seller</td><td>An API that charges per request with x402</td><td>Receives payments</td></tr>
          <tr><td>Facilitator</td><td>Checks and submits payments, pays gas</td><td>No</td></tr>
        </tbody>
      </table>

      <h2>The five rules</h2>
      <p>Each agent has one policy, stored in the LeashVault contract:</p>
      <ul>
        <li><strong>Per-payment cap.</strong> No single payment above this amount.</li>
        <li><strong>Daily budget.</strong> Total spend per rolling 24-hour window.</li>
        <li><strong>Allowed merchants.</strong> Optional list of seller addresses.</li>
        <li><strong>Approval threshold.</strong> At or above this amount, the owner approves first.</li>
        <li><strong>Kill switch.</strong> Pause one agent, or every agent the owner has.</li>
      </ul>

      <h2>Life of a payment</h2>
      <ol>
        <li>The agent requests a paid URL.</li>
        <li>The seller answers <code>402 Payment Required</code> with an offer: price, seller address, vault.</li>
        <li>The agent signs an EIP-712 <code>PaymentIntent</code> bound to the URL and amount, with a fresh nonce and an expiry, and retries with it in the <code>X-PAYMENT</code> header.</li>
        <li>The seller passes it to the facilitator, which runs the free <code>checkIntent</code> dry run.</li>
        <li>If it passes, the facilitator submits <code>pay</code>. The vault re-checks every rule and pays the seller.</li>
        <li>The seller returns <code>200</code> with the data and an <code>X-PAYMENT-RESPONSE</code> header holding the transaction hash.</li>
      </ol>

      <h2>When approval is needed</h2>
      <p>
        At or above the threshold, <code>pay</code> opens an approval request instead of paying, and the seller answers 402 with <code>approval.requestId</code>. The owner approves in the dashboard. The agent then calls the same URL with <code>X-LEASH-APPROVAL: requestId</code>; the seller checks the approval on-chain and serves the resource. Requests expire after 24 hours.
      </p>

      <h2>Why a leaked agent key is bounded</h2>
      <p>An agent key can only sign intents. It cannot withdraw, change rules, or pay anyone off the list. The most it can do is spend up to its daily budget with allowed sellers, and the owner can pause it instantly.</p>
      <Callout title="See it for yourself">The public demo agent&apos;s private key is in the repository on purpose. Anyone can use it, and the rules still hold.</Callout>
    </>
  );
}
