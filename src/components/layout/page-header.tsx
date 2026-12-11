import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

/** Page title + breadcrumb (Figma: "Complete KYC / Dashboard / Onboarding"). */
export function PageHeader({
  title,
  crumbs,
  actions,
  description,
  backHref,
}: {
  title: string;
  crumbs?: { label: string; href?: string }[];
  actions?: ReactNode;
  description?: ReactNode;
  /** Figma detail pages: "← Wallet name" title with a back link. */
  backHref?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
      <div>
        <h1 className="flex items-center gap-3 text-h2 text-ink md:text-[1.75rem] md:leading-9">
          {backHref ? (
            <Link href={backHref} aria-label="Back" className="flex size-9 items-center justify-center rounded-full border border-gray-150 bg-surface text-ink hover:bg-gray-50">
              <ArrowLeft className="size-4" />
            </Link>
          ) : null}
          {title}
        </h1>
        {crumbs?.length ? (
          <nav aria-label="Breadcrumb" className="mt-1.5 text-sm">
            <ol className="flex flex-wrap items-center gap-1.5 text-gray-600">
              {crumbs.map((c, i) => (
                <li key={c.label} className="flex items-center gap-1.5">
                  {i > 0 ? <span aria-hidden>/</span> : null}
                  {c.href ? (
                    <Link href={c.href} className="text-brand-500 hover:underline">
                      {c.label}
                    </Link>
                  ) : (
                    <span aria-current="page">{c.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        {description ? <p className="mt-1 text-sm text-gray-600">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
