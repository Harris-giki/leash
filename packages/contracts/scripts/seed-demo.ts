import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

/**
 * Funds the deployer's vault and registers the public demo agent with its policy:
 * at most $5 per payment, $3 per day, owner approval from $1, demo merchant only.
 * Env: DEMO_AGENT_ADDRESS, DEMO_MERCHANT_ADDRESS.
 */
async function main() {
  const dep = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "deployments", `${network.name}.json`), "utf8"));
  const agent = process.env.DEMO_AGENT_ADDRESS!;
  const merchant = process.env.DEMO_MERCHANT_ADDRESS!;
  if (!ethers.isAddress(agent) || !ethers.isAddress(merchant)) throw new Error("Set DEMO_AGENT_ADDRESS and DEMO_MERCHANT_ADDRESS");

  const [owner] = await ethers.getSigners();
  const usdc = (n: string) => ethers.parseUnits(n, 6);
  const token = await ethers.getContractAt("TestUSDC", dep.token);
  const vault = await ethers.getContractAt("LeashVault", dep.vault);

  await (await token.mint(owner.address, usdc("1000"))).wait();
  await (await token.approve(dep.vault, ethers.MaxUint256)).wait();
  await (await vault.deposit(usdc("500"))).wait();
  console.log(`Deposited 500 tUSDC for ${owner.address}`);

  const existing = await vault.getPolicy(agent);
  if (existing.owner === ethers.ZeroAddress) {
    const policy = { perPaymentLimit: usdc("5"), dailyLimit: usdc("3"), approvalThreshold: usdc("1"), restrictPayees: true };
    await (await vault.registerAgent(agent, policy, [merchant], "Leash demo agent", "")).wait();
    console.log(`Registered demo agent ${agent}`);
  } else {
    console.log("Demo agent already registered");
  }
  console.log(`Vault balance: ${ethers.formatUnits(await vault.balanceOf(owner.address), 6)} tUSDC`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
