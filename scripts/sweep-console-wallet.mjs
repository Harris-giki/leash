// One-off helper: move test AVAX from a throwaway Builder Hub Console wallet to the
// Leash deployer. Reads the source key from .console.env (git-ignored), never prints it,
// and deletes .console.env afterwards.
import { readFileSync, rmSync } from "node:fs";
import { createPublicClient, createWalletClient, formatEther, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { avalancheFuji } from "viem/chains";

const env = (f) => Object.fromEntries(readFileSync(f, "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]));
const src = env(".console.env").CONSOLE_KEY;
const to = privateKeyToAccount(env(".env").DEPLOYER_PRIVATE_KEY).address;
const key = src.startsWith("0x") ? src : `0x${src}`;
const account = privateKeyToAccount(key);
const transport = http("https://api.avax-test.network/ext/bc/C/rpc");
const pub = createPublicClient({ chain: avalancheFuji, transport });
const wallet = createWalletClient({ account, chain: avalancheFuji, transport });
try {
  const bal = await pub.getBalance({ address: account.address });
  const gasPrice = await pub.getGasPrice();
  const fee = 21000n * gasPrice * 2n;
  if (bal <= fee) throw new Error(`Console wallet ${account.address} has only ${formatEther(bal)} AVAX`);
  const hash = await wallet.sendTransaction({ to, value: bal - fee, gas: 21000n, maxFeePerGas: gasPrice * 2n, maxPriorityFeePerGas: gasPrice });
  await pub.waitForTransactionReceipt({ hash });
  console.log(`Sent ${formatEther(bal - fee)} AVAX from ${account.address} to deployer ${to}\ntx ${hash}`);
} finally {
  rmSync(".console.env", { force: true });
  console.log("Removed .console.env");
}
