"use client";

import { useActionState } from "react";
import { Building2 } from "lucide-react";

import { updateAgencyProfile, type AgencyActionState } from "@/actions/agency";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox, Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: AgencyActionState = { ok: false };

export function AgencyProfileForm({
  agency,
}: {
  agency: {
    name: string;
    officeAddress: string;
    city: string;
    district: string | null;
    postalCode: string | null;
    phone: string;
    email: string;
    website: string | null;
    facebookUrl: string | null;
    linkedinUrl: string | null;
    publicBio: string | null;
    isPubliclyListed: boolean;
  };
}) {
  const [state, formAction] = useActionState(updateAgencyProfile, initialState);
  const err = state.errors ?? {};

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="size-4 text-muted-foreground" aria-hidden="true" />
          Editable details
        </CardTitle>
      </CardHeader>

      <CardContent>
        {state.message && (
          <Alert variant={state.ok ? "success" : "destructive"} className="mb-5">
            {state.message}
          </Alert>
        )}

        <form action={formAction} className="space-y-4" noValidate>
          <Field label="Trading name" htmlFor="name" required error={err.name}>
            <Input id="name" name="name" defaultValue={agency.name} required />
          </Field>

          <Field
            label="Office address"
            htmlFor="officeAddress"
            required
            error={err.officeAddress}
            hint="Shown publicly. Must be an address a student could visit."
          >
            <Textarea
              id="officeAddress"
              name="officeAddress"
              defaultValue={agency.officeAddress}
              rows={2}
              required
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="City" htmlFor="city" required error={err.city}>
              <Input id="city" name="city" defaultValue={agency.city} required />
            </Field>
            <Field label="District" htmlFor="district" error={err.district}>
              <Input id="district" name="district" defaultValue={agency.district ?? ""} />
            </Field>
            <Field label="Postal code" htmlFor="postalCode" error={err.postalCode}>
              <Input
                id="postalCode"
                name="postalCode"
                defaultValue={agency.postalCode ?? ""}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone" htmlFor="phone" required error={err.phone}>
              <Input id="phone" name="phone" type="tel" defaultValue={agency.phone} required />
            </Field>
            <Field label="Email" htmlFor="email" required error={err.email}>
              <Input
                id="email"
                name="email"
                type="email"
                defaultValue={agency.email}
                required
              />
            </Field>
            <Field label="Website" htmlFor="website" error={err.website}>
              <Input
                id="website"
                name="website"
                type="url"
                defaultValue={agency.website ?? ""}
                placeholder="https://"
              />
            </Field>
            <Field label="Facebook page" htmlFor="facebookUrl" error={err.facebookUrl}>
              <Input
                id="facebookUrl"
                name="facebookUrl"
                type="url"
                defaultValue={agency.facebookUrl ?? ""}
                placeholder="https://"
              />
            </Field>
          </div>

          <Field
            label="Public profile description"
            htmlFor="publicBio"
            error={err.publicBio}
            hint="Up to 1000 characters. Appears on your public directory page. Claims made here are subject to the Advertisement Policy."
          >
            <Textarea
              id="publicBio"
              name="publicBio"
              defaultValue={agency.publicBio ?? ""}
              rows={4}
              maxLength={1000}
            />
          </Field>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4">
            <Checkbox
              id="isPubliclyListed"
              name="isPubliclyListed"
              defaultChecked={agency.isPubliclyListed}
              className="mt-0.5"
            />
            <span className="text-sm">
              <span className="font-medium">List this agency in the public directory</span>
              <span className="mt-0.5 block text-muted-foreground">
                When off, your agency is hidden from the directory. Verification by
                membership ID still works — membership status is never concealed.
              </span>
            </span>
          </label>

          <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
