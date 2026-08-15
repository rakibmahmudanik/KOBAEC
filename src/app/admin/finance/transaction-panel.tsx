"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, TrendingDown, TrendingUp } from "lucide-react";

import { recordTransaction, type FinanceActionState } from "@/actions/finance";
import {
  INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
  CATEGORY_LABELS,
} from "@/lib/finance";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: FinanceActionState = { ok: false };

const METHODS = [
  "Bank transfer",
  "bKash",
  "Nagad",
  "Rocket",
  "Cash",
  "Cheque",
  "Card",
];

/**
 * Records an expense, or income that did not come from a member.
 *
 * Collapsed until needed — the page is mostly for reading the numbers, and an
 * always-open form would push the ledger below the fold.
 */
export function TransactionPanel({ currency }: { currency: string }) {
  const [open, setOpen] = useState<"EXPENSE" | "INCOME" | null>(null);
  const [state, formAction] = useActionState(recordTransaction, initialState);

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) {
      toast.success(state.message);
      setOpen(null);
    } else {
      toast.error(state.message);
    }
  }, [state]);

  if (!open) {
    return (
      <div className="flex flex-wrap justify-end gap-2">
        <Button onClick={() => setOpen("EXPENSE")}>
          <TrendingDown className="size-4" />
          Record an expense
        </Button>
        <Button variant="outline" onClick={() => setOpen("INCOME")}>
          <TrendingUp className="size-4" />
          Record other income
        </Button>
      </div>
    );
  }

  const isExpense = open === "EXPENSE";
  const categories = isExpense ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const err = state.errors ?? {};

  return (
    <Card className="border-brand-200 dark:border-brand-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Plus className="size-4 text-muted-foreground" aria-hidden="true" />
          {isExpense ? "Record an expense" : "Record other income"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {state.message && !state.ok && (
          <Alert variant="destructive" className="mb-4">
            {state.message}
          </Alert>
        )}

        {!isExpense && (
          <Alert variant="warning" className="mb-4">
            Do not enter membership or renewal fees here — those are added
            automatically when their payment is verified. Use this for sponsorship,
            event revenue, donations and similar.
          </Alert>
        )}

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="direction" value={open} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label={`Amount (${currency})`}
              htmlFor="amount"
              required
              error={err.amount}
            >
              <Input
                id="amount"
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                required
              />
            </Field>

            <Field
              label="Date the money moved"
              htmlFor="occurredAt"
              required
              error={err.occurredAt}
            >
              <Input
                id="occurredAt"
                name="occurredAt"
                type="date"
                max={new Date().toISOString().slice(0, 10)}
                defaultValue={new Date().toISOString().slice(0, 10)}
                required
              />
            </Field>

            <Field label="Category" htmlFor="category" required error={err.category}>
              <Select id="category" name="category" required defaultValue="">
                <option value="" disabled>
                  Choose a category…
                </option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label={isExpense ? "Paid to" : "Received from"}
              htmlFor="counterparty"
              error={err.counterparty}
              hint="Supplier, landlord, sponsor or whoever was on the other side."
            >
              <Input id="counterparty" name="counterparty" />
            </Field>

            <Field label="Method" htmlFor="method" error={err.method}>
              <Select id="method" name="method" defaultValue="">
                <option value="">Not specified</option>
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label="Transaction reference"
              htmlFor="transactionRef"
              error={err.transactionRef}
              hint="TrxID, cheque number or bank reference."
            >
              <Input id="transactionRef" name="transactionRef" />
            </Field>
          </div>

          <Field
            label="Description"
            htmlFor="description"
            required
            error={err.description}
            hint="This is the line that appears in the ledger."
          >
            <Input
              id="description"
              name="description"
              required
              placeholder={
                isExpense
                  ? "e.g. Office rent for August 2026"
                  : "e.g. Sponsorship for the September members' meeting"
              }
            />
          </Field>

          <Field
            label="Receipt"
            htmlFor="receipt"
            error={err.receipt}
            hint="PDF or image, up to 10 MB. Strongly recommended for expenses — it is the evidence behind the entry."
          >
            <Input
              id="receipt"
              name="receipt"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
            />
          </Field>

          <Field label="Internal note" htmlFor="note" error={err.note}>
            <Textarea id="note" name="note" rows={2} />
          </Field>

          <div className="flex gap-2">
            <SubmitButton pendingLabel="Recording…">
              {isExpense ? "Record expense" : "Record income"}
            </SubmitButton>
            <Button type="button" variant="ghost" onClick={() => setOpen(null)}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
