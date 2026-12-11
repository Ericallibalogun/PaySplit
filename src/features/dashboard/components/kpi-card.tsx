import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

/** Light-blue KPI tile (Figma: Split Allocation / Total in Wallets / Expected Next Split Run). */
export function KpiCard({ title, href, value, footer }: { title: string; href: string; value: ReactNode; footer: ReactNode }) {
  return (
    <Link href={href} className="group flex flex-col rounded-card bg-gradient-to-b from-brand-50 to-brand-50/40 p-4 transition-colors hover:from-brand-100/70">
      <div className="flex items-center justify-between text-sm font-medium text-gray-850">
        {title}
        <ChevronRight className="size-4 text-gray-600 transition-transform group-hover:translate-x-0.5" />
      </div>
      <div className="mt-5 text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-gray-600">{footer}</div>
    </Link>
  );
}
