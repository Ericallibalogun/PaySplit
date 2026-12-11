import Link from "next/link";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/ui";

/** White modal card used on every auth screen (Figma: Authentication / Modal). */
export function AuthModal({
  title,
  subtitle,
  children,
  footer,
  closeHref = "/",
  icon,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  closeHref?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="relative w-full max-w-[460px] rounded-[20px] bg-surface shadow-2xl">
      <Link href={closeHref} aria-label="Close" className="absolute top-5 right-5 rounded-full p-1 text-gray-600 hover:bg-gray-100">
        <X className="size-5" />
      </Link>
      <div className="px-6 pt-8 pb-6 text-center">
        <div className="mx-auto mb-3 flex justify-center">{icon ?? <LogoMark tone="ink" className="size-9" />}</div>
        <h1 className="font-sans text-h2 font-semibold">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-gray-700">{subtitle}</p> : null}
      </div>
      <div className="px-6 pb-6">{children}</div>
      {footer ? <div className="border-t border-gray-100 px-6 pt-5 pb-6">{footer}</div> : null}
    </div>
  );
}
