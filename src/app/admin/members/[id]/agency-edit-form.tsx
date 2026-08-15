"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import { updateAgencyDetails, type AgencyAdminState } from "@/actions/agency-admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: AgencyAdminState = { ok: false };

export type AgencyEditValues = {
  id: string;
  name: string;
  legalName: string;
  yearEstablished: number | null;
  tradeLicenseNo: string | null;
  tinNumber: string | null;
  companyRegNo: string | null;
  binNumber: string | null;
  officeAddress: string;
  city: string;
  district: string | null;
  postalCode: string | null;
  phone: string;
  email: string;
  website: string | null;
  facebookUrl: string | null;
  ownerName: string;
  ownerNid: string | null;
  ownerPassport: string | null;
  ownerPhone: string;
  ownerEmail: string;
  isPubliclyListed: boolean;
  internalNotes: string | null;
};

/**
 * Secretariat-side correction of registration data.
 *
 * The full record is shown on one form rather than split into per-field edits:
 * a correction usually touches several related fields at once (a relocation
 * changes address, city and phone together), and one reason should cover them.
 */
export function AgencyEditForm({ agency }: { agency: AgencyEditValues }) {
  const [state, formAction] = useActionState(updateAgencyDetails, initialState);

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  const err = state.errors;

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="agencyId" value={agency.id} />

      <Alert variant="warning" title="This overrides verified registration data">
        The agency cannot change these fields from its own portal — they were checked
        during the application. Correct them only against a document you have seen. Every
        change is diffed into the audit log with your name and the reason you give below.
      </Alert>

      {state.message && !state.ok && (
        <Alert variant="destructive">{state.message}</Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Company</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Trading name" htmlFor="name" required error={err?.name}>
            <Input id="name" name="name" defaultValue={agency.name} required />
          </Field>
          <Field label="Legal name" htmlFor="legalName" required error={err?.legalName}>
            <Input
              id="legalName"
              name="legalName"
              defaultValue={agency.legalName}
              required
            />
          </Field>
          <Field
            label="Year established"
            htmlFor="yearEstablished"
            error={err?.yearEstablished}
          >
            <Input
              id="yearEstablished"
              name="yearEstablished"
              type="number"
              min={1971}
              max={new Date().getFullYear()}
              defaultValue={agency.yearEstablished ?? ""}
            />
          </Field>
          <Field
            label="Trade licence number"
            htmlFor="tradeLicenseNo"
            error={err?.tradeLicenseNo}
          >
            <Input
              id="tradeLicenseNo"
              name="tradeLicenseNo"
              defaultValue={agency.tradeLicenseNo ?? ""}
            />
          </Field>
          <Field label="TIN" htmlFor="tinNumber" error={err?.tinNumber}>
            <Input id="tinNumber" name="tinNumber" defaultValue={agency.tinNumber ?? ""} />
          </Field>
          <Field
            label="Company registration number"
            htmlFor="companyRegNo"
            error={err?.companyRegNo}
          >
            <Input
              id="companyRegNo"
              name="companyRegNo"
              defaultValue={agency.companyRegNo ?? ""}
            />
          </Field>
          <Field label="BIN" htmlFor="binNumber" error={err?.binNumber}>
            <Input id="binNumber" name="binNumber" defaultValue={agency.binNumber ?? ""} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Office and contact</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Office address"
            htmlFor="officeAddress"
            required
            error={err?.officeAddress}
            className="sm:col-span-2"
          >
            <Textarea
              id="officeAddress"
              name="officeAddress"
              rows={2}
              defaultValue={agency.officeAddress}
              required
            />
          </Field>
          <Field label="City" htmlFor="city" required error={err?.city}>
            <Input id="city" name="city" defaultValue={agency.city} required />
          </Field>
          <Field label="District" htmlFor="district" error={err?.district}>
            <Input id="district" name="district" defaultValue={agency.district ?? ""} />
          </Field>
          <Field label="Postal code" htmlFor="postalCode" error={err?.postalCode}>
            <Input
              id="postalCode"
              name="postalCode"
              defaultValue={agency.postalCode ?? ""}
            />
          </Field>
          <Field label="Office phone" htmlFor="phone" required error={err?.phone}>
            <Input id="phone" name="phone" defaultValue={agency.phone} required />
          </Field>
          <Field label="Office email" htmlFor="email" required error={err?.email}>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={agency.email}
              required
            />
          </Field>
          <Field label="Website" htmlFor="website" error={err?.website}>
            <Input
              id="website"
              name="website"
              placeholder="https://"
              defaultValue={agency.website ?? ""}
            />
          </Field>
          <Field label="Facebook page" htmlFor="facebookUrl" error={err?.facebookUrl}>
            <Input
              id="facebookUrl"
              name="facebookUrl"
              placeholder="https://"
              defaultValue={agency.facebookUrl ?? ""}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Owner</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Owner name" htmlFor="ownerName" required error={err?.ownerName}>
            <Input
              id="ownerName"
              name="ownerName"
              defaultValue={agency.ownerName}
              required
            />
          </Field>
          <Field label="Owner phone" htmlFor="ownerPhone" required error={err?.ownerPhone}>
            <Input
              id="ownerPhone"
              name="ownerPhone"
              defaultValue={agency.ownerPhone}
              required
            />
          </Field>
          <Field
            label="Owner email"
            htmlFor="ownerEmail"
            required
            error={err?.ownerEmail}
            hint="Must match the owner's portal login. Change the login first from Users & roles."
          >
            <Input
              id="ownerEmail"
              name="ownerEmail"
              type="email"
              defaultValue={agency.ownerEmail}
              required
            />
          </Field>
          <Field label="Owner NID" htmlFor="ownerNid" error={err?.ownerNid}>
            <Input id="ownerNid" name="ownerNid" defaultValue={agency.ownerNid ?? ""} />
          </Field>
          <Field label="Owner passport" htmlFor="ownerPassport" error={err?.ownerPassport}>
            <Input
              id="ownerPassport"
              name="ownerPassport"
              defaultValue={agency.ownerPassport ?? ""}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Visibility and notes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="isPubliclyListed"
              defaultChecked={agency.isPubliclyListed}
              className="mt-0.5 size-4 rounded border-input"
            />
            <span>
              <span className="font-medium">List on the public member directory</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Unticking removes the agency from /members and its public profile page. It
                stays verifiable by membership ID on /verify.
              </span>
            </span>
          </label>

          <Field
            label="Internal notes"
            htmlFor="internalNotes"
            hint="Visible to KOBAEC staff only — never shown to the agency."
            error={err?.internalNotes}
          >
            <Textarea
              id="internalNotes"
              name="internalNotes"
              rows={3}
              defaultValue={agency.internalNotes ?? ""}
            />
          </Field>

          <Field
            label="Reason for this correction"
            htmlFor="reason"
            required
            error={err?.reason}
            hint="Recorded permanently in the audit log alongside the changed fields."
          >
            <Textarea
              id="reason"
              name="reason"
              rows={2}
              required
              placeholder="e.g. Trade licence renewed — corrected against the 2026 certificate provided on 12 Aug."
            />
          </Field>

          <SubmitButton pendingLabel="Saving…">Save corrections</SubmitButton>
        </CardContent>
      </Card>
    </form>
  );
}
