import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-toolbox/network-helpers";
import type { HDNodeWallet, Signer } from "ethers";

const usdc = (n: number) => ethers.parseUnits(n.toString(), 6);
const ONE_DAY = 24 * 60 * 60;

const types = {
  PaymentIntent: [
    { name: "agent", type: "address" },
    { name: "payee", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "nonce", type: "bytes32" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "resource", type: "bytes32" },
  ],
};

async function fixture() {
  const [owner, other, payee, payee2, facilitator] = await ethers.getSigners();
  const token = await (await ethers.getContractFactory("TestUSDC")).deploy();
  const vault = await (await ethers.getContractFactory("LeashVault")).deploy(await token.getAddress());
  const agent = ethers.Wallet.createRandom();

  await token.mint(owner.address, usdc(1000));
  await token.approve(await vault.getAddress(), ethers.MaxUint256);
  await vault.deposit(usdc(500));

  const policy = {
    perPaymentLimit: usdc(5),
    dailyLimit: usdc(20),
    approvalThreshold: usdc(3),
    restrictPayees: true,
  };
  await vault.registerAgent(agent.address, policy, [payee.address], "Research bot", "ipfs://agent-card");

  const domain = {
    name: "LeashVault",
    version: "1",
    chainId: (await ethers.provider.getNetwork()).chainId,
    verifyingContract: await vault.getAddress(),
  };

  async function intent(
    amount: bigint,
    opts: Partial<{ payee: string; signer: HDNodeWallet; agent: string; validBefore: number; validAfter: number; nonce: string }> = {},
  ) {
    const now = await time.latest();
    const value = {
      agent: opts.agent ?? agent.address,
      payee: opts.payee ?? payee.address,
      amount,
      nonce: opts.nonce ?? ethers.hexlify(ethers.randomBytes(32)),
      validAfter: opts.validAfter ?? 0,
      validBefore: opts.validBefore ?? now + 300,
      resource: ethers.id("https://api.example.com/v1/data"),
    };
    const signature = await (opts.signer ?? agent).signTypedData(domain, types, value);
    return { value, signature };
  }

  return { owner, other, payee, payee2, facilitator, token, vault, agent, policy, domain, intent };
}

