import { PageHeader } from "@/components/layout";

// Figma "Profile & Setting": one page, profile column on the left, settings sections on the right.
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageHeader title="Profile & Setting" crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Profile & Setting" }]} />
      {children}
    </>
  );
}
