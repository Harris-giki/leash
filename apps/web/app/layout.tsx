import type { Metadata, Viewport } from "next";
import { Anton, IBM_Plex_Mono, IBM_Plex_Sans, IBM_Plex_Sans_Condensed } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Nav } from "@/components/nav";
import { themeScript } from "@/components/theme";

const display = IBM_Plex_Sans_Condensed({ subsets: ["latin"], variable: "--font-display", weight: ["400", "500", "600"] });
const sans = IBM_Plex_Sans({ subsets: ["latin"], variable: "--font-sans", weight: ["400", "500", "600"] });
const mono = IBM_Plex_Mono({ subsets: ["latin"], variable: "--font-mono", weight: ["400", "500"] });
const wordmark = Anton({ subsets: ["latin"], variable: "--font-wordmark", weight: "400" });

export const metadata: Metadata = {
  title: "Leash",
  description:
    "Give your AI agents money with rules. On-chain budgets, merchant allow-lists and human approvals, paid per request over x402 on Avalanche.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${display.variable} ${sans.variable} ${mono.variable} ${wordmark.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen">
        <div aria-hidden="true" className="bg-grid mask-fade-b pointer-events-none fixed inset-x-0 top-0 -z-10 h-[520px]" />
        <Providers>
          <Nav />
          <main className="mx-auto w-full max-w-7xl px-4 pb-24 sm:px-8">{children}</main>
          <footer className="border-t border-line">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 sm:px-8">
              <span className="label">Leash · Avalanche Fuji testnet · test funds only</span>
              <span className="label">x402 / ERC-8004 / LeashVault</span>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
