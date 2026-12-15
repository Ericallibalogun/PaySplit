"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Camera, ChevronLeft, ChevronRight, CloudUpload, FileCheck2, RefreshCcw } from "lucide-react";
import { Alert, Button, ChoiceCard, Input, LinkButton, Modal, OtpInput, Segmented, Select, VerticalStepper } from "@/components/ui";
import { SuccessBadge } from "@/components/feedback/success-dialog";
import { LogoOverlay } from "@/components/feedback";
import { cn } from "@/lib/utils";
import { confirmIdentityOtp, lookupIdentity, saveProfileBasics, submitDocument, submitLiveness } from "../actions";

const STEPS = ["Profile Basics", "Identity Verification", "Biometrics Liveness"];

type Identity = { method: "bvn" | "nin"; value: string };

type Stage = "basics" | "identity" | "identity-otp" | "liveness";
const stageIndex: Record<Stage, number> = { basics: 0, identity: 1, "identity-otp": 1, liveness: 2 };

const countries = [
  { value: "NG", label: "Nigeria" },
  { value: "GH", label: "Ghana" },
  { value: "KE", label: "Kenya" },
  { value: "GB", label: "United Kingdom" },
  { value: "US", label: "United States" },
];

export function KycWizard() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("basics");
  const [approved, setApproved] = useState(false);
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [maskedPhone, setMaskedPhone] = useState("*******78");

  const back = () => setStage((s) => (s === "liveness" ? "identity" : s === "identity-otp" ? "identity" : "basics"));
  const skip = () => (stage === "liveness" ? router.push("/setup") : setStage(stage === "basics" ? "identity" : "liveness"));

  return (
    <div className="rounded-[20px] border border-gray-100 bg-surface p-2.5 shadow-card">
      <div className="grid gap-2.5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)]">
        <aside className="flex flex-col items-center justify-center gap-8 rounded-2xl bg-gradient-to-b from-brand-100/70 to-brand-50/30 px-6 py-10 lg:min-h-[560px]">
          <IdIllustration />
          <VerticalStepper steps={STEPS} current={stageIndex[stage]} />
          <p className="max-w-[260px] text-center text-sm text-gray-800">We&apos;ll use these details for verification and messages about your account.</p>
        </aside>

        <section className="flex flex-col rounded-2xl border border-gray-100 bg-gray-50/60 p-1.5">
          <div className="flex items-center justify-between px-3 py-2.5 text-sm">
            <button type="button" onClick={back} disabled={stage === "basics"} className="inline-flex items-center gap-1 text-gray-850 disabled:text-gray-400">
              <ChevronLeft className="size-4" /> Previous
            </button>
            <button type="button" onClick={skip} className="inline-flex items-center gap-1 text-brand-500 hover:underline">
              Skip step <ChevronRight className="size-4" />
            </button>
          </div>
          <div className="flex flex-1 flex-col rounded-xl border border-gray-100 bg-surface px-5 py-8 sm:px-10 lg:px-12">
            {stage === "basics" ? <ProfileBasics onDone={() => setStage("identity")} /> : null}
            {stage === "identity" ? <IdentityStep
                onFound={(id, r) => {
                  setIdentity(id);
                  setMaskedPhone(r.maskedPhone);
                  setStage(r.otp ? "identity-otp" : "liveness");
                }}
                onDone={() => setStage("liveness")}
              /> : null}
            {stage === "identity-otp" ? <IdentityOtp maskedPhone={maskedPhone} onDone={() => setStage("liveness")} /> : null}
            {stage === "liveness" ? <LivenessStep identity={identity} onApproved={() => setApproved(true)} /> : null}
          </div>
        </section>
      </div>

      <Modal open={approved} onClose={() => setApproved(false)} size="sm">
        <div className="text-center">
          <SuccessBadge />
          <h2 className="mt-2 text-h3">Identity Approved</h2>
          <p className="mt-1 text-sm text-gray-600">Your BVN and liveness check have been authenticated by the provider.</p>
          <div className="-mx-6 mt-6 border-t border-gray-100 px-6 pt-5">
            <LinkButton href="/setup" block>
              Continue to Setup Checklist
            </LinkButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function StepTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-6">
      <h2 className="font-sans text-h2 font-medium">{title}</h2>
      <p className="mt-1 text-gray-700">{subtitle}</p>
    </div>
  );
}

