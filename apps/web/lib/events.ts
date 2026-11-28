"use client";

import { useQuery } from "@tanstack/react-query";
import { createPublicClient, decodeEventLog, http, type Address, type Hex } from "viem";
import { leashVaultAbi } from "@leash/sdk";
import { config, isDeployed } from "./config";

export const browserClient = createPublicClient({ chain: config.chain, transport: http(config.browserRpcUrl, { batch: { wait: 20 } }) });

export interface VaultEvent {
  name: string;
  args: Record<string, unknown>;
  blockNumber: bigint;
  txHash: Hex;
  logIndex: number;
}

interface RawLog {
  topics: Hex[];
  data: Hex;
  blockNumber: bigint | string;
  transactionHash: Hex;
  logIndex: number | string;
}

// The public Fuji RPC allows at most 100 blocks per eth_getLogs call.
const RPC_CHUNK = 99n;
// Read at most this many recent blocks from the RPC; older history comes from the indexer.
const RPC_WINDOW = 600n;

const toBig = (v: bigint | string) => (typeof v === "bigint" ? v : BigInt(v));
const toNum = (v: number | string) => (typeof v === "number" ? v : parseInt(v, v.startsWith("0x") ? 16 : 10));

function decode(l: RawLog): VaultEvent | null {
  try {
    const ev = decodeEventLog({ abi: leashVaultAbi, data: l.data, topics: l.topics as [Hex, ...Hex[]] });
    return {
      name: ev.eventName,
      args: (ev.args ?? {}) as Record<string, unknown>,
      blockNumber: toBig(l.blockNumber),
      txHash: l.transactionHash,
      logIndex: toNum(l.logIndex),
    };
  } catch {
    return null;
  }
}

async function rpcRange(from: bigint, to: bigint): Promise<VaultEvent[]> {
  const out: VaultEvent[] = [];
  const ranges: [bigint, bigint][] = [];
  for (let s = from; s <= to; s += RPC_CHUNK + 1n) ranges.push([s, s + RPC_CHUNK > to ? to : s + RPC_CHUNK]);
  for (let i = 0; i < ranges.length; i += 3) {
    const batch = await Promise.all(
      ranges.slice(i, i + 3).map(([a, b]) => browserClient.getLogs({ address: config.vault, fromBlock: a, toBlock: b }).catch(() => [])),
    );
    for (const logs of batch) for (const l of logs) {
      const e = decode(l as unknown as RawLog);
      if (e) out.push(e);
    }
  }
  return out;
}

let cache: { to: bigint; events: Map<string, VaultEvent> } | null = null;
const key = (e: VaultEvent) => `${e.txHash}-${e.logIndex}`;

/** Every LeashVault event since deployment: indexer history plus the newest blocks from the RPC. */
export async function loadVaultEvents(): Promise<VaultEvent[]> {
  if (!isDeployed) return [];
  const latest = await browserClient.getBlockNumber();

  if (!cache || latest - cache.to > RPC_WINDOW) {
    const map = cache?.events ?? new Map<string, VaultEvent>();
    const res = await fetch("/api/events").then((r) => r.json() as Promise<{ logs: RawLog[]; indexedTo: number }>).catch(() => null);
    for (const l of res?.logs ?? []) {
      const e = decode(l);
      if (e) map.set(key(e), e);
    }
    const from = latest > RPC_WINDOW ? latest - RPC_WINDOW : config.deployBlock;
    for (const e of await rpcRange(from > config.deployBlock ? from : config.deployBlock, latest)) map.set(key(e), e);
    cache = { to: latest, events: map };
  } else if (latest > cache.to) {
    for (const e of await rpcRange(cache.to + 1n, latest)) cache.events.set(key(e), e);
    cache.to = latest;
  }
  return [...cache.events.values()].sort((a, b) => Number(a.blockNumber - b.blockNumber) || a.logIndex - b.logIndex);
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
