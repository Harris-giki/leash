"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { WalletButton } from "./wallet";
import { ThemeToggle } from "./theme";

const links = [
  { href: "/dashboard", label: "Dashboard", n: "01" },
  { href: "/playground", label: "Playground", n: "02" },
  { href: "/docs", label: "Developers", n: "03" },
];

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="6" fill="rgb(var(--accent))" />
      <path d="M10 8v12a4 4 0 0 0 4 4h8" stroke="rgb(var(--accent-ink))" strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <circle cx="22" cy="24" r="2.6" fill="rgb(var(--accent-ink))" />
    </svg>
  );
}

export function Nav() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo />
          <span className="font-wordmark text-xl uppercase tracking-[0.06em]">Leash</span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => {
            const active = path?.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`group flex items-baseline gap-1.5 rounded px-3 py-1.5 font-mono text-[12px] uppercase tracking-[0.12em] transition ${
                  active ? "text-ink" : "text-muted hover:text-ink"
                }`}
              >
                <span className={active ? "text-accent" : "text-muted/60 group-hover:text-accent"}>{l.n}</span>
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <WalletButton />
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`rounded px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] ${path?.startsWith(l.href) ? "bg-sunk text-ink" : "text-muted"}`}
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
