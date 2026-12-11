"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

/** 6 single-digit boxes (Figma "Please check your email" / "Verify BVN"). */
export function OtpInput({
  value,
  onChange,
  length = 6,
  invalid,
  name,
  label = "Verification code",
}: {
  value: string;
  onChange: (v: string) => void;
  length?: number;
  invalid?: boolean;
  name?: string;
  label?: string;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  const setAt = (i: number, d: string) => {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join("").slice(0, length));
  };

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
    if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < length - 1) refs.current[i + 1]?.focus();
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!text) return;
    e.preventDefault();
    onChange(text);
    refs.current[Math.min(text.length, length - 1)]?.focus();
  };

  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <div className="flex justify-center gap-2 sm:gap-3">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={1}
            aria-label={`Digit ${i + 1}`}
            aria-invalid={invalid || undefined}
            value={d}
            onPaste={onPaste}
            onKeyDown={(e) => onKey(i, e)}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(-1);
              setAt(i, v);
              if (v && i < length - 1) refs.current[i + 1]?.focus();
            }}
            className={cn(
              "size-12 rounded-field border text-center text-xl font-medium outline-none transition-colors focus:border-brand-500 focus:ring-4 focus:ring-brand-100 sm:size-14",
              invalid ? "border-danger" : d ? "border-brand-300" : "border-gray-200",
            )}
          />
        ))}
      </div>
    </fieldset>
  );
}
