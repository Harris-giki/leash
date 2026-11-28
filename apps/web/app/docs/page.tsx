import { CardGrid, DocHead } from "@/components/docs";
import { config } from "@/lib/config";

export default function DocsOverview() {
  return (
    <>
      <DocHead group="Get started" title="Leash documentation" lead="Spending rules for AI agents. Agents pay per request over x402; a contract on Avalanche enforces the limits." />

      <h2>Start here</h2>
      <CardGrid
        cards={[
          { href: "/docs/quickstart", label: "10 minutes", title: "Quickstart", body: "Fund a vault, create an agent and make its first paid request." },
          { href: "/docs/concepts", label: "Concepts", title: "How Leash works", body: "The four parties, the five rules and the life of one payment." },
        ]}
      />

      <h2>Guides</h2>
      <CardGrid
        cards={[
          { href: "/docs/agents", title: "Build a paying agent", body: "Wrap fetch, handle approvals, add client-side guards." },
          { href: "/docs/sellers", title: "Charge for your API", body: "Put a price on any route and get paid in USDC." },
          { href: "/docs/facilitator", title: "The facilitator", body: "Verify and settle payments, hosted or self-hosted." },
          { href: "/docs/contracts", title: "LeashVault contract", body: "Functions, events, errors and deployed addresses." },
        ]}
      />

      <h2>What you need</h2>
      <ul>
        <li>A browser wallet such as MetaMask or Core, on the Avalanche Fuji test network</li>
        <li>A little free test AVAX for gas, from the Avalanche faucet</li>
        <li>Node.js 20 or later for the SDK</li>
      </ul>

      <h2>Network</h2>
      <table>
        <thead>
          <tr><th>Item</th><th>Value</th></tr>
        </thead>
        <tbody>
          <tr><td>Network</td><td>Avalanche Fuji C-Chain, chain ID 43113</td></tr>
          <tr><td>LeashVault</td><td><code>{config.vault}</code></td></tr>
          <tr><td>Stablecoin</td><td><code>{config.token}</code> ({config.tokenSymbol}, 6 decimals)</td></tr>
          <tr><td>Hosted facilitator</td><td><code>https://leash-pi.vercel.app/api/facilitator</code></td></tr>
        </tbody>
      </table>
    </>
  );
}
