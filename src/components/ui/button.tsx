import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Figma style guide: Primary, Outline, Text link (+ Inactive = disabled), Large and Small.
type Variant = "primary" | "outline" | "ghost" | "danger" | "dark";
type Size = "lg" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 font-medium transition-colors disabled:cursor-not-allowed whitespace-nowrap";

const variants: Record<Variant, string> = {
  primary:
    "bg-brand-500 text-white hover:bg-brand-600 active:bg-brand-700 disabled:bg-brand-200 disabled:text-white",
  outline:
    "border border-gray-200 bg-surface text-ink hover:bg-gray-50 active:bg-gray-100 disabled:text-gray-400",
  ghost: "text-brand-600 hover:bg-brand-50 disabled:text-gray-400",
  danger: "bg-danger text-white hover:bg-[#e02f33] disabled:opacity-50",
  dark: "bg-white/10 text-white border border-white/15 hover:bg-white/20",
};

const sizes: Record<Size, string> = {
  lg: "h-12 px-6 rounded-field text-base",
  sm: "h-9 px-4 rounded-[0.625rem] text-sm",
};

export function buttonClass(variant: Variant = "primary", size: Size = "lg", extra?: string) {
  return cn(base, variants[variant], sizes[size], extra);
}

type ButtonProps = ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  block?: boolean;
};

export function Button({
  variant = "primary",
  size = "lg",
  loading,
  icon,
  block,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, cn(block && "w-full", className))}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

type LinkButtonProps = ComponentProps<typeof Link> & {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  block?: boolean;
};

export function LinkButton({ variant = "primary", size = "lg", icon, block, className, children, ...rest }: LinkButtonProps) {
  return (
    <Link className={buttonClass(variant, size, cn(block && "w-full", className))} {...rest}>
      {icon}
      {children}
    </Link>
  );
}
