"use client";

import dynamic from "next/dynamic";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  User,
  FolderUp,
  Receipt,
  ScrollText,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
} from "lucide-react";

import {
  submitMembershipApplication,
  type ActionState,
} from "@/actions/applications";
import {
  applicationAgencySchema,
  applicationOwnerSchema,
  applicationPaymentSchema,
} from "@/lib/validations";
import {
  Button,
  Card,
  Facts,
  Field,
  Notice,
  SelectField,
  Stepper,
  TextareaField,
} from "@/components/kit";
import { Checkbox } from "@/components/ui/misc";
import { FileUploader } from "@/components/shared/file-uploader";
import { DocumentReader } from "@/components/shared/document-reader";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

// Dynamically load the canvas-based signature pad only when the applicant reaches Step 5.
const SignaturePad = dynamic(
  () => import("@/components/shared/signature-pad").then((m) => m.SignaturePad),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-md border border-border bg-surface p-6 text-small text-ink-muted">
        Loading signature pad…
      </div>
    ),
  },
);

const initialState: ActionState = { ok: false };

const STEP_TITLES = [
  "Agency",
  "Owner",
  "Documents",
  "Payment",
  "Rules and signature",
  "Review and submit",
] as const;

const MAX_TOTAL_UPLOAD_BYTES = 4 * 1024 * 1024;
const DRAFT_STORAGE_KEY = "kobaec_apply_draft_v1";

// Only non-sensitive text fields are stored in sessionStorage.
// NID, passport, signature, rules acceptance, declaration, and files are never stored.
const SAFE_DRAFT_FIELDS = [
  "agencyName",
  "legalName",
  "yearEstablished",
  "tradeLicenseNo",
  "tinNumber",
  "companyRegNo",
  "officeAddress",
  "city",
  "district",
  "email",
  "phone",
  "website",
  "facebookUrl",
  "requestedType",
  "ownerName",
  "ownerEmail",
  "ownerPhone",
  "paymentAmount",
  "paymentMethod",
  "paymentTransactionRef",
  "paymentDate",
  "signatoryName",
  "signatoryRole",
] as const;

const FIELD_STEP: Record<string, number> = {
  agencyName: 0,
  legalName: 0,
  yearEstablished: 0,
  tradeLicenseNo: 0,
  tinNumber: 0,
  companyRegNo: 0,
  officeAddress: 0,
  city: 0,
  district: 0,
  email: 0,
  phone: 0,
  website: 0,
  facebookUrl: 0,
  requestedType: 0,
  ownerName: 1,
  ownerEmail: 1,
  ownerPhone: 1,
  ownerNid: 1,
  ownerPassport: 1,
  doc_trade_license: 2,
  doc_owner_nid: 2,
  doc_tin: 2,
  doc_company_reg: 2,
  doc_owner_passport: 2,
  doc_office_photo: 2,
  paymentAmount: 3,
  paymentMethod: 3,
  paymentTransactionRef: 3,
  paymentDate: 3,
  doc_payment_receipt: 3,
  rulesAccepted: 4,
  signatoryName: 4,
  signatoryRole: 4,
  signature: 4,
  declaration: 5,
};

const FIELD_LABELS: Record<string, string> = {
  agencyName: "Agency trading name",
  legalName: "Registered legal name",
  yearEstablished: "Year established",
  tradeLicenseNo: "Trade licence number",
  tinNumber: "TIN number",
  companyRegNo: "Company registration number",
  officeAddress: "Office address",
  city: "City",
  district: "District",
  email: "Official email",
  phone: "Office phone",
  website: "Website",
  facebookUrl: "Facebook page",
  requestedType: "Membership type",
  ownerName: "Owner full name",
  ownerEmail: "Owner email",
  ownerPhone: "Owner phone",
  ownerNid: "NID number",
  ownerPassport: "Passport number",
  paymentAmount: "Amount paid",
  paymentMethod: "How you paid",
  paymentTransactionRef: "Transaction ID or reference",
  paymentDate: "Date paid",
  doc_trade_license: "Trade licence document",
  doc_owner_nid: "Owner NID document",
  doc_payment_receipt: "Payment receipt",
  rulesAccepted: "KOBAEC Rules and Regulations",
  signatoryName: "Full name of the person signing",
  signatoryRole: "Position held",
  signature: "Signature",
  declaration: "Declaration",
};

