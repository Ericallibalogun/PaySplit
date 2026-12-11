// Shared select options (labels match Figma copy).
import type { BeneficiaryCategory, WalletCategory } from "./types";

export const walletCategories: { value: WalletCategory; label: string }[] = [
  { value: "emergency", label: "Emergency" },
  { value: "savings", label: "Savings" },
  { value: "rent", label: "Rent & Housing" },
  { value: "investment", label: "Investment" },
  { value: "travel", label: "Travel" },
  { value: "education", label: "Education" },
  { value: "other", label: "Other" },
];

export const beneficiaryCategories: { value: BeneficiaryCategory; label: string }[] = [
  { value: "family", label: "Family" },
  { value: "bills", label: "Bills & Utilities" },
  { value: "loan", label: "Loan / Cooperative" },
  { value: "charity", label: "Charity & Tithe" },
  { value: "business", label: "Business" },
  { value: "other", label: "Other" },
];

export const accentColors = [
  { value: "#34C759", label: "Green" },
  { value: "#33A7F5", label: "Blue" },
  { value: "#FF9538", label: "Orange" },
  { value: "#FF383C", label: "Red" },
  { value: "#1F6493", label: "Navy" },
  { value: "#AF52DE", label: "Purple" },
];

export const categoryLabel = (v: string) =>
  [...walletCategories, ...beneficiaryCategories].find((c) => c.value === v)?.label ?? v;
