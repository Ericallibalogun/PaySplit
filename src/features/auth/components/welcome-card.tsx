import { Star } from "lucide-react";
import { LinkButton } from "@/components/ui";
import { SuccessBadge } from "@/components/feedback/success-dialog";

/** Figma "Welcome to PaySplit" modal shown after email verification. */
export function WelcomeCard({ firstName }: { firstName?: string }) {
  return (
    <div className="w-full max-w-[640px] rounded-[20px] bg-surface shadow-2xl">
      <div className="px-6 pt-8 pb-6 text-center">
        <SuccessBadge />
        <h1 className="mt-2 font-sans text-h2 font-semibold">Welcome to PaySplit{firstName ? `, ${firstName}` : ""}</h1>
        <p className="mx-auto mt-1 max-w-md text-sm text-gray-700">
          Your account and security credentials are confirmed. Let&apos;s personalise your profile and set up your salary partitions in under 3 minutes.
        </p>
        <div className="mt-6 grid gap-3 text-left sm:grid-cols-2">
          {[
            ["Step 1", "Profile & Identity Verification", "Biometric liveness"],
            ["Step 2", "Setup Checklist", "Income, vaults & rules"],
          ].map(([step, title, sub]) => (
            <div key={step} className="rounded-xl border border-gray-150 p-4">
              <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600">
                <Star className="size-3 fill-current" /> {step}
              </span>
              <p className="mt-3 font-semibold">{title}</p>
              <p className="text-sm text-gray-600">{sub}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-gray-100 px-6 py-5 sm:flex-row">
        <LinkButton href="/dashboard?demo=new" variant="outline" block>
          Go to Dashboard
        </LinkButton>
        <LinkButton href="/kyc" block>
          Continue to KYC
        </LinkButton>
      </div>
    </div>
  );
}
