import {
  BaseError,
  ContractFunctionRevertedError,
  decodeEventLog,
  type Address,
  type Chain,
  type PublicClient,
  type WalletClient,
} from "viem";
import { leashVaultAbi } from "./abi.js";
import {
  LEASH_SCHEME,
  VAULT_ERROR_MESSAGES,
  X402_VERSION,
  deserializeIntent,
  resourceHash,
  type LeashNetwork,
  type PaymentPayload,
  type PaymentRequirements,
  type SettlementResponse,
  type VerifyResponse,
} from "./core.js";

export interface FacilitatorConfig {
  network: LeashNetwork;
  vault: Address;
  publicClient: PublicClient;
  /** Pays gas to submit payments. It never touches user funds. */
  walletClient: WalletClient;
  chain: Chain;
}

/** Turn a revert from LeashVault into a short, readable reason. */
export function explainVaultError(err: unknown): string {
  if (err instanceof BaseError) {
    const revert = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) {
      const name = revert.data?.errorName;
      if (name) return VAULT_ERROR_MESSAGES[name] ?? name;
    }
    return err.shortMessage;
  }
  return err instanceof Error ? err.message : String(err);
}

/** Error name only, for machine-readable `invalidReason` fields. */
export function vaultErrorName(err: unknown): string | undefined {
  if (err instanceof BaseError) {
    const revert = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) return revert.data?.errorName;
  }
  return undefined;
}

/**
 * An x402 facilitator for the `leash` scheme. It checks a signed intent against the
 * seller's requirements and the vault's on-chain rules, then submits it and pays gas.
 */
export function createFacilitator(cfg: FacilitatorConfig) {
  function matchRequirements(p: PaymentPayload, req: PaymentRequirements): string | null {
    if (p.x402Version !== X402_VERSION) return "unsupported_x402_version";
    if (p.scheme !== LEASH_SCHEME || req.scheme !== LEASH_SCHEME) return "unsupported_scheme";
    if (p.network !== cfg.network || req.network !== cfg.network) return "invalid_network";
    if (req.extra.vault.toLowerCase() !== cfg.vault.toLowerCase()) return "unknown_vault";
    const i = p.payload.intent;
    if (i.payee.toLowerCase() !== req.payTo.toLowerCase()) return "payee_mismatch";
    if (BigInt(i.amount) < BigInt(req.maxAmountRequired)) return "insufficient_amount";
    if (i.resource.toLowerCase() !== resourceHash(req.resource).toLowerCase()) return "resource_mismatch";
    return null;
  }

  async function verify(payload: PaymentPayload, requirements: PaymentRequirements): Promise<VerifyResponse> {
    const mismatch = matchRequirements(payload, requirements);
    const payer = payload?.payload?.intent?.agent;
    if (mismatch) return { isValid: false, invalidReason: mismatch, payer };
    try {
      const needsApproval = await cfg.publicClient.readContract({
        address: cfg.vault,
        abi: leashVaultAbi,
        functionName: "checkIntent",
        args: [deserializeIntent(payload.payload.intent), payload.payload.signature],
      });
      return { isValid: true, payer, needsApproval };
    } catch (err) {
      return {
        isValid: false,
        invalidReason: vaultErrorName(err) ?? "policy_check_failed",
        payer,
      };
    }
  }

  async function settle(payload: PaymentPayload, requirements: PaymentRequirements): Promise<SettlementResponse> {
    const v = await verify(payload, requirements);
    const base = { network: cfg.network, payer: payload.payload.intent.agent };
    if (!v.isValid) {
      return { ...base, success: false, status: "paid", transaction: null, errorReason: v.invalidReason };
    }
    const intent = deserializeIntent(payload.payload.intent);
    try {
      const { request } = await cfg.publicClient.simulateContract({
        address: cfg.vault,
        abi: leashVaultAbi,
        functionName: "pay",
        args: [intent, payload.payload.signature],
        account: cfg.walletClient.account!,
        chain: cfg.chain,
      });
      const hash = await cfg.walletClient.writeContract(request);
      const receipt = await cfg.publicClient.waitForTransactionReceipt({ hash, timeout: 60_000 });
      if (receipt.status !== "success") {
        return { ...base, success: false, status: "paid", transaction: hash, errorReason: "transaction_reverted" };
      }
      for (const log of receipt.logs) {
        if (log.address.toLowerCase() !== cfg.vault.toLowerCase()) continue;
        try {
          const ev = decodeEventLog({ abi: leashVaultAbi, data: log.data, topics: log.topics });
          if (ev.eventName === "ApprovalRequested") {
            return {
              ...base,
              success: true,
              status: "approval_pending",
              transaction: hash,
              requestId: (ev.args as { requestId: bigint }).requestId.toString(),
            };
          }
        } catch {
          /* not a vault event we care about */
        }
      }
      return { ...base, success: true, status: "paid", transaction: hash };
    } catch (err) {
      return {
        ...base,
        success: false,
        status: "paid",
        transaction: null,
        errorReason: vaultErrorName(err) ?? explainVaultError(err),
        ...(process.env.LEASH_DEBUG ? { debug: String(err) } : {}),
      };
    }
  }

  function supported() {
    return { kinds: [{ x402Version: X402_VERSION, scheme: LEASH_SCHEME, network: cfg.network, extra: { vault: cfg.vault } }] };
  }

  return { verify, settle, supported };
}

export type LeashFacilitator = ReturnType<typeof createFacilitator>;
