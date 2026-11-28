"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";

export const DOCS_NAV = [
  {
    group: "Get started",
    items: [
      { href: "/docs", label: "Overview" },
      { href: "/docs/quickstart", label: "Quickstart" },
      { href: "/docs/concepts", label: "How Leash works" },
    ],
  },
  {
    group: "Guides",
    items: [
      { href: "/docs/agents", label: "Build a paying agent" },
      { href: "/docs/sellers", label: "Charge for your API" },
      { href: "/docs/facilitator", label: "The facilitator" },
    ],
  },
  {
    group: "Reference",
    items: [
      { href: "/docs/contracts", label: "LeashVault contract" },
      { href: "/docs/x402", label: "The leash x402 scheme" },
    ],
  },
];

const FLAT = DOCS_NAV.flatMap((g) => g.items);

export function DocsSidebar() {
  const path = usePathname();
  const [q, setQ] = useState("");
  return (
    <nav aria-label="Documentation" className="flex flex-col gap-6">
      <input
        id="docs-search"
        type="search"
        placeholder="Search docs"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="field py-1.5 text-[13px]"
      />
      {DOCS_NAV.map((g) => {
        const items = g.items.filter((i) => i.label.toLowerCase().includes(q.toLowerCase()));
        if (!items.length) return null;
        return (
          <div key={g.group} className="flex flex-col gap-1">
            <span className="label mb-1.5">{g.group}</span>
            {items.map((i) => {
              const active = path === i.href;
              return (
                <Link
                  key={i.href}
                  href={i.href}
                  className={clsx(
                    "relative rounded-r-md border-l py-1.5 pl-3 text-[13.5px] transition",
                    active ? "border-accent bg-accent/5 text-accent" : "border-line text-muted hover:border-ink/30 hover:text-ink",
                  )}
                >
                  {i.label}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

/** "On this page" list built from the h2/h3 headings, highlighting the one in view. */
export function DocsToc() {
  const path = usePathname();
  const [items, setItems] = useState<{ id: string; text: string; level: number }[]>([]);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const root = document.getElementById("docs-content");
    if (!root) return;
    const hs = Array.from(root.querySelectorAll("h2, h3")) as HTMLElement[];
    hs.forEach((h) => {
      if (!h.id) h.id = h.textContent!.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    });
    setItems(hs.map((h) => ({ id: h.id, text: h.textContent || "", level: h.tagName === "H2" ? 2 : 3 })));
    const obs = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-80px 0px -65% 0px" },
    );
    hs.forEach((h) => obs.observe(h));
    return () => obs.disconnect();
  }, [path]);

  if (!items.length) return null;
  return (
    <nav aria-label="On this page" className="flex flex-col gap-1">
      <span className="mb-2 text-[13px] text-ink">On this page</span>
      {items.map((i) => (
        <a
          key={i.id}
          href={`#${i.id}`}
          className={clsx("py-1 text-[13px] transition", i.level === 3 && "pl-3", active === i.id ? "text-accent" : "text-muted hover:text-ink")}
        >
          {i.text}
        </a>
      ))}
    </nav>
  );
}

export function DocsPager() {
  const path = usePathname();
  const i = FLAT.findIndex((x) => x.href === path);
  const prev = i > 0 ? FLAT[i - 1] : null;
  const next = i >= 0 && i < FLAT.length - 1 ? FLAT[i + 1] : null;
  return (
    <div className="mt-16 grid gap-3 border-t border-line pt-8 sm:grid-cols-2">
      {prev ? (
        <Link href={prev.href} className="card flex flex-col gap-1 p-4 transition hover:border-accent/50">
          <span className="label">Previous</span>
          <span className="text-sm">{prev.label}</span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link href={next.href} className="card flex flex-col items-end gap-1 p-4 text-right transition hover:border-accent/50">
          <span className="label">Next</span>
          <span className="text-sm">{next.label}</span>
        </Link>
      )}
    </div>
  );
}

/* ---------------- content building blocks (usable from server pages) ---------------- */

export function DocHead({ group, title, lead }: { group: string; title: string; lead: string }) {
  return (
    <header className="mb-8 border-b border-line pb-8">
      <span className="label">{group}</span>
      <h1 className="mt-3 text-5xl">{title}</h1>
      <p className="mt-3 text-lg text-muted">{lead}</p>
    </header>
  );
}

export function Callout({ kind = "note", title, children }: { kind?: "note" | "warn" | "tip"; title: string; children: ReactNode }) {
  const tone = kind === "warn" ? "border-warn/40 text-warn" : kind === "tip" ? "border-ok/40 text-ok" : "border-accent/40 text-accent";
  return (
    <div className={clsx("my-6 rounded-md border bg-panel/70 px-4 py-3.5 backdrop-blur-sm", tone.split(" ")[0])}>
      <div className={clsx("text-sm font-medium", tone.split(" ")[1])}>{title}</div>
      <div className="mt-1 text-sm leading-6 text-ink/80 [&_p]:my-1 [&_code]:rounded [&_code]:bg-sunk [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.85em]">{children}</div>
    </div>
  );
}

/** Numbered vertical steps joined by a line. */
export function Steps({ children }: { children: ReactNode }) {
  return <ol className="relative my-8 ml-3 !list-none border-l border-line !pl-0 [counter-reset:step]">{children}</ol>;
}

export function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="relative mb-10 pl-8 [counter-increment:step] last:mb-0 before:absolute before:-left-[13px] before:top-0 before:flex before:h-[26px] before:w-[26px] before:items-center before:justify-center before:rounded-full before:border before:border-line before:bg-panel before:font-mono before:text-[11px] before:text-accent before:content-[counter(step)]">
      <h3 className="!mt-0 text-lg">{title}</h3>
      <div className="[&>p:first-child]:mt-2">{children}</div>
    </li>
  );
}

export function CardGrid({ cards }: { cards: { href: string; title: string; body: string; label?: string }[] }) {
  return (
    <div className="my-6 grid gap-3 sm:grid-cols-2">
      {cards.map((c) => (
        <Link key={c.href} href={c.href} className="card ticks group flex flex-col gap-2 p-5 no-underline transition hover:border-accent/50">
          {c.label && <span className="label">{c.label}</span>}
          <span className="text-[15px] text-ink">{c.title} <span className="text-muted transition group-hover:translate-x-0.5 group-hover:text-accent">→</span></span>
          <span className="text-sm text-muted">{c.body}</span>
        </Link>
      ))}
    </div>
  );
}
