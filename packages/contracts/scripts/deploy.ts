import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

/**
 * Deploys LeashVault. If TOKEN_ADDRESS is set (for example Circle's Fuji USDC
 * 0x5425890298aed601595a70AB815c96711a31Bc65), the vault uses it; otherwise a
 * mintable test stablecoin (tUSDC) is deployed first so anyone can try the demo.
 */
async function main() {
  const [deployer] = await ethers.getSigners();
  const bal = await ethers.provider.getBalance(deployer.address);
  console.log(`Network ${network.name}, deployer ${deployer.address}, balance ${ethers.formatEther(bal)} AVAX`);

  let token = process.env.TOKEN_ADDRESS;
  let tokenKind = "external";
  if (!token) {
    const t = await (await ethers.getContractFactory("TestUSDC")).deploy();
    await t.waitForDeployment();
    token = await t.getAddress();
    tokenKind = "TestUSDC";
    console.log(`TestUSDC  ${token}`);
  }

  const vault = await (await ethers.getContractFactory("LeashVault")).deploy(token);
  const receipt = await vault.deploymentTransaction()!.wait();
  const vaultAddress = await vault.getAddress();
  console.log(`LeashVault ${vaultAddress} (block ${receipt!.blockNumber})`);

  const out = {
    network: network.name,
    chainId: Number((await ethers.provider.getNetwork()).chainId),
    vault: vaultAddress,
    token,
    tokenKind,
    deployBlock: receipt!.blockNumber,
    deployedAt: new Date().toISOString(),
  };
  const dir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${network.name}.json`), JSON.stringify(out, null, 2) + "\n");
  console.log(`Saved deployments/${network.name}.json`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
