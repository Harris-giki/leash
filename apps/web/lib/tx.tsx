"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useWriteContract } from "wagmi";
import { BaseError, UserRejectedRequestError } from "viem";
import { explainVaultError } from "@leash/sdk";
import { browserClient } from "./events";

// Loose on purpose: callers pass typed abi/functionName/args; wagmi re-checks at runtime.
type WriteParams = { address: `0x${string}`; abi: readonly unknown[]; functionName: string; args?: readonly unknown[] };

export interface TxState {
  busy?: string;
  error?: string;
  done?: string;
  hash?: string;
}

/** Send a transaction, wait for it to land, refresh on-chain reads, and explain failures plainly. */
export function useTx() {
  const { writeContractAsync } = useWriteContract();
  const qc = useQueryClient();
  const [state, setState] = useState<TxState>({});

  async function run(label: string, params: WriteParams, doneLabel = "Done") {
    setState({ busy: label });
    try {
      const hash = await writeContractAsync(params as never);
      const receipt = await browserClient.waitForTransactionReceipt({ hash, timeout: 90_000 });
      if (receipt.status !== "success") throw new Error("The transaction reverted on-chain.");
      setState({ done: doneLabel, hash });
      await qc.invalidateQueries();
      return { hash, receipt };
    } catch (err) {
      const rejected = err instanceof BaseError && err.walk((e) => e instanceof UserRejectedRequestError);
      setState({ error: rejected ? "You cancelled the transaction in your wallet." : explainVaultError(err) });
      return null;
    }
  }

  return { run, state, reset: () => setState({}) };
}

export function TxNote({ state }: { state: TxState }) {
  if (state.busy) return <p className="text-sm text-muted">{state.busy}… confirm in your wallet.</p>;
  if (state.error) return <p className="text-sm text-bad">{state.error}</p>;
  if (state.done) return <p className="text-sm text-ok">{state.done}.</p>;
  return null;
}
