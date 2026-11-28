import { Callout, DocHead } from "@/components/docs";
import { Code } from "@/components/code";
import { config } from "@/lib/config";

export const metadata = { title: "LeashVault contract · Leash Docs" };

const POLICY = `struct PolicyParams {
    uint128 perPaymentLimit;   // largest single payment
    uint128 dailyLimit;        // total per 24h window
    uint128 approvalThreshold; // >= this needs owner approval; 0 disables
    bool restrictPayees;       // only allow-listed payees
}`;

const DEPLOY = `git clone https://github.com/Harris-giki/leash && cd leash
pnpm install
DEPLOYER_PRIVATE_KEY=0x... pnpm --filter @leash/contracts deploy:fuji

# Use Circle's Fuji USDC instead of the test token:
TOKEN_ADDRESS=0x5425890298aed601595a70AB815c96711a31Bc65 pnpm --filter @leash/contracts deploy:fuji`;

export default function Contracts() {
  return (
    <>
      <DocHead group="Reference" title="LeashVault contract" lead="One contract holds every owner's funds and every agent's policy. No admin, no upgrades." />

      <h2>Addresses on Fuji</h2>
      <table>
        <thead><tr><th>Contract</th><th>Address</th></tr></thead>
        <tbody>
          <tr><td>LeashVault</td><td><a href={`${config.explorer}/address/${config.vault}`} target="_blank" rel="noreferrer"><code>{config.vault}</code></a></td></tr>
          <tr><td>Test USDC</td><td><code>{config.token}</code></td></tr>
          <tr><td>ERC-8004 registry</td><td><code>{config.identityRegistry}</code></td></tr>
        </tbody>
      </table>

      <h2>Owner functions</h2>
      <table>
        <thead><tr><th>Function</th><th>What it does</th></tr></thead>
        <tbody>
          <tr><td><code>deposit(amount)</code></td><td>Add stablecoins to your balance</td></tr>
          <tr><td><code>withdraw(amount, to)</code></td><td>Take them out</td></tr>
          <tr><td><code>registerAgent(agent, policy, payees, name, uri)</code></td><td>Give an agent key its rules</td></tr>
          <tr><td><code>updatePolicy(agent, policy)</code></td><td>Change limits</td></tr>
          <tr><td><code>setPayees(agent, payees, allowed)</code></td><td>Edit the allowed list</td></tr>
          <tr><td><code>setAgentActive(agent, active)</code></td><td>Pause or resume one agent</td></tr>
          <tr><td><code>setOwnerPaused(paused)</code></td><td>Kill switch for all your agents</td></tr>
          <tr><td><code>removeAgent(agent)</code></td><td>Delete the policy; the key can never spend again</td></tr>
          <tr><td><code>approveRequest(id)</code> / <code>rejectRequest(id)</code></td><td>Resolve a pending payment</td></tr>
        </tbody>
      </table>

      <h3>Policy</h3>
      <Code code={POLICY} lang="solidity" title="LeashVault.sol" />

      <h2>Payment functions</h2>
      <table>
        <thead><tr><th>Function</th><th>What it does</th></tr></thead>
        <tbody>
          <tr><td><code>pay(intent, signature)</code></td><td>Settle a signed intent. Returns <code>(executed, requestId)</code></td></tr>
          <tr><td><code>checkIntent(intent, signature)</code></td><td>Free dry run; reverts with the reason</td></tr>
          <tr><td><code>remainingToday(agent)</code></td><td>Budget left in the current window</td></tr>
          <tr><td><code>getPolicy(agent)</code> / <code>agentsOf(owner)</code></td><td>Read state</td></tr>
        </tbody>
      </table>

      <h2>Events</h2>
      <p><code>Deposited</code>, <code>Withdrawn</code>, <code>AgentRegistered</code>, <code>PolicyUpdated</code>, <code>PayeeAllowed</code>, <code>AgentStatusChanged</code>, <code>AgentRemoved</code>, <code>OwnerPauseChanged</code>, <code>PaymentExecuted</code>, <code>ApprovalRequested</code>, <code>ApprovalResolved</code>.</p>

      <h2>Deploy your own</h2>
      <Code code={DEPLOY} lang="bash" title="terminal" />
      <Callout kind="warn" title="Not audited">LeashVault has 26 unit tests but no third-party audit yet. Use test funds only.</Callout>
    </>
  );
}
