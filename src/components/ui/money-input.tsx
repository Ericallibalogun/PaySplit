"use client";

import { useState, type ReactNode } from "react";
import { parseNaira } from "@/lib/money";
import { Input } from "./field";

const fmt = (kobo: number | null) =>
  kobo === null ? "" : (kobo / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 });

/** Naira amount field. Value is kobo (or null when empty). */
export function MoneyInput({
  label,
  value,
  onChange,
  error,
  hint,
  placeholder = "e.g ₦30,000",
  disabled,
}: {
  label: string;
  value: number | null;
  onChange: (kobo: number | null) => void;
  error?: string;
  hint?: ReactNode;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [text, setText] = useState(fmt(value));
  return (
    <Input
      label={label}
      inputMode="decimal"
      placeholder={placeholder}
      prefix={<span className="text-sm">₦</span>}
      prefixPad="pl-9"
      value={text}
      disabled={disabled}
      error={error}
      hint={hint}
      onChange={(e) => {
        const raw = e.target.value.replace(/[^\d.,]/g, "");
        setText(raw);
        onChange(raw ? parseNaira(raw) : null);
      }}
      onBlur={() => setText(fmt(value))}
    />
  );
}
