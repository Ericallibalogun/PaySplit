"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** Figma table card: title + toolbar header, table body, "Showing x of y" footer with pagination. */
export function TableCard({
  title,
  toolbar,
  children,
  footer,
  className,
}: {
  title: ReactNode;
  toolbar?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-[20px] border border-gray-100 bg-gray-50/70 p-2 shadow-card", className)}>
      <header className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
        <h2 className="font-sans text-base font-medium text-ink">{title}</h2>
        {toolbar ? <div className="flex flex-wrap items-center gap-2">{toolbar}</div> : null}
      </header>
      <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-surface">{children}</div>
      {footer ? <div className="flex flex-wrap items-center justify-between gap-3 px-3 pt-3 pb-1 text-xs text-gray-600">{footer}</div> : null}
    </section>
  );
}

export function SearchBox({ value, onChange, label = "Search", className }: { value: string; onChange: (v: string) => void; label?: string; className?: string }) {
  return (
    <label className={cn("relative", className)}>
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-500" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search"
        className="h-9 w-44 rounded-lg border border-gray-150 bg-surface pr-3 pl-9 text-sm outline-none focus:border-brand-500"
      />
    </label>
  );
}

/** Table primitives with the Figma row rhythm. */
export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return <table className={cn("w-full min-w-[720px] border-collapse text-left text-sm", className)}>{children}</table>;
}
export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return <th scope="col" className={cn("border-b border-gray-100 px-4 py-3 text-xs font-normal whitespace-nowrap text-gray-600", className)}>{children}</th>;
}
export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("border-b border-gray-100 px-4 py-3 whitespace-nowrap text-gray-800 group-last:border-b-0", className)}>{children}</td>;
}

/** Outlined category chip used in table cells. */
export function Chip({ children }: { children: ReactNode }) {
  return <span className="inline-flex rounded-md border border-gray-150 bg-surface px-2 py-0.5 text-xs text-gray-800">{children}</span>;
}

export function usePaged<T>(rows: T[], pageSize = 10) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const slice = useMemo(() => rows.slice((current - 1) * pageSize, current * pageSize), [rows, current, pageSize]);
  return { page: current, pages, setPage, slice };
}

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null;
  const nums = pages <= 7 ? Array.from({ length: pages }, (_, i) => i + 1) : [1, 2, 3, 4, 5, -1, pages];
  return (
    <nav aria-label="Pagination" className="flex items-center gap-1">
      <PageBtn label="Previous page" disabled={page === 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft className="size-4" />
      </PageBtn>
      {nums.map((n, i) =>
        n < 0 ? (
          <span key={`gap${i}`} className="px-1">…</span>
        ) : (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-current={n === page ? "page" : undefined}
            className={cn("size-7 rounded-full text-xs", n === page ? "bg-ink text-white" : "hover:bg-gray-100")}
          >
            {n}
          </button>
        ),
      )}
      <PageBtn label="Next page" disabled={page === pages} onClick={() => onChange(page + 1)}>
        <ChevronRight className="size-4" />
      </PageBtn>
    </nav>
  );
}

function PageBtn({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="flex size-7 items-center justify-center rounded-full bg-gray-100 text-gray-800 disabled:opacity-40">
      {children}
    </button>
  );
}
