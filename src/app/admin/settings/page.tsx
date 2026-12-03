import type { Metadata } from "next";
import { Settings as SettingsIcon, Building2, CreditCard, ShieldCheck, Mail } from "lucide-react";

import { requirePermission } from "@/lib/session";
import { getSettings, SETTING_DEFAULTS } from "@/lib/settings";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Alert } from "@/components/ui/misc";
import { SettingsForm } from "@/app/admin/settings/settings-form";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

const GROUPS = [
  {
    id: "organization",
    label: "Organisation",
    icon: Building2,
    description:
      "Identity used across the public website, emails and membership certificates.",
    fields: [
      { key: "org.name", label: "Short name", type: "text" as const },
      { key: "org.fullName", label: "Full legal name", type: "text" as const },
      { key: "org.tagline", label: "Tagline", type: "textarea" as const },
      { key: "org.address", label: "Secretariat address", type: "textarea" as const },
      { key: "org.email", label: "Contact email", type: "text" as const },
      { key: "org.phone", label: "Contact phone", type: "text" as const },
      { key: "org.facebook", label: "Facebook page", type: "text" as const },
      { key: "org.linkedin", label: "LinkedIn page", type: "text" as const },
    ],
  },
  {
    id: "membership",
    label: "Membership",
    icon: CreditCard,
    description:
      "Membership ID format, term length and fee. Changing the prefix affects only IDs issued from now on.",
    fields: [
      { key: "membership.prefix", label: "Membership ID prefix", type: "text" as const },
      { key: "membership.durationMonths", label: "Term length (months)", type: "number" as const },
      { key: "membership.feeAmount", label: "Annual fee", type: "number" as const },
      { key: "membership.currency", label: "Currency", type: "text" as const },
      { key: "membership.gracePeriodDays", label: "Grace period after expiry (days)", type: "number" as const },
      { key: "membership.paymentInstructions", label: "Membership fee payment instructions", type: "textarea" as const },
    ],
  },
  {
    id: "policy",
    label: "Good standing",
    icon: ShieldCheck,
    description:
      "Which conditions the good-standing engine enforces. Switching a check off removes it from every agency's evaluation immediately.",
    fields: [
      { key: "standing.requireFeePaid", label: "Require membership fee paid", type: "boolean" as const },
      { key: "standing.requireDocumentsValid", label: "Require valid documents", type: "boolean" as const },
      { key: "standing.requirePoliciesAccepted", label: "Require policies accepted", type: "boolean" as const },
      { key: "standing.requireNoCriticalDiscipline", label: "Require no active critical disciplinary action", type: "boolean" as const },
    ],
  },
  {
    id: "email",
    label: "Notifications",
    icon: Mail,
    description: "Channels used for member notifications.",
    fields: [
      { key: "notifications.emailEnabled", label: "Send email notifications", type: "boolean" as const },
      { key: "notifications.smsEnabled", label: "Send SMS notifications", type: "boolean" as const },
      { key: "features.publicDirectory", label: "Public member directory enabled", type: "boolean" as const },
      { key: "features.publicNews", label: "Public news page enabled", type: "boolean" as const },
      { key: "features.minPublicMemberCounter", label: "Minimum active members before showing public counters", type: "number" as const },
      { key: "features.studentRegistration", label: "Student registration module (phase 4)", type: "boolean" as const },
    ],
  },
];

export default async function SettingsPage() {
  const user = await requirePermission("settings.view");
  const canEdit = user.permissions.has("settings.manage");

  const values = await getSettings(Object.keys(SETTING_DEFAULTS));

  return (
    <>
      <PageHeader
        title="System settings"
        description="Organisation identity, membership rules, good-standing conditions and notification channels."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Settings" }]}
      />

      {!canEdit && (
        <Alert variant="info" className="mb-6">
          You have read access to settings. Changing them requires the
          &ldquo;settings.manage&rdquo; permission.
        </Alert>
      )}

      <Tabs defaultValue="organization">
        <TabsList>
          {GROUPS.map((group) => (
            <TabsTrigger key={group.id} value={group.id}>
              <group.icon className="size-3.5" aria-hidden="true" />
              {group.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {GROUPS.map((group) => (
          <TabsContent key={group.id} value={group.id}>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <SettingsIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                  {group.label}
                </CardTitle>
                <p className="text-sm text-muted-foreground">{group.description}</p>
              </CardHeader>
              <CardContent>
                <SettingsForm
                  fields={group.fields.map((field) => ({
                    ...field,
                    value: values[field.key],
                  }))}
                  disabled={!canEdit}
                />
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}
