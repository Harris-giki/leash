"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { WalletButton } from "./wallet";
import { ThemeToggle } from "./theme";

const links = [
  { href: "/", label: "Home" },
  { href: "/playground", label: "Playground" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/docs", label: "Docs" },
];

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="6" fill="rgb(var(--accent))" />
      <path d="M10 8v12a4 4 0 0 0 4 4h8" stroke="#fff" strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <circle cx="22" cy="24" r="2.6" fill="#fff" />
    </svg>
  );
}

const isActive = (path: string | null, href: string) => (href === "/" ? path === "/" : path?.startsWith(href));

export function Nav() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-8 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo />
          <span className="font-wordmark text-xl uppercase tracking-[0.06em]">Leash</span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded px-3 py-1.5 font-mono text-[12px] uppercase tracking-[0.12em] transition ${isActive(path, l.href) ? "text-accent" : "text-muted hover:text-ink"}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <WalletButton />
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-2 md:hidden">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={`rounded-md px-3 py-1 text-sm ${isActive(path, l.href) ? "bg-sunk text-ink" : "text-muted"}`}>
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
