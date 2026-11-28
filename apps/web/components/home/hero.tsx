"use client";

import Link from "next/link";
import { Eyebrow, SplitFlap, Spotlight } from "@/components/fx";

/** Departure-board LEASH over a spotlit blueprint grid. */
export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div aria-hidden="true" className="bg-grid mask-fade absolute inset-0" />
      <Spotlight className="-left-40 -top-40" />
      <div className="relative mx-auto flex max-w-7xl flex-col gap-10 px-4 pb-16 pt-14 sm:px-6 sm:pt-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Eyebrow n="00">Agent payments on Avalanche</Eyebrow>
          <span className="label flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-ok" />
            </span>
            Live on Fuji
          </span>
        </div>

        <h1 className="sr-only">Leash: spending rules for AI agents</h1>
        <div className="font-wordmark text-[clamp(84px,17vw,248px)] leading-none" aria-hidden="true">
          <SplitFlap text="LEASH" delay={150} />
        </div>

        <div className="flex flex-col gap-6">
          <p className="font-display text-[clamp(30px,3.8vw,52px)] font-medium uppercase leading-[1.0] tracking-tight">
            Give your AI agent a budget,{" "}
            <br className="hidden sm:block" />
            <span className="text-muted">not your card.</span>
          </p>
          <p className="max-w-md text-lg text-muted">Agents pay per request. You set the limits on-chain.</p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/playground"
              className="moving-border inline-flex items-center gap-2 rounded-md px-5 py-3 font-mono text-xs font-medium uppercase tracking-[0.14em] text-white"
            >
              Try the demo <span aria-hidden="true">↗</span>
            </Link>
            <Link href="/dashboard" className="btn-mono px-5 py-3">Dashboard</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
