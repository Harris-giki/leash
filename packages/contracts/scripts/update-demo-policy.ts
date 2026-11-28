import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

/** Raise the public demo agent's daily budget so many visitors can try it in one day. */
async function main() {
  const dep = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "deployments", `${network.name}.json`), "utf8"));
  const vault = await ethers.getContractAt("LeashVault", dep.vault);
  const usdc = (n: string) => ethers.parseUnits(n, 6);
  const agent = process.env.DEMO_AGENT_ADDRESS!;
  await (await vault.updatePolicy(agent, { perPaymentLimit: usdc("5"), dailyLimit: usdc("25"), approvalThreshold: usdc("1"), restrictPayees: true })).wait();
  const p = await vault.getPolicy(agent);
  console.log(`Demo policy: per payment ${ethers.formatUnits(p.perPaymentLimit, 6)}, per day ${ethers.formatUnits(p.dailyLimit, 6)}, approve from ${ethers.formatUnits(p.approvalThreshold, 6)}`);
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
