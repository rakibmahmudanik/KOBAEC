"use client";

import { useActionState, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";

import {
  submitMembershipApplication,
  type ActionState,
} from "@/actions/applications";
import {
  CheckboxField,
  Field,
  FileUpload,
  FormActions,
  FormAlert,
  FormSection,
  PaymentDetails,
  SelectField,
  SubmitButton,
  TextareaField,
} from "@/components/ds";
import { DocumentReader } from "@/components/shared/document-reader";

const SignaturePad = dynamic(
  () => import("@/components/shared/signature-pad").then((m) => m.SignaturePad),
  {
    ssr: false,
    loading: () => (
      <div className="h-44 w-full animate-pulse rounded-lg border border-border bg-muted" />
    ),
  },
);

const initialState: ActionState = { ok: false };

const MAX_SUBMISSION_BYTES = 4 * 1024 * 1024;

function formatBytesSummary(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

/**
 * Field labels for the top validation error summary.
 * Links jump straight to the failing control so the applicant lands ready to edit.
 */
const FIELD_LABELS: Record<string, string> = {
  attachments: "Uploaded documents & signature",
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
  rulesPdfUrl: string | null;
  rulesVersion: string | null;
}) {
  const [state, formAction] = useActionState(submitMembershipApplication, initialState);
  const [todayIso, setTodayIso] = useState("");
  const [fileBytesMap, setFileBytesMap] = useState<Record<string, number>>({});
  const [signatureBytes, setSignatureBytes] = useState(0);
  const [clientSizeError, setClientSizeError] = useState<string | null>(null);
  const err = state.errors ?? {};
  const paymentConfigured = Boolean(paymentInstructions?.trim());

  const totalFileBytes = Object.values(fileBytesMap).reduce((sum, n) => sum + n, 0);
  const totalPayloadBytes = totalFileBytes + signatureBytes;
  const payloadOverLimit = totalPayloadBytes > MAX_SUBMISSION_BYTES;

  const updateFieldBytes = (field: string, files: File[]) => {
    const bytes = files.reduce((sum, file) => sum + file.size, 0);
    setFileBytesMap((prev) => ({ ...prev, [field]: bytes }));
    setClientSizeError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    // Recompute exact byte sizes directly from DOM inputs at submit time so the
    // combined payload check cannot drift out of sync with browser state.
    const form = event.currentTarget;
    const fileInputs = Array.from(form.querySelectorAll<HTMLInputElement>('input[type="file"]'));
    const domFileBytes = fileInputs.reduce(
      (sum, input) =>
        sum + Array.from(input.files ?? []).reduce((inner, f) => inner + f.size, 0),
      0,
    );
    const sigInput = form.querySelector<HTMLInputElement>('input[name="signature"]');
    const domSigBytes = sigInput?.value ? new Blob([sigInput.value]).size : 0;
    const domTotal = domFileBytes + domSigBytes;

    if (domTotal > MAX_SUBMISSION_BYTES) {
      event.preventDefault();
      const msg = `Combined size of all uploaded documents (${formatBytesSummary(domFileBytes)}) and your signature (${formatBytesSummary(domSigBytes)}) is ${formatBytesSummary(domTotal)}, which exceeds the 4.00 MB submission limit. Please use smaller files or fewer attachments before submitting.`;
      setClientSizeError(msg);
      document
        .getElementById("attachments")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setClientSizeError(null);
  };

  useEffect(() => {
    setTodayIso(new Date().toISOString().slice(0, 10));
  }, []);

  const formattedFee = new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(fee);

  const topErrorMessage = clientSizeError ?? (!state.ok ? state.message : undefined);

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      className="min-w-0 space-y-6"
      noValidate
    >
      {topErrorMessage && (
        <FormAlert tone="danger" title="Application not submitted">
          <p className="mt-1">{topErrorMessage}</p>

          {!clientSizeError && Object.keys(err).length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {Object.entries(err).map(([field, messages]) => (
                <li key={field}>
                  <a
                    href={`#${field}`}
                    className="font-medium underline underline-offset-2"
                    onClick={(event) => {
                      event.preventDefault();
                      const el = document.getElementById(field);
                      el?.scrollIntoView({ behavior: "smooth", block: "center" });
                      (el as HTMLInputElement | null)?.focus?.();
                    }}
                  >
                    {FIELD_LABELS[field] ?? field}
                  </a>
                  {": "}
                  {messages?.[0]}
                </li>
              ))}
            </ul>
          )}
        </FormAlert>
      )}

      {/* 1. Agency information */}
      <FormSection
        step={1}
        title="Agency information"
        description="Details as they appear on your trade licence and registration documents."
      >
        <Field
          label="Agency trading name"
          id="agencyName"
          name="agencyName"
          autoComplete="organization"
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
          hint="RJSC number, if incorporated"
          error={err.companyRegNo?.[0]}
        />

        <TextareaField
          label="Office address"
          id="officeAddress"
          name="officeAddress"
          autoComplete="street-address"
          rows={2}
          required
          error={err.officeAddress?.[0]}
        />

        <Field
          label="City"
          id="city"
          name="city"
          autoComplete="address-level2"
          required
          error={err.city?.[0]}
        />

        <Field
          label="District"
          id="district"
          name="district"
          autoComplete="address-level1"
          error={err.district?.[0]}
        />

        <Field
          label="Official email"
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          error={err.email?.[0]}
        />

        <Field
          label="Office phone"
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          hint="Bangladeshi mobile number"
          required
          error={err.phone?.[0]}
        />

        <Field
          label="Website"
          id="website"
          name="website"
          type="url"
          autoComplete="url"
          error={err.website?.[0]}
        />

        <Field
          label="Facebook page"
          id="facebookUrl"
          name="facebookUrl"
          type="url"
          error={err.facebookUrl?.[0]}
        />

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
      </FormSection>

      {/* 2. Owner information */}
      <FormSection
        step={2}
        title="Owner information"
        description="The person legally responsible for the agency. This account becomes the agency's primary portal login on approval."
      >
        <Field
          label="Owner full name"
          id="ownerName"
          name="ownerName"
          autoComplete="name"
          required
          error={err.ownerName?.[0]}
        />

        <Field
          label="Owner email"
          id="ownerEmail"
          name="ownerEmail"
          type="email"
          autoComplete="email"
          required
          error={err.ownerEmail?.[0]}
        />

        <Field
          label="Owner phone"
          id="ownerPhone"
          name="ownerPhone"
          type="tel"
          autoComplete="tel"
          hint="Bangladeshi mobile number"
          required
          error={err.ownerPhone?.[0]}
        />

        <Field
          label="NID number"
          id="ownerNid"
          name="ownerNid"
          inputMode="numeric"
          hint="10, 13 or 17 digits"
          error={err.ownerNid?.[0]}
        />

        <Field
          label="Passport number"
          id="ownerPassport"
          name="ownerPassport"
          error={err.ownerPassport?.[0]}
        />
      </FormSection>

      {/* 3. Supporting documents */}
      <FormSection
        step={3}
        title="Supporting documents"
        description="PDF, JPG or PNG. All attached files in one submission must stay within 4 MB total. Documents are stored privately and visible only to the KOBAEC review team."
      >
        <div id="attachments" className="space-y-5 sm:col-span-2">
          <FileUpload
            name="doc_trade_license"
            label="Trade licence"
            hint="Required · PDF, JPG or PNG · current and valid (4 MB total submission limit)"
            maxMb={4}
            required
            error={err.doc_trade_license?.[0]}
            onFilesChange={(files) => updateFieldBytes("doc_trade_license", files)}
          />
          <FileUpload
            name="doc_owner_nid"
            label="Owner NID"
            hint="Required · PDF, JPG or PNG · both sides (4 MB total submission limit)"
            maxMb={4}
            required
            error={err.doc_owner_nid?.[0]}
            onFilesChange={(files) => updateFieldBytes("doc_owner_nid", files)}
          />
          <FileUpload
            name="doc_tin"
            label="TIN certificate"
            hint="Optional · PDF, JPG or PNG"
            maxMb={4}
            error={err.doc_tin?.[0]}
            onFilesChange={(files) => updateFieldBytes("doc_tin", files)}
          />
          <FileUpload
            name="doc_company_reg"
            label="Company registration"
            hint="Optional · RJSC incorporation certificate"
            maxMb={4}
            error={err.doc_company_reg?.[0]}
            onFilesChange={(files) => updateFieldBytes("doc_company_reg", files)}
          />
          <FileUpload
            name="doc_owner_passport"
            label="Owner passport"
            hint="Optional · PDF, JPG or PNG"
            maxMb={4}
            error={err.doc_owner_passport?.[0]}
            onFilesChange={(files) => updateFieldBytes("doc_owner_passport", files)}
          />
          <FileUpload
            name="doc_office_photo"
            label="Office photographs"
            hint="Optional · exterior signage and interior"
            maxMb={4}
            multiple
            error={err.doc_office_photo?.[0]}
            onFilesChange={(files) => updateFieldBytes("doc_office_photo", files)}
          />
        </div>
      </FormSection>

      {/* 4. Membership fee payment */}
      <FormSection
        step={4}
        title="Membership fee payment"
        description="Pay the fee first, then record it here. Your application cannot be approved until the secretariat has checked the receipt against our records."
      >
        <PaymentDetails
          amount={formattedFee}
          methods={
            paymentConfigured
              ? [{ label: "Payment instructions", value: paymentInstructions }]
              : []
          }
        />

        {!paymentConfigured && (
          <p className="text-sm text-muted-foreground sm:col-span-2">
            Official bank and mobile-money accounts have not been configured yet.
            Application submission is paused until published — contact{" "}
            <a
              href={`mailto:${secretariatEmail}`}
              className="font-medium text-foreground underline underline-offset-2"
            >
              {secretariatEmail}
            </a>{" "}
            for assistance.
          </p>
        )}

        <Field
          label="Amount paid"
          id="paymentAmount"
          name="paymentAmount"
          type="number"
          min={1}
          step="0.01"
          defaultValue={fee}
          required
          hint={`In ${currency}. Enter what you actually transferred.`}
          error={err.paymentAmount?.[0]}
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
          hint="The TrxID, cheque number or bank reference shown on your receipt."
          error={err.paymentTransactionRef?.[0]}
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

        <div className="sm:col-span-2">
          <FileUpload
            name="doc_payment_receipt"
            label="Payment receipt"
            hint="Required · bank slip, bKash/Nagad confirmation screenshot or stamped receipt (4 MB max total)"
            maxMb={4}
            required
            error={err.doc_payment_receipt?.[0]}
            onFilesChange={(files) => updateFieldBytes("doc_payment_receipt", files)}
          />
        </div>
      </FormSection>

      {/* 5. Rules and regulations */}
      <FormSection
        step={5}
        title="KOBAEC Rules and Regulations"
        description="Every member agency accepts these in full on joining. Read the document, then sign below."
      >
        <div className="sm:col-span-2">
          <p lang="bn" className="text-sm font-medium">
            মৌলিক উদ্দেশ্য, নীতিমালা ও বিধিমালা
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            The governing rules of the Korea Bangladesh Education Council — 30 sections
            covering member independence, student management, ethical standards,
            advertising, the code of conduct, complaints and disciplinary procedure. Read
            KOBAEC&apos;s published policies before signing.
          </p>

          {rulesPdfUrl ? (
            <DocumentReader
              src={rulesPdfUrl}
              title="মৌলিক উদ্দেশ্য, নীতিমালা ও বিধিমালা"
              className="mt-3"
            />
          ) : (
            <div className="mt-3 rounded-ds-control border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
              The compiled PDF rulebook is not attached yet. Review all published policies on the{" "}
              <Link
                href="/policies"
                className="font-medium text-foreground underline underline-offset-2"
              >
                Policies &amp; regulations page
              </Link>{" "}
              before accepting below.
            </div>
          )}

          {rulesVersion && (
            <p className="mt-2 text-xs text-muted-foreground">
              You are signing version {rulesVersion}. This is recorded against your
              application, so a later revision cannot change what you agreed to.
            </p>
          )}
        </div>

        <CheckboxField
          id="rulesAccepted"
          name="rulesAccepted"
          required
          label="I have read the KOBAEC Rules and Regulations in full, I accept them on behalf of the agency named above, and I understand that breaching them may lead to suspension or termination of membership."
        />
        {err.rulesAccepted && (
          <p className="text-sm font-medium text-ds-danger-ink sm:col-span-2" role="alert">
            {err.rulesAccepted[0]}
          </p>
        )}

        <Field
          label="Full name of the person signing"
          id="signatoryName"
          name="signatoryName"
          autoComplete="name"
          required
          error={err.signatoryName?.[0]}
        />

        <Field
          label="Position held"
          id="signatoryRole"
          name="signatoryRole"
          hint="e.g. Proprietor, Managing Director, Chairman."
          required
          error={err.signatoryRole?.[0]}
        />

        <div className="min-w-0 sm:col-span-2">
          <SignaturePad
            name="signature"
            label="Signature"
            required
            error={err.signature}
            hint="Draw your signature with a finger on a phone or tablet, or with the mouse or trackpad on a computer."
            onSignatureChange={(dataUrl) => {
              setSignatureBytes(dataUrl ? new Blob([dataUrl]).size : 0);
              setClientSizeError(null);
            }}
          />
        </div>
      </FormSection>

      {/* 6. Declaration */}
      <FormSection
        step={6}
        title="Declaration"
        description="Read carefully. A false declaration is grounds for rejection or, after admission, termination of membership."
      >
        <div className="rounded-ds-control border border-border bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground sm:col-span-2">
          <p>I confirm that:</p>
          <ul className="mt-2 space-y-1.5">
            <li>
              — The information and documents submitted are accurate, current and belong
              to the agency named above.
            </li>
            <li>
              — The agency is legally registered in Bangladesh and authorised to operate
              as an education consultancy.
            </li>
            <li>
              — On admission the agency will comply with all KOBAEC policies, ethical
              standards, regulations and operating procedures, including any subsequently
              published versions.
            </li>
            <li>
              — The agency accepts the authority of KOBAEC&apos;s complaints and
              disciplinary process, up to and including suspension or termination of
              membership.
            </li>
          </ul>
        </div>

        <CheckboxField
          id="declaration"
          name="declaration"
          required
          label="I have read and accept the declaration above, and I am authorised to submit this application on behalf of the agency."
        />
        {err.declaration && (
          <p className="text-sm font-medium text-ds-danger-ink sm:col-span-2" role="alert">
            {err.declaration[0]}
          </p>
        )}
      </FormSection>

      <div
        role={payloadOverLimit || clientSizeError ? "alert" : "status"}
        className={`rounded-ds-control border p-3.5 text-sm ${
          payloadOverLimit || clientSizeError
            ? "border-destructive bg-ds-danger-soft text-ds-danger-ink"
            : "border-border bg-muted/40 text-muted-foreground"
        }`}
      >
        <p className="font-medium">
          Combined files &amp; signature size: {formatBytesSummary(totalPayloadBytes)} / 4.00 MB limit
        </p>
        {(payloadOverLimit || clientSizeError) && (
          <p className="mt-1">
            {clientSizeError ??
              "Combined file and signature size exceeds 4.00 MB. Please upload smaller files or remove optional attachments."}
          </p>
        )}
      </div>

      <FormActions note="You will receive a reference number by email immediately after submitting.">
        <SubmitButton
          size="lg"
          disabled={!paymentConfigured}
          className="w-full sm:w-auto"
          label={
            paymentConfigured
              ? "Submit application"
              : "Submission currently paused"
          }
          pendingLabel="Submitting application…"
        />
      </FormActions>
    </form>
  );
}