function ProfileBasics({ onDone }: { onDone: () => void }) {
  const [country, setCountry] = useState("NG");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveProfileBasics({ country, phone });
          if (r.status === "error") setError(r.fieldErrors?.phone);
          else onDone();
        });
      }}
    >
      <StepTitle title="Profile Basics" subtitle="Select your operating region and default currency for salary processing." />
      <div className="space-y-4">
        <Select label="Country" value={country} onChange={(e) => setCountry(e.target.value)} options={countries} />
        <Input
          label="Mobile Phone Number"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="803 456 7890"
          prefix={<span className="border-r border-gray-200 pr-3 text-sm text-gray-800">+234</span>}
          prefixPad="pl-20"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            setError(undefined);
          }}
          error={error}
        />
      </div>
      <div className="mt-auto pt-10">
        <Button type="submit" block loading={pending}>
          Continue
        </Button>
      </div>
    </form>
  );
}

function IdentityStep({ onFound, onDone }: { onFound: (id: Identity, r: { maskedPhone: string; otp: boolean }) => void; onDone: () => void }) {
  const [region, setRegion] = useState<"ng" | "intl">("ng");
  const [method, setMethod] = useState<"bvn" | "nin">("bvn");
  const [doc, setDoc] = useState<"passport" | "drivers_license">("passport");
  const [value, setValue] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string>();
  const [fieldError, setFieldError] = useState<string>();
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      setError(undefined);
      if (region === "intl") {
        if (!file) return setError("Upload a clear photo of your document.");
        const r = await submitDocument({ kind: doc, fileName: file.name });
        if (r.status === "success") onDone();
        else if (r.status === "error") setError(r.message);
        return;
      }
      const r = await lookupIdentity({ method, value });
      if (r.status === "success") onFound({ method, value }, r.data ?? { maskedPhone: "", otp: false });
      else if (r.status === "error" && r.fieldErrors?.id) setFieldError(r.fieldErrors.id);
      else if (r.status === "error") setError(r.message);
    });

  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {pending ? <LogoOverlay label={region === "intl" ? "Submitting your document…" : `Checking your ${method.toUpperCase()}…`} /> : null}
      <StepTitle title="Select Verification Region" subtitle="Provide government identification credentials corresponding to your country." />
      <div className="grid gap-3 sm:grid-cols-2">
        <ChoiceCard name="region" value="ng" checked={region === "ng"} onChange={() => setRegion("ng")} title="Nigeria Identity" description="BVN + NIN" />
        <ChoiceCard name="region" value="intl" checked={region === "intl"} onChange={() => setRegion("intl")} title="International ID" description="Passport / Driver's License" />
      </div>

      <p className="mt-5 mb-2 text-sm font-medium text-gray-850">Select Identity Verification Method *</p>
      {region === "ng" ? (
        <>
          <Segmented
            label="Verification method"
            value={method}
            onChange={(m) => {
              setMethod(m);
              setFieldError(undefined);
            }}
            options={[
              { value: "bvn", label: "Bank Verification Number (BVN)" },
              { value: "nin", label: "National ID (NIN)" },
            ]}
          />
          <Input
            className="mt-3"
            label={method === "bvn" ? "BVN" : "NIN"}
            inputMode="numeric"
            maxLength={11}
            placeholder={method === "bvn" ? "e.g. 22234918239" : "e.g. 70123456789"}
            value={value}
            onChange={(e) => {
              setValue(e.target.value.replace(/\D/g, ""));
              setFieldError(undefined);
            }}
            error={fieldError}
            hint={
              method === "bvn"
                ? "Dial *565*0# on your registered mobile number to check your BVN. It is encrypted and sent over TLS to the verification provider, and never logged in plain text."
                : "Your 11-digit NIN is on your NIMC slip or the NIMC app. It is encrypted and never logged in plain text."
            }
          />
        </>
      ) : (
        <>
          <Segmented
            label="Document type"
            value={doc}
            onChange={setDoc}
            options={[
              { value: "passport", label: "Passport" },
              { value: "drivers_license", label: "Driver's License" },
            ]}
          />
          <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-field border border-dashed border-gray-200 px-4 py-8 text-center hover:bg-gray-50">
            {file ? <FileCheck2 className="size-6 text-success" /> : <CloudUpload className="size-6 text-gray-600" />}
            <span className="mt-2 text-sm">
              {file ? (
                <span className="font-medium">{file.name}</span>
              ) : (
                <>
                  <span className="font-semibold text-brand-700">Click to upload</span> or drag and drop
                </>
              )}
            </span>
            <span className="text-xs text-gray-600">PNG, JPG (up to 2MB)</span>
            <input
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                if (f && f.size > 2 * 1024 * 1024) return setError("That file is over 2MB. Choose a smaller image.");
                setError(undefined);
                setFile(f);
              }}
            />
          </label>
        </>
      )}
      {error ? <Alert tone="error" className="mt-4">{error}</Alert> : null}
      <div className="mt-auto pt-10">
        <Button type="submit" block loading={pending}>
          {region === "intl" ? "Submit for verification" : method === "bvn" ? "Verify BVN" : "Verify NIN"}
        </Button>
      </div>
    </form>
  );
}

