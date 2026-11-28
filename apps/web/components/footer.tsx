import Link from "next/link";
import { Logo } from "./nav";
import { config } from "@/lib/config";

const cols = [
  {
    title: "Product",
    links: [
      { label: "Home", href: "/" },
      { label: "Playground", href: "/playground" },
      { label: "Dashboard", href: "/dashboard" },
    ],
  },
  {
    title: "Developers",
    links: [
      { label: "Documentation", href: "/docs" },
      { label: "Quickstart", href: "/docs/quickstart" },
      { label: "Contract on Snowtrace", href: `${config.explorer}/address/${config.vault}`, external: true },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
        <div className="flex flex-col gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo />
            <span className="font-wordmark text-xl uppercase tracking-[0.06em]">Leash</span>
          </Link>
          <p className="max-w-xs text-sm text-muted">Spending rules for AI agents. Paid per request over x402, enforced on Avalanche.</p>
        </div>
        {cols.map((c) => (
          <div key={c.title} className="flex flex-col gap-3">
            <span className="label">{c.title}</span>
            {c.links.map((l) =>
              "external" in l && l.external ? (
                <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="text-sm text-ink/80 hover:text-ink">
                  {l.label} ↗
                </a>
              ) : (
                <Link key={l.label} href={l.href} className="text-sm text-ink/80 hover:text-ink">
                  {l.label}
                </Link>
              ),
            )}
          </div>
        ))}
        <div className="flex flex-col gap-3">
          <span className="label">Built by</span>
          <span className="text-sm text-ink">Muhammad Haris</span>
          <span className="text-sm text-muted">CS Undergrad @ GIKI</span>
          <a href="mailto:harris.giki@gmail.com" className="text-sm text-ink/80 hover:text-ink">harris.giki@gmail.com</a>
          <a href="https://www.linkedin.com/in/harris-giki/" target="_blank" rel="noreferrer" className="text-sm text-ink/80 hover:text-ink">
            LinkedIn ↗
          </a>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6">
          <span className="text-xs text-muted">© 2026 Leash. Built for the Team1 Pakistan Basecamp Hackathon at GIKI.</span>
          <span className="label flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-ok" /> Live on Avalanche Fuji
          </span>
        </div>
      </div>
    </footer>
  );
}
