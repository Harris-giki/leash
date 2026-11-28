import Link from "next/link";
import { Callout, DocHead, Step, Steps } from "@/components/docs";
import { Code, Tabs } from "@/components/code";

export const metadata = { title: "Quickstart · Leash Docs" };

const FIRST_CALL = `import { createLeashFetch, getSettlement } from "@leash/sdk";
import { privateKeyToAccount } from "viem/accounts";

const pay = createLeashFetch({
  account: privateKeyToAccount(process.env.LEASH_AGENT_KEY as \`0x\${string}\`),
});

const res = await pay("https://leash-pi.vercel.app/api/paid/avax-price");
console.log(res.status, await res.json());
console.log("tx:", getSettlement(res)?.transaction);`;

export default function Quickstart() {
  return (
    <>
      <DocHead group="Get started" title="Quickstart" lead="Go from nothing to an agent that pays for an API, inside rules you set, in about ten minutes." />

      <Callout kind="tip" title="Just want to see it?">
        Open the <Link href="/playground">playground</Link> and press <code>Run all APIs</code>. It uses a public demo agent, so no setup is needed.
      </Callout>

      <h2>Steps</h2>
      <Steps>
        <Step title="Install a wallet and switch to Fuji">
          <p>Install MetaMask or Core in your browser. Open the <Link href="/dashboard">dashboard</Link> and press <code>Connect wallet</code>, then <code>Switch to Fuji</code>. The wallet adds the network for you.</p>
        </Step>

        <Step title="Get free test AVAX for gas">
          <p>
            Visit the{" "}
            <a href="https://build.avax.network/console/primary-network/faucet" target="_blank" rel="noreferrer">Avalanche faucet</a>, sign in, and request C-Chain AVAX to your wallet. 0.5 AVAX covers hundreds of transactions.
          </p>
        </Step>

        <Step title="Fund your vault">
          <p>In the dashboard, press <code>Get 100 test USDC</code>, then enter an amount and press <code>Deposit</code>. The first deposit asks you to approve the vault once.</p>
          <Callout title="Your funds stay yours">You can withdraw any time. The vault has no admin key, so nobody else can move them.</Callout>
        </Step>

        <Step title="Create an agent">
          <p>Press <code>New agent</code>. Give it a name, press <code>Generate</code> for a fresh key, and set its rules, for example:</p>
          <ul>
            <li>Per payment: <code>$2</code></li>
            <li>Per day: <code>$10</code></li>
            <li>Approve from: <code>$1</code></li>
            <li>Only pay merchants I allow: on, with the demo merchant prefilled</li>
          </ul>
          <p>Confirm in your wallet, then copy the key it shows. It is shown once.</p>
        </Step>

        <Step title="Add the SDK to a project">
          <Callout kind="warn" title="Pre-release">
            <code>@leash/sdk</code> ships inside the Leash repository at <code>packages/sdk</code> and is not on npm yet. Install it from a local checkout.
          </Callout>
          <Tabs
            tabs={[
              { label: "pnpm", lang: "bash", code: "pnpm add viem ./leash/packages/sdk" },
              { label: "npm", lang: "bash", code: "npm install viem ./leash/packages/sdk" },
              { label: "yarn", lang: "bash", code: "yarn add viem ./leash/packages/sdk" },
            ]}
          />
          <p>Save the agent key as an environment variable:</p>
          <Code code={`LEASH_AGENT_KEY=0xYOUR_AGENT_KEY`} lang="bash" title=".env" />
        </Step>

        <Step title="Make your first paid request">
          <Code code={FIRST_CALL} lang="ts" title="first-call.ts" />
          <p>Run it with <code>npx tsx first-call.ts</code>. You should see <code>200</code>, the AVAX price, and a transaction hash you can open on Snowtrace.</p>
        </Step>

        <Step title="Watch it in the dashboard">
          <p>Back in the dashboard, the payment appears under Activity and the agent&apos;s spend for today goes up. Try <code>/api/paid/market-report</code> ($1.50) to see an approval request, then approve it from <code>Needs approval</code>.</p>
        </Step>
      </Steps>

      <h2>Next</h2>
      <ul>
        <li><Link href="/docs/agents">Build a paying agent</Link> covers approvals, guards and errors.</li>
        <li><Link href="/docs/sellers">Charge for your API</Link> shows the other side.</li>
      </ul>
    </>
  );
}
