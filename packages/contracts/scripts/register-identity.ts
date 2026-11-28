import { ethers } from "hardhat";

/** Register the demo agent in the ERC-8004 Identity Registry on Fuji with its live agent card. */
async function main() {
  const registry = "0x8004A818BFB912233c491871b3d84c89A494BD9e";
  const agent = process.env.DEMO_AGENT_ADDRESS!;
  const site = process.env.SITE_URL!;
  const abi = [
    "function register(string agentURI) returns (uint256)",
    "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)",
  ];
  const r = await ethers.getContractAt(abi, registry);
  const uri = `${site}/api/agent-card/${agent}?name=${encodeURIComponent("Leash demo agent")}`;
  const receipt = await (await r["register(string)"](uri)).wait();
  const log = receipt!.logs.map((l) => { try { return r.interface.parseLog(l); } catch { return null; } }).find((l) => l?.name === "Transfer");
  console.log(`Registered agentId ${log?.args.tokenId} → ${uri}\ntx ${receipt!.hash}`);
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
