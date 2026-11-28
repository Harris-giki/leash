import Link from "next/link";
import { Hero } from "@/components/home/hero";
import { Idea } from "@/components/home/idea";
import { Flow } from "@/components/home/flow";
import { Live, PaymentStrip } from "@/components/home/live";

export default function Home() {
  return (
    <>
      <Hero />
      <Idea />
      <PaymentStrip />
      <Flow />
      <Live />

      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="bg-dots mask-fade absolute inset-0" />
        <div className="relative mx-auto flex max-w-7xl flex-col items-center px-4 py-28 text-center sm:px-6">
          <h2 className="max-w-3xl text-[clamp(38px,5.6vw,68px)] leading-[1.04]">
            Watch it <span className="text-glow">stop</span> a payment.
          </h2>
          <p className="mt-5 max-w-xl text-lg text-muted">Run the public demo agent. No wallet, no sign-up. Its key is public and the rules still hold.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/playground" className="moving-border inline-flex items-center gap-2 rounded-md px-6 py-3.5 font-mono text-xs font-medium uppercase tracking-[0.14em] text-white">Open the playground ↗</Link>
            <Link href="/dashboard" className="btn-mono px-6 py-3.5">Create your own agent</Link>
          </div>
        </div>
      </section>
    </>
  );
}
