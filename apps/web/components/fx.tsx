"use client";

/**
 * Motion pieces for the landing page, in the spirit of Aceternity UI:
 * split-flap text, spotlight, cursor-spotlight cards, infinite marquee,
 * tracing beam, highlight block, typewriter terminal, number ticker and a
 * section dot-nav. Everything renders complete at rest and respects reduced motion.
 */

import { animate, motion, useInView, useMotionTemplate, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789$#";

/** Departure-board letters that flip through glyphs before settling. */
export function SplitFlap({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (reduce) return;
    const letters = text.split("");
    const settle = letters.map((_, i) => 9 + i * 4);
    let frame = 0;
    let timer: ReturnType<typeof setInterval>;
    const start = setTimeout(() => {
      timer = setInterval(() => {
        frame++;
        setShown(letters.map((c, i) => (c === " " || frame >= settle[i] ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(""));
        if (frame >= settle[settle.length - 1]) clearInterval(timer);
      }, 45);
    }, delay);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
    };
  }, [text, delay, reduce]);

  return (
    <span className={clsx("inline-flex gap-[0.06em]", className)} aria-label={text}>
      {shown.split("").map((c, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="relative inline-flex w-[0.78em] justify-center overflow-hidden rounded-[0.06em] bg-ink text-bg"
        >
          <span className="relative z-10 py-[0.04em]">{c}</span>
          <span className="pointer-events-none absolute inset-x-0 top-1/2 z-20 h-px bg-bg/70" />
        </span>
      ))}
    </span>
  );
}

/** Soft spotlight cone that drifts in from the top-left. */
export function Spotlight({ className }: { className?: string }) {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0.35, x: -80, y: -60 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: 1.6, ease: "easeOut" }}
      className={clsx("pointer-events-none absolute", className)}
    >
      <div className="h-[520px] w-[900px] -rotate-[22deg] rounded-full bg-[radial-gradient(closest-side,rgb(var(--accent)/0.22),transparent)] blur-2xl" />
    </motion.div>
  );
}

/** Card with a radial highlight that follows the cursor. */
export function SpotlightCard({ children, className, innerClassName }: { children: ReactNode; className?: string; innerClassName?: string }) {
  const x = useMotionValue(-200);
  const y = useMotionValue(-200);
  const bg = useMotionTemplate`radial-gradient(260px circle at ${x}px ${y}px, rgb(var(--accent) / 0.14), transparent 70%)`;
  return (
    <div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        x.set(e.clientX - r.left);
        y.set(e.clientY - r.top);
      }}
      onMouseLeave={() => {
        x.set(-200);
        y.set(-200);
      }}
      className={clsx("group relative overflow-hidden rounded-lg border border-line bg-panel transition-colors hover:border-accent/50", className)}
    >
      <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: bg }} />
      <div className={clsx("relative h-full", innerClassName)}>{children}</div>
    </div>
  );
}

/** Endless horizontal ticker. Children are rendered twice for a seamless loop. */
export function Marquee({ children, duration = 40, className }: { children: ReactNode; duration?: number; className?: string }) {
  return (
    <div className={clsx("pause-on-hover relative overflow-hidden", className)}>
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-bg to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-bg to-transparent" />
      <div className="animate-marquee flex w-max gap-3" style={{ ["--marquee-duration" as string]: `${duration}s` }}>
        <div className="flex gap-3">{children}</div>
        <div className="flex gap-3" aria-hidden="true">
          {children}
        </div>
      </div>
    </div>
  );
}