function IdentityOtp({ maskedPhone, onDone }: { maskedPhone: string; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await confirmIdentityOtp(code);
          if (r.status === "success") onDone();
          else setError(r.status === "error" ? r.message : undefined);
        });
      }}
    >
      <StepTitle title="Verify BVN" subtitle={`We've sent a code to the phone number on your BVN (${maskedPhone}).`} />
      <OtpInput value={code} onChange={setCode} invalid={!!error} />
      <p className="mt-3 text-center text-sm text-gray-700">
        Didn&apos;t get a code? <button type="button" className="underline underline-offset-2">Click to resend.</button>
      </p>
      {error ? <Alert tone="error" className="mt-4">{error}</Alert> : null}
      <div className="mt-auto pt-10">
        <Button type="submit" block loading={pending} disabled={code.length !== 6}>
          Verify BVN phone number
        </Button>
      </div>
    </form>
  );
}

function LivenessStep({ identity, onApproved }: { identity: Identity | null; onApproved: () => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // The <video> remounts after Retake, so reattach the stream whenever it mounts.
  const attachVideo = (el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) el.srcObject = streamRef.current;
  };
  const [camera, setCamera] = useState<"starting" | "on" | "blocked">("starting");
  const [shot, setShot] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    Promise.resolve()
      .then(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false }))
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
        setCamera("on");
      })
      .catch(() => setCamera("blocked"));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const capture = () => {
    const v = videoRef.current;
    if (!v || camera !== "on") return null;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    return c.toDataURL("image/jpeg", 0.8);
  };

  return (
    <div className="flex flex-1 flex-col">
      {pending ? <LogoOverlay label="Verifying your identity…" /> : null}
      <StepTitle title="Biometric Liveness Verification" subtitle="Ensure you are in good lighting. Look directly into the camera frame." />
      <div className="relative flex h-64 items-center justify-center overflow-hidden rounded-2xl bg-gray-100">
        <div className={cn("relative size-52 overflow-hidden rounded-full border-4 bg-gray-200", shot ? "border-success" : "border-brand-400")}>
          {shot ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shot} alt="Your captured selfie" className="size-full -scale-x-100 object-cover" />
          ) : (
            <video ref={attachVideo} autoPlay playsInline muted className="size-full -scale-x-100 object-cover" />
          )}
          {camera !== "on" && !shot ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-xs text-gray-700">
              <Camera className="size-6" />
              {camera === "starting" ? "Starting camera…" : "Camera unavailable. Allow camera access in your browser to continue."}
            </div>
          ) : null}
        </div>
      </div>
      <p className="mt-3 text-center text-sm font-medium">Position your face inside the oval</p>
      {error ? <Alert tone="error" className="mt-4">{error}</Alert> : null}
      <div className="mt-auto flex gap-3 pt-8">
        {shot ? (
          <Button variant="outline" onClick={() => setShot(null)} icon={<RefreshCcw className="size-4" />} disabled={pending}>
            Retake
          </Button>
        ) : null}
        <Button
          block
          loading={pending}
          onClick={() => {
            const img = shot ?? capture();
            setShot(img);
            start(async () => {
              const r = await submitLiveness({ imageDataUrl: img, method: identity?.method, value: identity?.value });
              if (r.status === "success") onApproved();
              else {
                setError((r.status === "error" && r.message) || "We couldn't confirm it's you. Move to better light, remove glasses and try again.");
              }
            });
          }}
        >
          {pending ? "Checking your face…" : shot ? "Submit" : "Take shot"}
        </Button>
      </div>
    </div>
  );
}

function IdIllustration() {
  return (
    <svg viewBox="0 0 80 90" className="h-24 w-auto drop-shadow-md" aria-hidden>
      <rect x="14" y="4" width="58" height="76" rx="6" fill="#e7e7e7" />
      <rect x="8" y="10" width="58" height="76" rx="6" fill="#f4f4f4" stroke="#dcdcdc" />
      <circle cx="37" cy="34" r="8" fill="#7c7c7c" />
      <path d="M23 56c2-9 9-12 14-12s12 3 14 12z" fill="#7c7c7c" />
      <rect x="20" y="62" width="34" height="4" rx="2" fill="#9a9a9a" />
      <rect x="20" y="70" width="34" height="4" rx="2" fill="#9a9a9a" />
    </svg>
  );
}
