"use client";

import { useQuery } from "@tanstack/react-query";
import { createPublicClient, decodeEventLog, http, type Address, type Hex } from "viem";
import { leashVaultAbi } from "@leash/sdk";
import { config, isDeployed } from "./config";

export const browserClient = createPublicClient({ chain: config.chain, transport: http(config.rpcUrl) });

export interface VaultEvent {
  name: string;
  args: Record<string, unknown>;
  blockNumber: bigint;
  txHash: Hex;
  logIndex: number;
}

// The public Fuji RPC caps eth_getLogs ranges, so read in chunks.
const CHUNK = 2000n;
let cache: { to: bigint; events: VaultEvent[] } | null = null;

async function fetchRange(from: bigint, to: bigint): Promise<VaultEvent[]> {
  const ranges: [bigint, bigint][] = [];
  for (let s = from; s <= to; s += CHUNK) ranges.push([s, s + CHUNK - 1n > to ? to : s + CHUNK - 1n]);
  const out: VaultEvent[] = [];
  // Small batches keep us under public RPC rate limits.
  for (let i = 0; i < ranges.length; i += 6) {
    const batch = await Promise.all(
      ranges.slice(i, i + 6).map(([a, b]) => browserClient.getLogs({ address: config.vault, fromBlock: a, toBlock: b })),
    );
    for (const logs of batch) {
      for (const log of logs) {
        try {
          const ev = decodeEventLog({ abi: leashVaultAbi, data: log.data, topics: log.topics });
          out.push({
            name: ev.eventName,
            args: (ev.args ?? {}) as Record<string, unknown>,
            blockNumber: log.blockNumber!,
            txHash: log.transactionHash!,
            logIndex: log.logIndex!,
          });
        } catch {
          /* unknown log */
        }
      }
    }
  }
  return out;
}

/** Every LeashVault event since deployment, refreshed incrementally. */
export async function loadVaultEvents(): Promise<VaultEvent[]> {
  if (!isDeployed) return [];
  const latest = await browserClient.getBlockNumber();
  const from = cache ? cache.to + 1n : config.deployBlock;
  if (from > latest) return cache?.events ?? [];
  const fresh = await fetchRange(from, latest);
  const events = [...(cache?.events ?? []), ...fresh];
  cache = { to: latest, events };
  return events;
}

export function useVaultEvents() {
  return useQuery({ queryKey: ["vault-events"], queryFn: loadVaultEvents, refetchInterval: 6000, staleTime: 3000 });
}

const lc = (a: unknown) => String(a ?? "").toLowerCase();

export function eventsForOwner(events: VaultEvent[] | undefined, owner?: Address) {
  if (!events || !owner) return [];
  return events.filter((e) => lc(e.args.owner) === owner.toLowerCase());
}

export function eventsForAgent(events: VaultEvent[] | undefined, agent?: Address) {
  if (!events || !agent) return [];
  return events.filter((e) => lc(e.args.agent) === agent.toLowerCase());
}

export const blockTime = async (n: bigint) => {
  const b = await browserClient.getBlock({ blockNumber: n });
  return new Date(Number(b.timestamp) * 1000);
};
