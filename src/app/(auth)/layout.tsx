import { MarketingHero } from "@/components/layout";

// Figma: every auth screen is a modal over the blurred landing hero.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen">
      <div className="fixed inset-0 scale-105 blur-[6px]">
        <MarketingHero inert />
      </div>
      <div className="fixed inset-0 bg-black/40" />
      <main className="relative z-10 flex min-h-screen items-center justify-center px-4 py-10">{children}</main>
    </div>
  );
}
