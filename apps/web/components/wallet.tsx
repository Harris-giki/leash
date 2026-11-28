"use client";

import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { config, shortAddr } from "@/lib/config";

export function WalletButton() {
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();

  if (!isConnected) {
    const injected = connectors[0];
    return (
      <div className="flex items-center gap-2">
        {error && <span className="hidden text-xs text-bad sm:inline">No wallet found</span>}
        <button className="btn-primary" disabled={isPending || !injected} onClick={() => injected && connect({ connector: injected })}>
          {isPending ? "Connecting…" : "Connect wallet"}
        </button>
      </div>
    );
  }
  if (chainId !== config.chain.id) {
    return (
      <button className="btn-primary" onClick={() => switchChain({ chainId: config.chain.id })}>
        Switch to Fuji
      </button>
    );
  }
  return (
    <button className="btn-ghost font-mono text-xs" onClick={() => disconnect()} title="Disconnect">
      <span className="h-2 w-2 rounded-full bg-ok" />
      {shortAddr(address)}
    </button>
  );
}

/** Shown in place of owner-only UI when no wallet is connected. */
export function ConnectPrompt({ title, body }: { title: string; body: string }) {
  return (
    <div className="card flex flex-col items-start gap-3 p-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="max-w-prose text-muted">{body}</p>
      <WalletButton />
    </div>
  );
}
