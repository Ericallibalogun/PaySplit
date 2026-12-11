import Link from "next/link";
import { ChevronDown, ArrowRight } from "lucide-react";
import { Logo } from "@/components/ui";
import { cn } from "@/lib/utils";

/** Landing hero (Figma "Landing Page"). Also the blurred backdrop behind auth modals. */
export function MarketingHero({ inert = false }: { inert?: boolean }) {
  return (
    <div className={cn("hero-gradient relative min-h-screen overflow-hidden text-white", inert && "pointer-events-none select-none")} aria-hidden={inert || undefined}>
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-10">
        <Logo dark />
        <nav className="hidden gap-10 text-sm text-white/70 md:flex">
          <a href="#about">About PaySplit</a>
          <a href="#blog">Blog</a>
          <a href="#contact">Contact</a>
        </nav>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/sign-in" className="hidden items-center gap-1 text-white/80 hover:text-white sm:inline-flex">
            Login <ChevronDown className="size-4" />
          </Link>
          <Link href="/sign-up" className="inline-flex items-center gap-2 rounded-field bg-brand-500 px-5 py-3 font-medium hover:bg-brand-600">
            Get Started <ArrowRight className="size-4" />
          </Link>
        </div>
      </header>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 pt-16 pb-24 lg:grid-cols-[1fr_1.1fr] lg:px-10 lg:pt-24">
        <div>
          <h1 className="font-display text-5xl leading-[0.95] tracking-tight md:text-7xl">
            We automate salary partitions that ignite financial clarity.
          </h1>
          <p className="mt-6 max-w-md text-white/60">
            Your salary lands in a dedicated account and PaySplit moves it into savings wallets and to the people you
            support, automatically, every payday.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/sign-up" className="inline-flex h-12 items-center gap-2 rounded-field bg-brand-500 px-6 font-medium hover:bg-brand-600">
              Create a free account <ArrowRight className="size-4" />
            </Link>
            <Link href="/sign-in" className="inline-flex h-12 items-center rounded-field border border-white/20 px-6 font-medium hover:bg-white/10">
              Sign in
            </Link>
          </div>
        </div>
        <HeroMockup />
      </section>
    </div>
  );
}

function HeroMockup() {
  return (
    <div className="relative hidden lg:block">
      <div className="rotate-[-4deg] rounded-2xl border border-white/10 bg-white p-4 text-ink shadow-2xl">
        <div className="hero-gradient -mx-4 -mt-4 rounded-t-2xl px-5 pt-10 pb-6 text-white">
          <p className="font-display text-xl">Good Afternoon, Paul!</p>
          <p className="text-xs text-white/60">Saturday, December 25th</p>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
          {[
            ["Unallocated", "₦850,000"],
            ["Split allocation", "₦612,500"],
            ["Next split run", "Nov 25"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-brand-50 p-3">
              <p className="text-gray-600">{k}</p>
              <p className="mt-1 text-base font-semibold">{v}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 flex h-28 items-end gap-2 rounded-xl border border-gray-100 p-3">
          {[40, 65, 50, 80, 60, 90, 70].map((h, i) => (
            <div key={i} className="flex-1 rounded-t bg-brand-300" style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
