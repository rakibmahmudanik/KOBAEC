"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Receipt, Check, X, Download } from "lucide-react";

import { verifyApplicationPayment, type MemberActionState } from "@/actions/members";
import { PAYMENT_METHOD_LABELS } from "@/lib/validations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";
import { formatDate } from "@/lib/utils";

const initialState: MemberActionState = { ok: false };

export type PaymentDetails = {
  applicationId: string;
  status: string;
  amount: string | null;
  currency: string;
  method: string | null;
  transactionRef: string | null;
  paidOn: Date | null;
  note: string | null;
  verifiedBy: string | null;
  verifiedAt: Date | null;
  expectedFee: number;
  receipt: { fileKey: string; fileName: string } | null;
};

/**
 * Fee verification, kept separate from the approve/reject decision.
 *
 * The officer is checking one thing here — did this money actually arrive —
 * and the application decision stays blocked until they answer it. Mixing the
 * two into one button would let a reviewer approve past an unchecked receipt.
 */
export function PaymentPanel({
  payment,
  canReview,
}: {
  payment: PaymentDetails;
  canReview: boolean;
}) {
  const [state, formAction] = useActionState(verifyApplicationPayment, initialState);
  const [rejecting, setRejecting] = useState(false);

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) {
      toast.success(state.message);
      setRejecting(false);
    } else {
      toast.error(state.message);
    }
  }, [state]);

  const amountPaid = payment.amount ? Number(payment.amount) : null;
  const shortfall = amountPaid !== null && amountPaid < payment.expectedFee;
  const overpaid = amountPaid !== null && amountPaid > payment.expectedFee;

  const money = (value: number) =>
    new Intl.NumberFormat("en-BD", {
      style: "currency",
      currency: payment.currency,
      maximumFractionDigits: 0,
    }).format(value);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          <Receipt className="size-4 text-muted-foreground" aria-hidden="true" />
          Membership fee
          <StatusChip status={payment.status} />
        </CardTitle>
      </CardHeader>

      <CardContent>
        {payment.status === "NOT_SUBMITTED" ? (
          <Alert variant="warning">
            No payment was recorded with this application. It predates the payment
            requirement, or was entered by hand. The application cannot be approved until
            a payment is recorded and verified.
          </Alert>
        ) : (
          <>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Detail
                label="Amount paid"
                value={amountPaid !== null ? money(amountPaid) : "—"}
              />
              <Detail label="Fee due" value={money(payment.expectedFee)} />
              <Detail
                label="Method"
                value={
                  payment.method
                    ? (PAYMENT_METHOD_LABELS[payment.method] ?? payment.method)
                    : "—"
                }
              />
              <Detail label="Transaction reference" value={payment.transactionRef} mono />
              <Detail
                label="Date paid"
                value={payment.paidOn ? formatDate(payment.paidOn) : "—"}
              />
              {payment.verifiedBy && (
                <Detail
                  label={payment.status === "VERIFIED" ? "Verified by" : "Reviewed by"}
                  value={`${payment.verifiedBy}${payment.verifiedAt ? ` · ${formatDate(payment.verifiedAt)}` : ""}`}
                />
              )}
            </dl>

            {(shortfall || overpaid) && (
              <Alert variant={shortfall ? "destructive" : "warning"} className="mt-4">
                {shortfall
                  ? `Short by ${money(payment.expectedFee - amountPaid!)}. Do not verify unless the balance has been settled separately.`
                  : `Paid ${money(amountPaid! - payment.expectedFee)} over the fee. Confirm whether a refund or credit is owed.`}
              </Alert>
            )}

            {payment.note && (
              <div className="mt-4 rounded-lg border border-border bg-muted/40 p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Review note
                </p>
                <p className="mt-1 text-sm">{payment.note}</p>
              </div>
            )}

            <div className="mt-4">
              {payment.receipt ? (
                <Button asChild variant="outline" size="sm">
                  <a
                    href={`/api/files/${payment.receipt.fileKey}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Download className="size-3.5" />
                    View receipt ({payment.receipt.fileName})
                  </a>
                </Button>
              ) : (
                <Alert variant="warning">
                  No receipt file was uploaded. Check the transaction reference against
                  the bank or mobile-money statement before verifying.
                </Alert>
              )}
            </div>

            {canReview && payment.status !== "VERIFIED" && (
              <div className="mt-5 border-t border-border pt-4">
                {rejecting ? (
                  <form action={formAction} className="space-y-3">
                    <input type="hidden" name="applicationId" value={payment.applicationId} />
                    <input type="hidden" name="outcome" value="REJECTED" />
                    <Field
                      label="What is wrong with the payment"
                      htmlFor="note"
                      required
                      error={state.errors?.note}
                      hint="Emailed to the applicant so they can correct it."
                    >
                      <Textarea
                        id="note"
                        name="note"
                        rows={2}
                        required
                        placeholder="e.g. The transaction ID on the receipt does not appear in our bank statement for that date."
                      />
                    </Field>
                    <div className="flex gap-2">
                      <SubmitButton variant="destructive" size="sm" pendingLabel="Rejecting…">
                        Reject payment
                      </SubmitButton>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setRejecting(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <form action={formAction}>
                      <input
                        type="hidden"
                        name="applicationId"
                        value={payment.applicationId}
                      />
                      <input type="hidden" name="outcome" value="VERIFIED" />
                      <SubmitButton size="sm" pendingLabel="Verifying…">
                        <Check className="size-3.5" />
                        Confirm payment received
                      </SubmitButton>
                    </form>
                    <Button variant="outline" size="sm" onClick={() => setRejecting(true)}>
                      <X className="size-3.5" />
                      Reject payment
                    </Button>
                  </div>
                )}

                <p className="mt-3 text-xs text-muted-foreground">
                  Check the receipt against the bank or mobile-money record before
                  confirming. The application cannot be approved until you do.
                </p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function StatusChip({ status }: { status: string }) {
  const map: Record<string, { variant: "success" | "warning" | "danger" | "neutral"; label: string }> = {
    VERIFIED: { variant: "success", label: "Verified" },
    SUBMITTED: { variant: "warning", label: "Awaiting verification" },
    REJECTED: { variant: "danger", label: "Rejected" },
    NOT_SUBMITTED: { variant: "neutral", label: "Not submitted" },
  };
  const chip = map[status] ?? map.NOT_SUBMITTED;
  return <Badge variant={chip.variant}>{chip.label}</Badge>;
}

function Detail({
  label,
  value,
  mono,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={`mt-0.5 text-sm ${mono ? "font-mono" : ""}`}>
        {value || <span className="text-muted-foreground">—</span>}
      </dd>
    </div>
  );
}
