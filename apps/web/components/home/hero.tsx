"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";

/** A square of dots that pulses in waves, with a lit "L" glyph in the middle. */
function DotMatrix() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const N = 15;
    const size = 220;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);
    const gap = size / N;
    const glyph = new Set<string>();
    for (let y = 3; y <= 11; y++) glyph.add(`5,${y}`);
    for (let x = 5; x <= 10; x++) glyph.add(`${x},11`);
    glyph.add("10,10");

    let raf = 0;
    const draw = (t: number) => {
      const css = getComputedStyle(document.documentElement);
      const accent = css.getPropertyValue("--accent").trim().split(/\s+/).join(",");
      const ink = css.getPropertyValue("--ink").trim().split(/\s+/).join(",");
      ctx.clearRect(0, 0, size, size);
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const cx = gap * x + gap / 2;
          const cy = gap * y + gap / 2;
          const d = Math.hypot(x - 7, y - 7);
          const wave = reduce ? 0 : (Math.sin(d * 0.9 - t / 520) + 1) / 2;
          if (glyph.has(`${x},${y}`)) {
            ctx.fillStyle = `rgba(${accent},${0.75 + wave * 0.25})`;
            ctx.beginPath();
            ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = `rgba(${ink},${0.08 + wave * 0.16})`;
            ctx.beginPath();
            ctx.arc(cx, cy, 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [reduce]);

  return (
    <div className="relative mx-auto h-[150px] w-[150px] rounded-2xl border border-line bg-panel/70 p-3 shadow-[0_0_80px_-20px_rgb(var(--accent)/0.55)] sm:h-[170px] sm:w-[170px]">
      <canvas ref={ref} className="h-full w-full" aria-hidden="true" />
    </div>
  );
}

const STACK = ["Avalanche", "x402", "ERC-8004", "USDC", "EIP-712", "Solidity"];

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div aria-hidden="true" className="bg-dots mask-fade absolute inset-0" />
      <div className="relative mx-auto flex max-w-7xl flex-col items-center px-4 pb-16 pt-16 text-center sm:px-6 sm:pt-24">
        <DotMatrix />
        <h1 className="mt-10 max-w-4xl text-[clamp(40px,6.4vw,78px)] leading-[1.04]">
          Give your AI agent a <span className="text-glow">budget</span>, not your card.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted">
          Agents pay for APIs one request at a time. You set the spending rules on the blockchain. The agent never holds your money.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link href="/playground" className="btn-primary px-5 py-2.5">Try the live demo</Link>
          <Link href="/docs" className="btn-ghost px-5 py-2.5">Read the docs</Link>
        </div>
      </div>
      <div className="relative border-t border-line">
        <div className="mx-auto grid max-w-7xl grid-cols-3 px-4 sm:px-6 md:grid-cols-[auto_repeat(6,minmax(0,1fr))]">
          <span className="col-span-3 flex items-center py-4 text-sm text-muted md:col-span-1 md:pr-8">Built on open standards</span>
          {STACK.map((s) => (
            <span key={s} className="flex items-center justify-center border-l border-line py-4 font-mono text-[13px] text-ink/80">
              {s}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
