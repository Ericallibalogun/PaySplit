"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { ChevronDown, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

const control =
  "h-12 w-full rounded-field border bg-surface px-4 text-base text-ink placeholder:text-gray-400 transition-colors outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100 disabled:bg-gray-50 disabled:text-gray-500";

type FieldShellProps = {
  label: string;
  hint?: ReactNode;
  error?: string;
  id: string;
  children: ReactNode;
  className?: string;
};

export function FieldShell({ label, hint, error, id, children, className }: FieldShellProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-gray-850">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-gray-600">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type InputProps = Omit<ComponentProps<"input">, "prefix"> & {
  label: string;
  hint?: ReactNode;
  error?: string;
  prefix?: ReactNode;
  /** Left padding class when a prefix is shown. */
  prefixPad?: string;
  suffix?: ReactNode;
};

export function Input({ label, hint, error, prefix, prefixPad = "pl-12", suffix, className, id, type, ...rest }: InputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <FieldShell label={label} hint={hint} error={error} id={fieldId} className={className}>
      <div className="relative">
        {prefix ? (
          <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-gray-600">{prefix}</span>
        ) : null}
        <input
          id={fieldId}
          type={isPassword && show ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
          className={cn(
            control,
            error ? "border-danger focus:border-danger focus:ring-danger-soft" : "border-gray-200",
            prefix ? prefixPad : null,
            (suffix || isPassword) && "pr-12",
          )}
          {...rest}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute inset-y-0 right-3 flex items-center px-1 text-gray-600 hover:text-ink"
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        ) : suffix ? (
          <span className="absolute inset-y-0 right-4 flex items-center text-sm text-gray-600">{suffix}</span>
        ) : null}
      </div>
    </FieldShell>
  );
}

type SelectProps = ComponentProps<"select"> & {
  label: string;
  hint?: ReactNode;
  error?: string;
  options: { value: string; label: string }[];
  placeholder?: string;
};

export function Select({ label, hint, error, options, placeholder, className, id, ...rest }: SelectProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} hint={hint} error={error} id={fieldId} className={className}>
      <div className="relative">
        <select
          id={fieldId}
          aria-invalid={error ? true : undefined}
          className={cn(control, "appearance-none pr-10", error ? "border-danger" : "border-gray-200")}
          {...rest}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-gray-600" aria-hidden />
      </div>
    </FieldShell>
  );
}

type TextareaProps = ComponentProps<"textarea"> & { label: string; hint?: ReactNode; error?: string };

export function Textarea({ label, hint, error, className, id, ...rest }: TextareaProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} hint={hint} error={error} id={fieldId} className={className}>
      <textarea
        id={fieldId}
        className={cn(control, "h-24 resize-none py-3", error ? "border-danger" : "border-gray-200")}
        {...rest}
      />
    </FieldShell>
  );
}

type ToggleProps = { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean };

export function Toggle({ checked, onChange, label, disabled }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50",
        checked ? "bg-brand-500" : "bg-gray-200",
      )}
    >
      <span
        className={cn("inline-block size-5 rounded-full bg-white shadow transition-transform", checked ? "translate-x-5.5" : "translate-x-0.5")}
      />
    </button>
  );
}