describe("LeashVault", () => {
  describe("treasury", () => {
    it("credits deposits and lets the owner withdraw", async () => {
      const { owner, vault, token } = await loadFixture(fixture);
      expect(await vault.balanceOf(owner.address)).to.equal(usdc(500));
      await expect(vault.withdraw(usdc(100), owner.address))
        .to.emit(vault, "Withdrawn")
        .withArgs(owner.address, owner.address, usdc(100));
      expect(await token.balanceOf(owner.address)).to.equal(usdc(600));
    });

    it("refuses to withdraw more than the balance", async () => {
      const { owner, vault } = await loadFixture(fixture);
      await expect(vault.withdraw(usdc(501), owner.address)).to.be.revertedWithCustomError(vault, "InsufficientBalance");
    });

    it("supports topping up someone else's balance", async () => {
      const { other, vault, token } = await loadFixture(fixture);
      await token.mint(other.address, usdc(10));
      await token.connect(other).approve(await vault.getAddress(), usdc(10));
      await vault.connect(other).depositFor((await ethers.getSigners())[0].address, usdc(10));
      expect(await vault.balanceOf((await ethers.getSigners())[0].address)).to.equal(usdc(510));
    });
  });

  describe("agent management", () => {
    it("records the policy and lists the agent under its owner", async () => {
      const { owner, vault, agent, payee } = await loadFixture(fixture);
      const p = await vault.getPolicy(agent.address);
      expect(p.owner).to.equal(owner.address);
      expect(p.perPaymentLimit).to.equal(usdc(5));
      expect(p.active).to.equal(true);
      expect(await vault.agentsOf(owner.address)).to.deep.equal([agent.address]);
      expect(await vault.isAllowedPayee(agent.address, payee.address)).to.equal(true);
    });

    it("blocks a second owner from claiming the same agent key", async () => {
      const { other, vault, agent, policy } = await loadFixture(fixture);
      await expect(vault.connect(other).registerAgent(agent.address, policy, [], "x", ""))
        .to.be.revertedWithCustomError(vault, "AgentAlreadyRegistered");
    });

    it("only lets the owner change the policy", async () => {
      const { other, vault, agent, policy } = await loadFixture(fixture);
      await expect(vault.connect(other).updatePolicy(agent.address, policy)).to.be.revertedWithCustomError(vault, "NotAgentOwner");
      await expect(vault.connect(other).setAgentActive(agent.address, false)).to.be.revertedWithCustomError(vault, "NotAgentOwner");
    });

    it("rejects policies with no limits", async () => {
      const { vault } = await loadFixture(fixture);
      const bad = { perPaymentLimit: 0, dailyLimit: usdc(1), approvalThreshold: 0, restrictPayees: false };
      await expect(vault.registerAgent(ethers.Wallet.createRandom().address, bad, [], "x", "")).to.be.revertedWithCustomError(vault, "InvalidPolicy");
    });

    it("removes an agent so its key can no longer spend", async () => {
      const { owner, vault, agent, intent } = await loadFixture(fixture);
      await vault.removeAgent(agent.address);
      expect(await vault.agentsOf(owner.address)).to.deep.equal([]);
      const { value, signature } = await intent(usdc(1));
      await expect(vault.pay(value, signature)).to.be.revertedWithCustomError(vault, "UnknownAgent");
    });
  });

  describe("payments", () => {
    it("pays a valid intent submitted by any relayer", async () => {
      const { owner, vault, token, payee, facilitator, agent, intent } = await loadFixture(fixture);
      const { value, signature } = await intent(usdc(1.5));
      await expect(vault.connect(facilitator).pay(value, signature))
        .to.emit(vault, "PaymentExecuted")
        .withArgs(owner.address, agent.address, payee.address, usdc(1.5), value.nonce, value.resource, 0);
      expect(await token.balanceOf(payee.address)).to.equal(usdc(1.5));
      expect(await vault.balanceOf(owner.address)).to.equal(usdc(498.5));
      expect(await vault.remainingToday(agent.address)).to.equal(usdc(18.5));
    });

    it("rejects a replayed nonce", async () => {
      const { vault, intent } = await loadFixture(fixture);
      const { value, signature } = await intent(usdc(1));
      await vault.pay(value, signature);
      await expect(vault.pay(value, signature)).to.be.revertedWithCustomError(vault, "NonceAlreadyUsed");
    });

    it("rejects a signature from a different key", async () => {
      const { vault, intent } = await loadFixture(fixture);
      const { value, signature } = await intent(usdc(1), { signer: ethers.Wallet.createRandom() });
      await expect(vault.pay(value, signature)).to.be.revertedWithCustomError(vault, "InvalidSignature");
    });

    it("rejects tampered amounts", async () => {
      const { vault, intent } = await loadFixture(fixture);
      const { value, signature } = await intent(usdc(1));
      await expect(vault.pay({ ...value, amount: usdc(2) }, signature)).to.be.revertedWithCustomError(vault, "InvalidSignature");
    });

    it("rejects expired and not-yet-valid intents", async () => {
      const { vault, intent } = await loadFixture(fixture);
      const now = await time.latest();
      const late = await intent(usdc(1), { validBefore: now - 1 });
      await expect(vault.pay(late.value, late.signature)).to.be.revertedWithCustomError(vault, "IntentExpired");
      const early = await intent(usdc(1), { validAfter: now + 1000 });
      await expect(vault.pay(early.value, early.signature)).to.be.revertedWithCustomError(vault, "IntentNotYetValid");
    });

    it("enforces the per-payment cap", async () => {
      const { vault, intent } = await loadFixture(fixture);
      const { value, signature } = await intent(usdc(6));
      await expect(vault.pay(value, signature)).to.be.revertedWithCustomError(vault, "ExceedsPerPaymentLimit");
    });

    it("enforces the payee allow-list", async () => {
      const { vault, payee2, intent } = await loadFixture(fixture);
      const { value, signature } = await intent(usdc(1), { payee: payee2.address });
      await expect(vault.pay(value, signature)).to.be.revertedWithCustomError(vault, "PayeeNotAllowed");
    });

    it("allows any payee when the allow-list is off", async () => {
      const { vault, agent, payee2, intent } = await loadFixture(fixture);
      await vault.updatePolicy(agent.address, { perPaymentLimit: usdc(5), dailyLimit: usdc(20), approvalThreshold: 0, restrictPayees: false });
      const { value, signature } = await intent(usdc(1), { payee: payee2.address });
      await expect(vault.pay(value, signature)).to.emit(vault, "PaymentExecuted");
    });

    it("enforces the daily budget and resets it after 24 hours", async () => {
      const { vault, agent, intent } = await loadFixture(fixture);
      for (let i = 0; i < 7; i++) {
        const { value, signature } = await intent(usdc(2.5));
        await vault.pay(value, signature);
      }
      expect(await vault.remainingToday(agent.address)).to.equal(usdc(2.5));
      const over = await intent(usdc(2.9));
      await expect(vault.pay(over.value, over.signature)).to.be.revertedWithCustomError(vault, "ExceedsDailyLimit");

      await time.increase(ONE_DAY);
      expect(await vault.remainingToday(agent.address)).to.equal(usdc(20));
      const fresh = await intent(usdc(2.9));
      await expect(vault.pay(fresh.value, fresh.signature)).to.emit(vault, "PaymentExecuted");
    });

    it("stops spending when the agent is paused, and resumes when re-enabled", async () => {
      const { vault, agent, intent } = await loadFixture(fixture);
      await vault.setAgentActive(agent.address, false);
      const a = await intent(usdc(1));
      await expect(vault.pay(a.value, a.signature)).to.be.revertedWithCustomError(vault, "AgentInactive");
      await vault.setAgentActive(agent.address, true);
      await expect(vault.pay(a.value, a.signature)).to.emit(vault, "PaymentExecuted");
    });

    it("stops every agent when the owner hits the kill switch", async () => {
      const { vault, intent } = await loadFixture(fixture);
      await vault.setOwnerPaused(true);
      const a = await intent(usdc(1));
      await expect(vault.pay(a.value, a.signature)).to.be.revertedWithCustomError(vault, "OwnerIsPaused");
    });

    it("refuses to pay beyond the owner's balance", async () => {
      const { owner, vault, intent } = await loadFixture(fixture);
      await vault.withdraw(usdc(499.5), owner.address);
      const a = await intent(usdc(1));
      await expect(vault.pay(a.value, a.signature)).to.be.revertedWithCustomError(vault, "InsufficientBalance");
    });

    it("works with smart-contract agents (ERC-1271)", async () => {
      const { vault, payee, policy, domain } = await loadFixture(fixture);
      const signer = ethers.Wallet.createRandom();
      const smart = await (await ethers.getContractFactory("SmartAgent")).deploy(signer.address);
      const agentAddr = await smart.getAddress();
      await vault.registerAgent(agentAddr, policy, [payee.address], "Smart agent", "");
      const now = await time.latest();
      const value = {
        agent: agentAddr, payee: payee.address, amount: usdc(1), nonce: ethers.hexlify(ethers.randomBytes(32)),
        validAfter: 0, validBefore: now + 300, resource: ethers.ZeroHash,
      };
      const signature = await signer.signTypedData(domain, types, value);
      await expect(vault.pay(value, signature)).to.emit(vault, "PaymentExecuted");
    });

    it("checkIntent mirrors pay without changing state", async () => {
      const { vault, intent } = await loadFixture(fixture);
      const ok = await intent(usdc(1));
      expect(await vault.checkIntent(ok.value, ok.signature)).to.equal(false);
      const big = await intent(usdc(4));
      expect(await vault.checkIntent(big.value, big.signature)).to.equal(true);
      const bad = await intent(usdc(9));
      await expect(vault.checkIntent(bad.value, bad.signature)).to.be.revertedWithCustomError(vault, "ExceedsPerPaymentLimit");
      expect(await vault.nonceUsed(ok.value.agent, ok.value.nonce)).to.equal(false);
    });
  });

  describe("human approval", () => {
    async function openRequest() {
      const f = await loadFixture(fixture);
      const { value, signature } = await f.intent(usdc(4));
      await expect(f.vault.pay(value, signature)).to.emit(f.vault, "ApprovalRequested");
      return { ...f, value };
    }

    it("opens a request instead of paying at or above the threshold", async () => {
      const { owner, vault, token, payee } = await openRequest();
      expect(await token.balanceOf(payee.address)).to.equal(0);
      const r = await vault.getRequest(1);
      expect(r.owner).to.equal(owner.address);
      expect(r.status).to.equal(1n);
    });

    it("pays when the owner approves", async () => {
      const { owner, vault, token, payee, agent } = await openRequest();
      await expect(vault.approveRequest(1)).to.emit(vault, "ApprovalResolved").withArgs(1, owner.address, true);
      expect(await token.balanceOf(payee.address)).to.equal(usdc(4));
      expect(await vault.remainingToday(agent.address)).to.equal(usdc(16));
      await expect(vault.approveRequest(1)).to.be.revertedWithCustomError(vault, "RequestNotPending");
    });

    it("does nothing when the owner rejects", async () => {
      const { vault, token, payee } = await openRequest();
      await vault.rejectRequest(1);
      expect(await token.balanceOf(payee.address)).to.equal(0);
      expect((await vault.getRequest(1)).status).to.equal(3n);
    });

    it("only the owner can resolve, and requests expire after a day", async () => {
      const { other, vault } = await openRequest();
      await expect(vault.connect(other).approveRequest(1)).to.be.revertedWithCustomError(vault, "NotAgentOwner");
      await time.increase(ONE_DAY + 1);
      await expect(vault.approveRequest(1)).to.be.revertedWithCustomError(vault, "RequestExpired");
    });
  });
});
