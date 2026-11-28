import Link from "next/link";
import { Hero } from "@/components/home/hero";
import { Idea } from "@/components/home/idea";
import { Flow } from "@/components/home/flow";
import { Live, PaymentStrip } from "@/components/home/live";
import { Code } from "@/components/code";

const AGENT = `import { createLeashFetch } from "@leash/sdk";
import { privateKeyToAccount } from "viem/accounts";

const pay = createLeashFetch({ account: privateKeyToAccount(process.env.LEASH_AGENT_KEY) });
const res = await pay("https://api.example.com/v1/prices");`;

const SELLER = `import { withPayment } from "@leash/sdk";

export const GET = withPayment(paywall, { price: "$0.01", description: "Live prices" },
  async () => Response.json(await getPrices()));`;

const BUILD_STEPS = [
  { t: "Create an agent", d: "In the dashboard, give it rules and copy its key." },
  { t: "Wrap fetch", d: "createLeashFetch pays automatically when an API answers 402." },
  { t: "Charge for your API", d: "withPayment puts a price on any route. You are paid in USDC." },
];

export default function Home() {
  return (
    <>
      <Hero />
      <Idea />
      <PaymentStrip />
      <Flow />
      <Live />

      <section id="build" className="border-b border-line">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="flex flex-col gap-6">
            <span className="label">For developers</span>
            <h2 className="text-[clamp(34px,4.6vw,56px)] leading-[1.06]">
              Add it in <span className="text-glow">three lines</span>.
            </h2>
            <p className="text-lg text-muted">One SDK for both sides of the payment. The hosted facilitator settles on-chain and pays the gas.</p>
            <ol className="mt-2 flex flex-col gap-5">
              {BUILD_STEPS.map((s, i) => (
                <li key={s.t} className="flex items-start gap-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-panel font-mono text-[11px] text-accent">{i + 1}</span>
                  <span className="flex flex-col gap-1">
                    <span className="text-[15px]">{s.t}</span>
                    <span className="text-sm text-muted">{s.d}</span>
                  </span>
                </li>
              ))}
            </ol>
            <Link href="/docs/quickstart" className="btn-ghost mt-2 self-start px-4 py-2">Follow the quickstart</Link>
          </div>
          <div className="flex min-w-0 flex-col">
            <Code code={AGENT} lang="ts" title="agent.ts" />
            <Code code={SELLER} lang="ts" title="app/api/prices/route.ts" />
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="bg-dots mask-fade absolute inset-0" />
        <div className="relative mx-auto flex max-w-7xl flex-col items-center px-4 py-28 text-center sm:px-6">
          <h2 className="max-w-3xl text-[clamp(38px,5.6vw,68px)] leading-[1.04]">
            Watch it <span className="text-glow">stop</span> a payment.
          </h2>
          <p className="mt-5 max-w-xl text-lg text-muted">Run the public demo agent. No wallet, no sign-up. Its key is public and the rules still hold.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/playground" className="btn-primary px-5 py-2.5">Open the playground</Link>
            <Link href="/dashboard" className="btn-ghost px-5 py-2.5">Create your own agent</Link>
          </div>
        </div>
      </section>
    </>
  );
}