type ErrorMap = Record<string, string[] | undefined>;

interface ReviewSnapshot {
  agencyName: string;
  legalName: string;
  tradeLicenseNo: string;
  city: string;
  email: string;
  phone: string;
  requestedType: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  hasNid: boolean;
  hasPassport: boolean;
  uploadedDocs: string[];
  paymentAmount: string;
  paymentMethod: string;
  paymentTransactionRef: string;
  paymentDate: string;
  signatoryName: string;
  signatoryRole: string;
  hasSignature: boolean;
}

export function ApplicationForm({
  fee,
  currency,
  paymentInstructions,
  secretariatEmail,
  rulesPdfUrl,
  rulesVersion,
}: {
  fee: number;
  currency: string;
  paymentInstructions: string | null;
  secretariatEmail: string;
  rulesPdfUrl: string;
  rulesVersion: string | null;
}) {
  const [state, formAction] = useActionState(submitMembershipApplication, initialState);
  const [step, setStep] = useState(0);
  const [hasReachedSignatureStep, setHasReachedSignatureStep] = useState(false);
  const [clientErrors, setClientErrors] = useState<ErrorMap>({});
  const [stepBanner, setStepBanner] = useState<string | null>(null);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [reviewData, setReviewData] = useState<ReviewSnapshot | null>(null);
  const [todayIso, setTodayIso] = useState<string>("");

  const formRef = useRef<HTMLFormElement>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const shouldFocusHeadingRef = useRef(false);

  const paymentConfigured = Boolean(paymentInstructions?.trim());

  // Merge client-side step validation errors with any server errors.
  const serverErrors = useMemo(() => state.errors ?? {}, [state.errors]);
  const err: ErrorMap = { ...serverErrors, ...clientErrors };

  useEffect(() => {
    setTodayIso(new Date().toISOString().slice(0, 10));
  }, []);

  // Restore non-sensitive text draft fields from sessionStorage once on mount.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    try {
      const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, string>;
      let restoredAny = false;
      for (const fieldName of SAFE_DRAFT_FIELDS) {
        const value = parsed[fieldName];
        if (typeof value !== "string" || value === "") continue;
        const control = form.elements.namedItem(fieldName) as
          | HTMLInputElement
          | HTMLTextAreaElement
          | HTMLSelectElement
          | null;
        if (control && "value" in control) {
          control.value = value;
          restoredAny = true;
        }
      }
      if (restoredAny) setRestoredDraft(true);
    } catch {
      // Ignore storage access or parse errors in restricted browsing modes.
    }
  }, []);

  // Jump automatically to the earliest step containing a server validation error.
  useEffect(() => {
    const serverKeys = Object.keys(serverErrors);
    if (serverKeys.length === 0) return;
    let firstStep = 5;
    for (const key of serverKeys) {
      const target = FIELD_STEP[key];
      if (typeof target === "number" && target < firstStep) {
        firstStep = target;
      }
    }
    if (firstStep >= 4) setHasReachedSignatureStep(true);
    shouldFocusHeadingRef.current = true;
    setStep(firstStep);
    setClientErrors({});
    setStepBanner(null);
  }, [serverErrors]);

  // Focus the step heading cleanly whenever the applicant moves between steps.
  useEffect(() => {
    if (!shouldFocusHeadingRef.current) return;
    shouldFocusHeadingRef.current = false;
    stepHeadingRef.current?.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  function saveSafeDraft() {
    const form = formRef.current;
    if (!form) return;
    try {
      const data = new FormData(form);
      const draft: Record<string, string> = {};
      for (const fieldName of SAFE_DRAFT_FIELDS) {
        const val = data.get(fieldName);
        if (typeof val === "string" && val.trim() !== "") {
          draft[fieldName] = val;
        }
      }
      window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota or security restrictions.
    }
  }

  function clearSavedDraft() {
    try {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage access errors.
    }
    formRef.current?.reset();
    setRestoredDraft(false);
    setClientErrors({});
    setStepBanner(null);
    shouldFocusHeadingRef.current = true;
    setStep(0);
  }

  function totalSelectedUploadBytes(data: FormData): number {
    let bytes = 0;
    const fileKeys = [
      "doc_trade_license",
      "doc_owner_nid",
      "doc_tin",
      "doc_company_reg",
      "doc_owner_passport",
      "doc_office_photo",
      "doc_payment_receipt",
    ];
    for (const key of fileKeys) {
      for (const entry of data.getAll(key)) {
        if (entry instanceof File && entry.size > 0) {
          bytes += entry.size;
        }
      }
    }
    return bytes;
  }

  function buildReviewSnapshot(data: FormData): ReviewSnapshot {
    const str = (key: string) => String(data.get(key) ?? "").trim();
    const docLabels: Array<[string, string]> = [
      ["doc_trade_license", "Trade licence"],
      ["doc_owner_nid", "Owner NID"],
      ["doc_tin", "TIN certificate"],
      ["doc_company_reg", "Company registration"],
      ["doc_owner_passport", "Owner passport"],
      ["doc_office_photo", "Office photographs"],
      ["doc_payment_receipt", "Payment receipt"],
    ];
    const uploadedDocs: string[] = [];
    for (const [key, label] of docLabels) {
      const files = data
        .getAll(key)
        .filter((f): f is File => f instanceof File && f.size > 0);
      if (files.length > 0) {
        uploadedDocs.push(
          `${label} (${files.map((f) => f.name).join(", ")})`,
        );
      }
    }

    return {
      agencyName: str("agencyName"),
      legalName: str("legalName"),
      tradeLicenseNo: str("tradeLicenseNo"),
      city: str("city"),
      email: str("email"),
      phone: str("phone"),
      requestedType: str("requestedType") === "ASSOCIATE" ? "Associate member" : "General member",
      ownerName: str("ownerName"),
      ownerEmail: str("ownerEmail"),
      ownerPhone: str("ownerPhone"),
      hasNid: str("ownerNid").length > 0,
      hasPassport: str("ownerPassport").length > 0,
      uploadedDocs,
      paymentAmount: str("paymentAmount"),
      paymentMethod: str("paymentMethod"),
      paymentTransactionRef: str("paymentTransactionRef"),
      paymentDate: str("paymentDate"),
      signatoryName: str("signatoryName"),
      signatoryRole: str("signatoryRole"),
      hasSignature: str("signature").startsWith("data:image/"),
    };
  }

  function validateStep(currentStep: number): ErrorMap | null {
    const form = formRef.current;
    if (!form) return null;
    const data = new FormData(form);
    const raw = Object.fromEntries(data.entries());

    if (currentStep === 0) {
      const parsed = applicationAgencySchema.safeParse(raw);
      if (!parsed.success) {
        return parsed.error.flatten().fieldErrors;
      }
      return null;
    }

    if (currentStep === 1) {
      const parsed = applicationOwnerSchema.safeParse(raw);
      if (!parsed.success) {
        return parsed.error.flatten().fieldErrors;
      }
      return null;
    }

    if (currentStep === 2) {
      const errors: ErrorMap = {};
      const tradeLicense = data.get("doc_trade_license");
      const ownerNid = data.get("doc_owner_nid");
      if (!(tradeLicense instanceof File) || tradeLicense.size === 0) {
        errors.doc_trade_license = ["Trade licence document is required."];
      }
      if (!(ownerNid instanceof File) || ownerNid.size === 0) {
        errors.doc_owner_nid = ["Owner NID document is required."];
      }
      if (totalSelectedUploadBytes(data) > MAX_TOTAL_UPLOAD_BYTES) {
        setStepBanner(
          "All attached files together exceed the 4 MB limit. Remove or compress one or more files before continuing.",
        );
        return errors;
      }
      return Object.keys(errors).length > 0 ? errors : null;
    }

    if (currentStep === 3) {
      if (!paymentConfigured) {
        setStepBanner(
          "Payment details have not been published by the secretariat yet, so submission is currently paused.",
        );
        return {};
      }
      const parsed = applicationPaymentSchema.safeParse(raw);
      const errors: ErrorMap = parsed.success ? {} : parsed.error.flatten().fieldErrors;
      const receipt = data.get("doc_payment_receipt");
      if (!(receipt instanceof File) || receipt.size === 0) {
        errors.doc_payment_receipt = ["Payment receipt upload is required."];
      }
      if (totalSelectedUploadBytes(data) > MAX_TOTAL_UPLOAD_BYTES) {
        setStepBanner(
          "All attached files together exceed the 4 MB limit. Remove or compress one or more files before continuing.",
        );
        return errors;
      }
      return Object.keys(errors).length > 0 ? errors : null;
    }

    if (currentStep === 4) {
      const errors: ErrorMap = {};
      if (data.get("rulesAccepted") !== "on") {
        errors.rulesAccepted = ["You must read and accept the KOBAEC Rules and Regulations."];
      }
      const sigName = String(data.get("signatoryName") ?? "").trim();
      const sigRole = String(data.get("signatoryRole") ?? "").trim();
      const signature = String(data.get("signature") ?? "").trim();
      if (sigName.length < 2) {
        errors.signatoryName = ["Enter the full name of the person signing."];
      }
      if (sigRole.length < 2) {
        errors.signatoryRole = ["Enter the signatory position held."];
      }
      if (!signature.startsWith("data:image/")) {
        errors.signature = ["Please draw your signature in the box before continuing."];
      }
      return Object.keys(errors).length > 0 ? errors : null;
    }

    return null;
  }

  function handleNext() {
    saveSafeDraft();
    const errors = validateStep(step);
    if (errors) {
      setClientErrors(errors);
      if (Object.keys(errors).length > 0 && !stepBanner) {
        setStepBanner("Please check the highlighted fields below before continuing.");
      }
      return;
    }

    setClientErrors({});
    setStepBanner(null);

    const nextStep = Math.min(step + 1, STEP_TITLES.length - 1);
    if (nextStep === 4) {
      setHasReachedSignatureStep(true);
    }
    if (nextStep === 5 && formRef.current) {
      setReviewData(buildReviewSnapshot(new FormData(formRef.current)));
    }
    shouldFocusHeadingRef.current = true;
    setStep(nextStep);
  }

  function handleBack() {
    saveSafeDraft();
    setClientErrors({});
    setStepBanner(null);
    shouldFocusHeadingRef.current = true;
    setStep((prev) => Math.max(prev - 1, 0));
  }

  function jumpToStep(targetStep: number) {
    saveSafeDraft();
    if (targetStep === 4) setHasReachedSignatureStep(true);
    shouldFocusHeadingRef.current = true;
    setStep(targetStep);
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      onChange={saveSafeDraft}
      onSubmit={(event) => {
        saveSafeDraft();
        const form = formRef.current;
        if (!form) return;
        const data = new FormData(form);
        if (data.get("declaration") !== "on") {
          event.preventDefault();
          setClientErrors({
            declaration: ["Please read and accept the declaration to submit."],
          });
          setStepBanner("Accept the declaration before submitting.");
        }
      }}
      className="space-y-6"
      noValidate
    >
      <Stepper steps={[...STEP_TITLES]} current={step} />

      {restoredDraft && (
        <Notice tone="info" title="Saved text draft restored">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              Non-sensitive text fields were restored from this browser session. NID,
              passport, files, and signature are not stored in browser storage and must
              be re-entered if you refreshed the page.
            </span>
            <Button type="button" variant="secondary" size="sm" onClick={clearSavedDraft}>
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Clear draft
            </Button>
          </div>
        </Notice>
      )}

      {state.message && !state.ok && (
        <Notice tone="danger" title="Application not submitted">
          <p>{state.message}</p>
          {Object.keys(serverErrors).length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {Object.entries(serverErrors).map(([field, messages]) => (
                <li key={field}>
                  <button
                    type="button"
                    className="font-medium underline underline-offset-2"
                    onClick={() => {
                      const targetStep = FIELD_STEP[field] ?? 0;
                      jumpToStep(targetStep);
                      setTimeout(() => {
                        const el = document.getElementById(field);
                        el?.scrollIntoView({ behavior: "smooth", block: "center" });
                        (el as HTMLInputElement | null)?.focus?.();
                      }, 60);
                    }}
                  >
                    {FIELD_LABELS[field] ?? field}
                  </button>
                  {": "}
                  {messages?.[0]}
                </li>
              ))}
            </ul>
          )}
        </Notice>
      )}

      {stepBanner && (
        <Notice tone="warning" title="Before continuing">
          {stepBanner}
        </Notice>
      )}

      {/* Step 1: Agency */}
      <section hidden={step !== 0} aria-hidden={step !== 0}>
        <FormSection
          icon={Building2}
          title="Step 1: Agency information"
          description="Details as they appear on your trade licence and registration documents."
          headingRef={step === 0 ? stepHeadingRef : undefined}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Agency trading name"
              id="agencyName"
              name="agencyName"
              required
              error={err.agencyName?.[0]}
            />

            <Field
              label="Registered legal name"
              id="legalName"
              name="legalName"
              required
              error={err.legalName?.[0]}
            />

            <Field
              label="Year established"
              id="yearEstablished"
              name="yearEstablished"
              type="number"
              min={1971}
              max={new Date().getFullYear()}
              error={err.yearEstablished?.[0]}
            />

            <Field
              label="Trade licence number"
              id="tradeLicenseNo"
              name="tradeLicenseNo"
              required
              error={err.tradeLicenseNo?.[0]}
            />

            <Field
              label="TIN number"
              id="tinNumber"
              name="tinNumber"
              error={err.tinNumber?.[0]}
            />

            <Field
              label="Company registration number"
              id="companyRegNo"
              name="companyRegNo"
              error={err.companyRegNo?.[0]}
              hint="RJSC number, if incorporated"
            />
          </div>

          <div className="mt-4">
            <TextareaField
              label="Office address"
              id="officeAddress"
              name="officeAddress"
              required
              rows={2}
              error={err.officeAddress?.[0]}
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="City" id="city" name="city" required error={err.city?.[0]} />

            <Field label="District" id="district" name="district" error={err.district?.[0]} />

            <Field
              label="Official email"
              id="email"
              name="email"
              type="email"
              required
              error={err.email?.[0]}
            />

            <Field
              label="Office phone"
              id="phone"
              name="phone"
              type="tel"
              required
              error={err.phone?.[0]}
              hint="Bangladeshi mobile number"
            />

            <Field label="Website" id="website" name="website" type="url" error={err.website?.[0]} />

            <Field
              label="Facebook page"
              id="facebookUrl"
              name="facebookUrl"
              type="url"
              error={err.facebookUrl?.[0]}
            />
          </div>

          <div className="mt-4 sm:max-w-xs">
            <SelectField
              label="Membership type requested"
              id="requestedType"
              name="requestedType"
              defaultValue="GENERAL"
              error={err.requestedType?.[0]}
            >
              <option value="GENERAL">General member</option>
              <option value="ASSOCIATE">Associate member</option>
            </SelectField>
          </div>
        </FormSection>
      </section>

      {/* Step 2: Owner */}
      <section hidden={step !== 1} aria-hidden={step !== 1}>
        <FormSection
          icon={User}
          title="Step 2: Owner information"
          description="The person legally responsible for the agency. This account becomes the primary portal login on approval."
          headingRef={step === 1 ? stepHeadingRef : undefined}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Owner full name"
              id="ownerName"
              name="ownerName"
              required
              error={err.ownerName?.[0]}
            />

            <Field
              label="Owner email"
              id="ownerEmail"
              name="ownerEmail"
              type="email"
              required
              error={err.ownerEmail?.[0]}
            />

            <Field
              label="Owner phone"
              id="ownerPhone"
              name="ownerPhone"
              type="tel"
              required
              error={err.ownerPhone?.[0]}
              hint="Bangladeshi mobile number"
            />

            <Field
              label="NID number"
              id="ownerNid"
              name="ownerNid"
              inputMode="numeric"
              error={err.ownerNid?.[0]}
              hint="10, 13 or 17 digits (not saved in browser draft)"
            />

            <Field
              label="Passport number"
              id="ownerPassport"
              name="ownerPassport"
              error={err.ownerPassport?.[0]}
              hint="Optional (not saved in browser draft)"
            />
          </div>
        </FormSection>
      </section>

      {/* Step 3: Documents */}
      <section hidden={step !== 2} aria-hidden={step !== 2}>
        <FormSection
          icon={FolderUp}
          title="Step 3: Supporting documents"
          description="PDF, JPG or PNG. All attached files across the whole submission must stay within 4 MB total. Stored privately for KOBAEC review only."
          headingRef={step === 2 ? stepHeadingRef : undefined}
        >
          <div className="space-y-5">
            <div>
              <FileUploader
                name="doc_trade_license"
                label="Trade licence"
                description="Required · current and valid"
                required
              />
              {err.doc_trade_license?.[0] && (
                <p className="mt-1.5 text-caption font-medium text-danger" role="alert">
                  {err.doc_trade_license[0]}
                </p>
              )}
            </div>
            <div>
              <FileUploader
                name="doc_owner_nid"
                label="Owner NID"
                description="Required · both sides"
                required
              />
              {err.doc_owner_nid?.[0] && (
                <p className="mt-1.5 text-caption font-medium text-danger" role="alert">
                  {err.doc_owner_nid[0]}
                </p>
              )}
            </div>
            <FileUploader name="doc_tin" label="TIN certificate" description="Optional" />
            <FileUploader
              name="doc_company_reg"
              label="Company registration"
              description="Optional · RJSC incorporation certificate"
            />
            <FileUploader name="doc_owner_passport" label="Owner passport" description="Optional" />
            <FileUploader
              name="doc_office_photo"
              label="Office photographs"
              description="Optional · exterior signage and interior"
              multiple
            />
          </div>
        </FormSection>
      </section>

      {/* Step 4: Payment */}
      <section hidden={step !== 3} aria-hidden={step !== 3}>
        <FormSection
          icon={Receipt}
          title="Step 4: Membership fee payment"
          description="Pay the fee first, then record your transaction details and upload the receipt."
          headingRef={step === 3 ? stepHeadingRef : undefined}
        >
          {paymentConfigured ? (
            <div className="rounded-md border border-border bg-surface-muted p-4">
              <p className="text-small text-ink">
                Amount due:{" "}
                <strong className="text-body font-semibold tabular-nums">
                  {new Intl.NumberFormat("en-BD", {
                    style: "currency",
                    currency,
                    maximumFractionDigits: 0,
                  }).format(fee)}
                </strong>
              </p>
              <p className="mt-2 whitespace-pre-line text-small leading-relaxed text-ink-muted">
                {paymentInstructions}
              </p>
            </div>
          ) : (
            <Notice tone="warning" title="Online payment details are not published yet">
              Official bank and mobile-money accounts have not been configured by the
              secretariat. Application submission is paused until payment details are
              published — contact{" "}
              <a href={`mailto:${secretariatEmail}`} className="font-medium underline">
                {secretariatEmail}
              </a>{" "}
              for assistance.
            </Notice>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field
              label="Amount paid"
              id="paymentAmount"
              name="paymentAmount"
              type="number"
              min={1}
              step="0.01"
              defaultValue={fee}
              required
              error={err.paymentAmount?.[0]}
              hint={`In ${currency}. Enter what you actually transferred.`}
            />

            <SelectField
              label="How you paid"
              id="paymentMethod"
              name="paymentMethod"
              defaultValue="BANK_TRANSFER"
              required
              error={err.paymentMethod?.[0]}
            >
              <option value="BANK_TRANSFER">Bank transfer</option>
              <option value="BKASH">bKash</option>
              <option value="NAGAD">Nagad</option>
              <option value="ROCKET">Rocket</option>
              <option value="CHEQUE">Cheque</option>
              <option value="CASH">Cash</option>
            </SelectField>

            <Field
              label="Transaction ID or reference"
              id="paymentTransactionRef"
              name="paymentTransactionRef"
              required
              error={err.paymentTransactionRef?.[0]}
              hint="The TrxID, cheque number or bank reference shown on your receipt."
              className="font-mono"
            />

            <Field
              label="Date paid"
              id="paymentDate"
              name="paymentDate"
              type="date"
              max={todayIso || undefined}
              required
              error={err.paymentDate?.[0]}
            />
          </div>

          <div className="mt-5">
            <FileUploader
              name="doc_payment_receipt"
              label="Payment receipt"
              description="Required · bank slip, bKash/Nagad confirmation screenshot or stamped receipt. Transaction ID must be readable."
              required
            />
            {err.doc_payment_receipt?.[0] && (
              <p className="mt-1.5 text-caption font-medium text-danger" role="alert">
                {err.doc_payment_receipt[0]}
              </p>
            )}
          </div>
        </FormSection>
      </section>

      {/* Step 5: Rules and signature */}
      <section hidden={step !== 4} aria-hidden={step !== 4}>
        <FormSection
          icon={ScrollText}
          title="Step 5: Rules and signature"
          description="Every member agency accepts the KOBAEC Rules and Regulations in full on joining."
          headingRef={step === 4 ? stepHeadingRef : undefined}
        >
          <p lang="bn" className="text-small font-medium text-ink">
            মৌলিক উদ্দেশ্য, নীতিমালা ও বিধিমালা
          </p>
          <p className="mt-1 text-small text-ink-muted">
            The governing rules of the Korea Bangladesh Education Council — 30 sections
            covering member independence, student management, ethical standards,
            advertising, code of conduct, complaints and disciplinary procedure.
          </p>

          <DocumentReader
            src={rulesPdfUrl}
            title="মৌলিক উদ্দেশ্য, নীতিমালা ও বিধিমালা"
            className="mt-3"
          />

          {rulesVersion && (
            <p className="mt-2 text-caption text-ink-muted">
              You are signing version {rulesVersion}. This version is recorded with your
              application.
            </p>
          )}

          <label className="mt-4 flex cursor-pointer items-start gap-3">
            <Checkbox id="rulesAccepted" name="rulesAccepted" required className="mt-0.5" />
            <span className="text-small text-ink">
              I have read the KOBAEC Rules and Regulations in full, I accept them on
              behalf of the agency named above, and I understand that breaching them may
              lead to suspension or termination of membership.
            </span>
          </label>
          {err.rulesAccepted && (
            <p className="mt-1.5 text-caption font-medium text-danger" role="alert">
              {err.rulesAccepted[0]}
            </p>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field
              label="Full name of the person signing"
              id="signatoryName"
              name="signatoryName"
              required
              autoComplete="name"
              error={err.signatoryName?.[0]}
            />
            <Field
              label="Position held"
              id="signatoryRole"
              name="signatoryRole"
              required
              error={err.signatoryRole?.[0]}
              hint="e.g. Proprietor, Managing Director, Chairman."
            />
          </div>

          <div className="mt-5">
            {hasReachedSignatureStep ? (
              <SignaturePad
                name="signature"
                label="Signature"
                required
                error={err.signature}
                hint="Draw your signature clearly inside the box. Touch, mouse, and stylus are supported."
              />
            ) : (
              <p className="text-small text-ink-muted">
                Signature pad loads when you reach Step 5.
              </p>
            )}
          </div>
        </FormSection>
      </section>

      {/* Step 6: Review and submit */}
      <section hidden={step !== 5} aria-hidden={step !== 5}>
        <FormSection
          icon={ShieldCheck}
          title="Step 6: Review and submit"
          description="Check every section carefully before submitting your application."
          headingRef={step === 5 ? stepHeadingRef : undefined}
        >
          {reviewData && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="text-small font-semibold text-ink">Agency & Owner summary</h3>
                <button
                  type="button"
                  onClick={() => jumpToStep(0)}
                  className="text-caption font-medium text-brand-700 hover:underline dark:text-brand-300"
                >
                  Edit details
                </button>
              </div>
              <Facts
                items={[
                  { label: "Agency name", value: reviewData.agencyName || "—" },
                  { label: "Legal name", value: reviewData.legalName || "—" },
                  { label: "Trade licence", value: reviewData.tradeLicenseNo || "—" },
                  { label: "City", value: reviewData.city || "—" },
                  { label: "Official email", value: reviewData.email || "—" },
                  { label: "Office phone", value: reviewData.phone || "—" },
                  { label: "Membership type", value: reviewData.requestedType },
                  { label: "Owner name", value: reviewData.ownerName || "—" },
                  { label: "Owner email", value: reviewData.ownerEmail || "—" },
                  {
                    label: "Owner ID provided",
                    value:
                      [
                        reviewData.hasNid ? "NID entered" : null,
                        reviewData.hasPassport ? "Passport entered" : null,
                      ]
                        .filter(Boolean)
                        .join(", ") || "None",
                  },
                ]}
              />

              <div className="flex items-center justify-between border-b border-border pb-2 pt-2">
                <h3 className="text-small font-semibold text-ink">Documents, payment & signature</h3>
                <button
                  type="button"
                  onClick={() => jumpToStep(2)}
                  className="text-caption font-medium text-brand-700 hover:underline dark:text-brand-300"
                >
                  Review files or payment
                </button>
              </div>
              <Facts
                items={[
                  {
                    label: "Attached files",
                    value:
                      reviewData.uploadedDocs.length > 0
                        ? reviewData.uploadedDocs.join(" · ")
                        : "None attached",
                  },
                  {
                    label: "Fee paid",
                    value: `${reviewData.paymentAmount || "—"} ${currency} (${reviewData.paymentMethod})`,
                  },
                  {
                    label: "Transaction reference",
                    value: reviewData.paymentTransactionRef || "—",
                  },
                  { label: "Date paid", value: reviewData.paymentDate || "—" },
                  {
                    label: "Signatory",
                    value: reviewData.signatoryName
                      ? `${reviewData.signatoryName} (${reviewData.signatoryRole})`
                      : "—",
                  },
                  {
                    label: "Digital signature",
                    value: reviewData.hasSignature ? "Signed" : "Missing",
                  },
                ]}
              />
            </div>
          )}

          <div className="mt-6 rounded-md border border-border bg-surface-muted p-4 text-small leading-relaxed text-ink-muted">
            <p className="font-medium text-ink">Declaration</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                The information and documents submitted are accurate, current and belong
                to the agency named above.
              </li>
              <li>
                The agency is legally registered in Bangladesh and authorised to operate
                as an education consultancy.
              </li>
              <li>
                On admission the agency will comply with all KOBAEC policies, ethical
                standards, regulations and operating procedures, including any subsequent
                versions.
              </li>
              <li>
                The agency accepts the authority of KOBAEC&apos;s complaints and
                disciplinary process, up to and including suspension or termination of
                membership.
              </li>
            </ul>
          </div>

          <label className="mt-4 flex cursor-pointer items-start gap-3">
            <Checkbox id="declaration" name="declaration" required className="mt-0.5" />
            <span className="text-small text-ink">
              I have read and accept the declaration above, and I am authorised to submit
              this application on behalf of the agency.
            </span>
          </label>
          {err.declaration && (
            <p className="mt-1.5 text-caption font-medium text-danger" role="alert">
              {err.declaration[0]}
            </p>
          )}
        </FormSection>
      </section>

      {/* Step navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
        <div>
          {step > 0 && (
            <Button type="button" variant="secondary" onClick={handleBack}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {step < STEP_TITLES.length - 1 ? (
            <Button type="button" onClick={handleNext}>
              Continue to {STEP_TITLES[step + 1]}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          ) : (
            <SubmitButton
              size="lg"
              disabled={!paymentConfigured}
              pendingLabel="Submitting application…"
            >
              {paymentConfigured
                ? "Submit application"
                : "Submission paused until payment details are set"}
            </SubmitButton>
          )}
        </div>
      </div>
    </form>
  );
}

function FormSection({
  icon: Icon,
  title,
  description,
  headingRef,
  children,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  headingRef?: React.RefObject<HTMLHeadingElement | null>;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <div className="mb-5 flex gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-brand-700 dark:text-brand-200">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <div>
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-h3 text-ink outline-none"
          >
            {title}
          </h2>
          <p className="mt-0.5 text-small text-ink-muted">{description}</p>
        </div>
      </div>
      {children}
    </Card>
  );
}
