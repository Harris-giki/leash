import { DocHead } from "@/components/docs";
import { Code } from "@/components/code";

export const metadata = { title: "The leash x402 scheme · Leash Docs" };

const OFFER = `HTTP/1.1 402 Payment Required
Content-Type: application/json

{
  "x402Version": 1,
  "accepts": [{
    "scheme": "leash",
    "network": "avalanche-fuji",
    "maxAmountRequired": "10000",
    "resource": "https://leash-pi.vercel.app/api/paid/avax-price",
    "description": "Live AVAX/USD price",
    "payTo": "0x7836F4948F68C50Ed9645D6610D2CE62414b2b9E",
    "asset": "0x1fF67f5527a8401e7b24DfB0D65cadE61c105604",
    "maxTimeoutSeconds": 120,
    "extra": { "vault": "0x03fA...034c", "chainId": 43113, "domainName": "LeashVault", "domainVersion": "1" }
  }]
}`;

const INTENT = `PaymentIntent(
  address agent,
  address payee,
  uint256 amount,
  bytes32 nonce,        // random, single use
  uint256 validAfter,
  uint256 validBefore,  // expiry
  bytes32 resource      // keccak256(url)
)
// domain: { name: "LeashVault", version: "1", chainId: 43113, verifyingContract: vault }`;

const HEADER = `X-PAYMENT: base64({
  "x402Version": 1,
  "scheme": "leash",
  "network": "avalanche-fuji",
  "payload": { "intent": { "agent": "0x...", "amount": "10000", ... }, "signature": "0x..." }
})`;

const RESPONSE = `X-PAYMENT-RESPONSE: base64({
  "success": true, "status": "paid",
  "transaction": "0x9170...cab1", "network": "avalanche-fuji", "payer": "0x2356...Aa99"
})`;

export default function X402() {
  return (
    <>
      <DocHead group="Reference" title="The leash x402 scheme" lead="How a seller asks for payment and how an agent pays, on the wire." />

      <h2>1. The offer</h2>
      <p>An unpaid request gets a 402 listing what the seller accepts. Amounts are integers with 6 decimals: <code>10000</code> is $0.01.</p>
      <Code code={OFFER} lang="http" title="response" />

      <h2>2. The signed intent</h2>
      <p>The agent signs this EIP-712 message with its key. Binding it to the URL, payee and amount means it can&apos;t be reused for anything else.</p>
      <Code code={INTENT} lang="solidity" title="EIP-712 type" />

      <h2>3. The payment header</h2>
      <p>The agent retries the same request with the intent and signature:</p>
      <Code code={HEADER} lang="http" title="request header" />

      <h2>4. The receipt</h2>
      <Code code={RESPONSE} lang="http" title="response header" />

      <h2>Approval variant</h2>
      <p>
        If approval is needed, the seller answers 402 with <code>error: &quot;approval_pending&quot;</code> and <code>approval.requestId</code>. After approval, the agent sends <code>X-LEASH-APPROVAL: requestId</code> on the same URL.
      </p>
    </>
  );
}
