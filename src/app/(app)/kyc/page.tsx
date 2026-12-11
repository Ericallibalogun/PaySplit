import type { Metadata } from "next";
import { PageHeader } from "@/components/layout";
import { KycWizard } from "@/features/kyc/components/kyc-wizard";

export const metadata: Metadata = { title: "Complete KYC" };

export default function Page() {
  return (
    <>
      <PageHeader title="Complete KYC" crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Onboarding" }]} />
      <KycWizard />
    </>
  );
}