/** Vertical beam beside a list that fills as the reader scrolls through it. */
export function TracingBeam({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 55%"] });
  const fill = useSpring(useTransform(scrollYProgress, [0, 1], ["0%", "100%"]), { stiffness: 140, damping: 26 });
  return (
    <div ref={ref} className={clsx("relative pl-10", className)}>
      <div aria-hidden="true" className="absolute left-3 top-1 bottom-1 w-px bg-line">
        <motion.div className="w-px bg-gradient-to-b from-accent via-accent to-transparent" style={{ height: fill }} />
        <motion.div
          className="absolute -left-[5px] h-[11px] w-[11px] rounded-full border-2 border-accent bg-bg shadow-[0_0_12px_rgb(var(--accent)/0.6)]"
          style={{ top: fill }}
        />
      </div>
      {children}
    </div>
  );
}

/** A word set in a signal-orange block that wipes in. */
export function Highlight({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  return (
    <span ref={ref} className="relative inline-block px-[0.12em]">
      <motion.span
        aria-hidden="true"
        className="absolute inset-0 origin-left bg-accent"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: inView ? 1 : 0 }}
        transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
      />
      <span className={clsx("relative transition-colors delay-300 duration-300", inView ? "text-accent-ink" : "text-ink")}>{children}</span>
    </span>
  );
}

/** Counts up to a value when scrolled into view. */
export function Ticker({ value, prefix = "", decimals = 0 }: { value: number; prefix?: string; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [v, setV] = useState(value);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!inView || reduce) {
      setV(value);
      return;
    }
    const c = animate(0, value, { duration: 1.2, ease: "easeOut", onUpdate: setV });
    return () => c.stop();
  }, [inView, value, reduce]);
  return (
    <span ref={ref} className="num">
      {prefix}
      {v.toFixed(decimals)}
    </span>
  );
}

export interface TermLine {
  t: string;
  tone?: "cmd" | "ok" | "bad" | "wait" | "dim";
}

/** Terminal that types its lines in when it scrolls into view. */
export function Terminal({ lines, title = "agent.ts", className }: { lines: TermLine[]; title?: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-15% 0px" });
  const reduce = useReducedMotion();
  const [count, setCount] = useState(lines.length);
  useEffect(() => {
    if (reduce) return;
    setCount(1);
  }, [reduce]);
  useEffect(() => {
    if (!inView || reduce) return;
    if (count >= lines.length) return;
    const id = setTimeout(() => setCount((c) => c + 1), 420);
    return () => clearTimeout(id);
  }, [inView, count, lines.length, reduce]);
  const tone = { cmd: "text-ink", ok: "text-ok", bad: "text-bad", wait: "text-warn", dim: "text-muted" };
  return (
    <div ref={ref} className={clsx("ticks overflow-hidden rounded-lg border border-line bg-panel", className)}>
      <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-bad/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-warn/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-ok/70" />
        <span className="label ml-2">{title}</span>
      </div>
      <pre className="min-h-[280px] overflow-x-auto p-4 font-mono text-[12.5px] leading-6">
        {lines.slice(0, count).map((l, i) => (
          <div key={i} className={clsx(tone[l.tone ?? "dim"], l.t && i === count - 1 && count < lines.length && "caret")}>
            {l.t || "\u00a0"}
          </div>
        ))}
      </pre>
    </div>
  );
}

/** Fixed dot navigation that tracks which section is on screen. */
export function SectionDots({ ids }: { ids: { id: string; label: string }[] }) {
  const [active, setActive] = useState(ids[0]?.id);
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    ids.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [ids]);
  return (
    <nav aria-label="Sections" className="fixed left-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 xl:flex">
      {ids.map(({ id, label }) => (
        <a key={id} href={`#${id}`} className="group flex items-center gap-3" aria-label={label}>
          <span className={clsx("h-1.5 w-1.5 rounded-full transition-all", active === id ? "scale-150 bg-accent" : "bg-muted/50 group-hover:bg-ink")} />
          <span className={clsx("label opacity-0 transition group-hover:opacity-100", active === id && "text-ink")}>{label}</span>
        </a>
      ))}
    </nav>
  );
}

/** Small upward drift on entry. Content is always visible; only position animates. */
export function Rise({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ y: 18 }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, margin: "-8% 0px" }}
      transition={{ duration: 0.6, delay, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Section heading in the "02 / SYSTEMS" style. */
export function Eyebrow({ n, children }: { n: string; children: ReactNode }) {
  return (
    <p className="label flex items-center gap-2">
      <span className="text-accent">{n}</span>
      <span className="text-muted/60">/</span>
      {children}
    </p>
  );
}
