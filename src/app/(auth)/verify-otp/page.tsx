import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifyOtpForm } from "@/features/auth/components/verify-otp-form";

export const metadata: Metadata = { title: "Verify your email" };

export default function Page({ searchParams }: PageProps<"/verify-otp">) {
  return (
    <Suspense fallback={null}>
      <Otp searchParams={searchParams} />
    </Suspense>
  );
}

async function Otp({ searchParams }: { searchParams: PageProps<"/verify-otp">["searchParams"] }) {
  const { email, name } = await searchParams;
  return <VerifyOtpForm email={typeof email === "string" ? email : "your email"} firstName={typeof name === "string" ? name : undefined} />;
}
