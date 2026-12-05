"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  Building2,
  User,
  FolderUp,
  ShieldCheck,
  Receipt,
  ScrollText,
} from "lucide-react";

import {
  submitMembershipApplication,
  type ActionState,
} from "@/actions/applications";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/misc";
import { Alert } from "@/components/ui/misc";
import { FileUploader } from "@/components/shared/file-uploader";
import { SignaturePad } from "@/components/shared/signature-pad";
import { DocumentReader } from "@/components/shared/document-reader";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: ActionState = { ok: false };

/**
 * Field labels for the error summary.
 *
 * The form is long enough that a failing field is usually off-screen, so a
 * banner saying "some details need correcting" leaves someone scrolling a
 * five-section form hunting for red text. The summary names each problem and
 * links to it.
 */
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
  const err = state.errors ?? {};
  const paymentConfigured = Boolean(paymentInstructions?.trim());

  return (
    <form action={formAction} className="min-w-0 space-y-6" noValidate>
      {state.message && !state.ok && (
        <Alert variant="destructive" title="Application not submitted">
          {state.message}

          {Object.keys(err).length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {Object.entries(err).map(([field, messages]) => (
                <li key={field}>
                  <a
                    href={`#${field}`}
                    className="font-medium underline underline-offset-2"
                    onClick={(event) => {
                      // Jump to the field and put the cursor in it, rather than
                      // only moving the page — the applicant should land ready
                      // to type.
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
        </Alert>
      )}

      {/* ── Agency information ──────────────────────────────────────────── */}
      <FormSection
        icon={Building2}
        title="Agency information"
        description="Details as they appear on your trade licence and registration documents."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Agency trading name" htmlFor="agencyName" required error={err.agencyName}>
            <Input id="agencyName" name="agencyName" required />
          </Field>

          <Field label="Registered legal name" htmlFor="legalName" required error={err.legalName}>
            <Input id="legalName" name="legalName" required />
          </Field>

          <Field label="Year established" htmlFor="yearEstablished" error={err.yearEstablished}>
            <Input
              id="yearEstablished"
              name="yearEstablished"
              type="number"
              min={1971}
              max={new Date().getFullYear()}
            />
          </Field>

          <Field label="Trade licence number" htmlFor="tradeLicenseNo" required error={err.tradeLicenseNo}>
            <Input id="tradeLicenseNo" name="tradeLicenseNo" required />
          </Field>

          <Field label="TIN number" htmlFor="tinNumber" error={err.tinNumber}>
            <Input id="tinNumber" name="tinNumber" />
          </Field>

          <Field
            label="Company registration number"
            htmlFor="companyRegNo"
            error={err.companyRegNo}
            hint="RJSC number, if incorporated"
          >
            <Input id="companyRegNo" name="companyRegNo" />
          </Field>
        </div>

        <Field
          label="Office address"
          htmlFor="officeAddress"
          required
          error={err.officeAddress}
          className="mt-4"
        >
          <Textarea
            id="officeAddress"
            name="officeAddress"
            required
            rows={2}
          />
        </Field>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="City" htmlFor="city" required error={err.city}>
            <Input id="city" name="city" required />
          </Field>

          <Field label="District" htmlFor="district" error={err.district}>
            <Input id="district" name="district" />
          </Field>

          <Field label="Official email" htmlFor="email" required error={err.email}>
            <Input id="email" name="email" type="email" required />
          </Field>

          <Field
            label="Office phone"
            htmlFor="phone"
            required
            error={err.phone}
            hint="Bangladeshi mobile number"
          >
            <Input id="phone" name="phone" type="tel" required />
          </Field>

          <Field label="Website" htmlFor="website" error={err.website}>
            <Input id="website" name="website" type="url" />
          </Field>

          <Field label="Facebook page" htmlFor="facebookUrl" error={err.facebookUrl}>
            <Input
              id="facebookUrl"
              name="facebookUrl"
              type="url"
            />
          </Field>
        </div>

        <Field
          label="Membership type requested"
          htmlFor="requestedType"
          error={err.requestedType}
          className="mt-4 sm:max-w-xs"
        >
          <Select id="requestedType" name="requestedType" defaultValue="GENERAL">
            <option value="GENERAL">General member</option>
            <option value="ASSOCIATE">Associate member</option>
          </Select>
        </Field>
      </FormSection>

      {/* ── Owner information ───────────────────────────────────────────── */}
      <FormSection
        icon={User}
        title="Owner information"
        description="The person legally responsible for the agency. This account becomes the agency's primary portal login on approval."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Owner full name" htmlFor="ownerName" required error={err.ownerName}>
            <Input id="ownerName" name="ownerName" required />
          </Field>

          <Field label="Owner email" htmlFor="ownerEmail" required error={err.ownerEmail}>
            <Input id="ownerEmail" name="ownerEmail" type="email" required />
          </Field>

          <Field
            label="Owner phone"
            htmlFor="ownerPhone"
            required
            error={err.ownerPhone}
            hint="Bangladeshi mobile number"
          >
            <Input id="ownerPhone" name="ownerPhone" type="tel" required />
          </Field>

          <Field
            label="NID number"
            htmlFor="ownerNid"
            error={err.ownerNid}
            hint="10, 13 or 17 digits"
          >
            <Input id="ownerNid" name="ownerNid" inputMode="numeric" />
          </Field>

          <Field label="Passport number" htmlFor="ownerPassport" error={err.ownerPassport}>
            <Input id="ownerPassport" name="ownerPassport" />
          </Field>
        </div>
      </FormSection>

      {/* ── Documents ───────────────────────────────────────────────────── */}
      <FormSection
        icon={FolderUp}
        title="Supporting documents"
        description="PDF, JPG or PNG. All attached files in one submission must stay within 4 MB total. Documents are stored privately and visible only to the KOBAEC review team."
      >
        <div className="space-y-5">
          <FileUploader
            name="doc_trade_license"
            label="Trade licence"
            description="Required · current and valid"
            required
          />
          <FileUploader name="doc_owner_nid" label="Owner NID" description="Required · both sides" required />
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

      {/* ── Membership fee ──────────────────────────────────────────────── */}
      <FormSection
        icon={Receipt}
        title="Membership fee payment"
        description="Pay the fee first, then record it here. Your application cannot be approved until the secretariat has checked the receipt against our records."
      >
        {paymentConfigured ? (
          <div className="rounded-lg border border-border bg-muted/40 p-4">
            <p className="text-sm">
              Amount due:{" "}
              <strong className="text-base">
                {new Intl.NumberFormat("en-BD", {
                  style: "currency",
                  currency,
                  maximumFractionDigits: 0,
                }).format(fee)}
              </strong>
            </p>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {paymentInstructions}
            </p>
          </div>
        ) : (
          <Alert
            variant="warning"
            title="Online payment details are not published yet"
          >
            Official bank and mobile-money accounts have not been configured by the
            secretariat. Application submission is paused until payment details are
            published — contact{" "}
            <a href={`mailto:${secretariatEmail}`} className="font-medium underline">
              {secretariatEmail}
            </a>{" "}
            for assistance.
          </Alert>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field
            label="Amount paid"
            htmlFor="paymentAmount"
            required
            error={err.paymentAmount}
            hint={`In ${currency}. Enter what you actually transferred.`}
          >
            <Input
              id="paymentAmount"
              name="paymentAmount"
              type="number"
              min={1}
              step="0.01"
              defaultValue={fee}
              required
            />
          </Field>

          <Field
            label="How you paid"
            htmlFor="paymentMethod"
            required
            error={err.paymentMethod}
          >
            <Select id="paymentMethod" name="paymentMethod" defaultValue="BANK_TRANSFER" required>
              <option value="BANK_TRANSFER">Bank transfer</option>
              <option value="BKASH">bKash</option>
              <option value="NAGAD">Nagad</option>
              <option value="ROCKET">Rocket</option>
              <option value="CHEQUE">Cheque</option>
              <option value="CASH">Cash</option>
            </Select>
          </Field>

          <Field
            label="Transaction ID or reference"
            htmlFor="paymentTransactionRef"
            required
            error={err.paymentTransactionRef}
            hint="The TrxID, cheque number or bank reference shown on your receipt."
          >
            <Input id="paymentTransactionRef" name="paymentTransactionRef" required />
          </Field>

          <Field
            label="Date paid"
            htmlFor="paymentDate"
            required
            error={err.paymentDate}
          >
            <Input
              id="paymentDate"
              name="paymentDate"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              required
            />
          </Field>
        </div>

        <div className="mt-5">
          <FileUploader
            name="doc_payment_receipt"
            label="Payment receipt"
            description="Required · bank slip, bKash/Nagad confirmation screenshot or stamped receipt. The transaction ID must be readable."
            required
          />
        </div>
      </FormSection>

      {/* ── Rules and regulations ───────────────────────────────────────── */}
      <FormSection
        icon={ScrollText}
        title="KOBAEC Rules and Regulations"
        description="Every member agency accepts these in full on joining. Read the document, then sign below."
      >
        <p lang="bn" className="text-sm font-medium">মৌলিক উদ্দেশ্য, নীতিমালা ও বিধিমালা</p>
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
          <div className="mt-3 rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            The compiled PDF rulebook is not attached yet. Review all published policies on the{" "}
            <Link href="/policies" className="font-medium text-foreground underline underline-offset-2">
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

        <label className="mt-4 flex cursor-pointer items-start gap-3">
          <Checkbox id="rulesAccepted" name="rulesAccepted" required className="mt-0.5" />
          <span className="text-sm">
            I have read the KOBAEC Rules and Regulations in full, I accept them on behalf
            of the agency named above, and I understand that breaching them may lead to
            suspension or termination of membership.
          </span>
        </label>
        {err.rulesAccepted && (
          <p className="mt-1.5 text-xs font-medium text-destructive" role="alert">
            {err.rulesAccepted[0]}
          </p>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field
            label="Full name of the person signing"
            htmlFor="signatoryName"
            required
            error={err.signatoryName}
          >
            <Input id="signatoryName" name="signatoryName" required autoComplete="name" />
          </Field>
          <Field
            label="Position held"
            htmlFor="signatoryRole"
            required
            error={err.signatoryRole}
            hint="e.g. Proprietor, Managing Director, Chairman."
          >
            <Input id="signatoryRole" name="signatoryRole" required />
          </Field>
        </div>

        <div className="mt-4">
          <SignaturePad
            name="signature"
            label="Signature"
            required
            error={err.signature}
            hint="Draw your signature with a finger on a phone or tablet, or with the mouse or trackpad on a computer."
          />
        </div>
      </FormSection>

      {/* ── Declaration ─────────────────────────────────────────────────── */}
      <FormSection
        icon={ShieldCheck}
        title="Declaration"
        description="Read carefully. A false declaration is grounds for rejection or, after admission, termination of membership."
      >
        <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground">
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

        <label className="mt-4 flex cursor-pointer items-start gap-3">
          <Checkbox id="declaration" name="declaration" required className="mt-0.5" />
          <span className="text-sm">
            I have read and accept the declaration above, and I am authorised to submit
            this application on behalf of the agency.
          </span>
        </label>
        {err.declaration && (
          <p className="mt-1.5 text-xs font-medium text-destructive" role="alert">
            {err.declaration[0]}
          </p>
        )}
      </FormSection>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          You will receive a reference number by email immediately after submitting.
        </p>
        <SubmitButton
          size="lg"
          disabled={!paymentConfigured}
          pendingLabel="Submitting application…"
        >
          {paymentConfigured
            ? "Submit application"
            : "Submission paused until payment details are set"}
        </SubmitButton>
      </div>
    </form>
  );
}

function FormSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="mb-5 flex gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-800 dark:bg-brand-900 dark:text-brand-100">
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}
