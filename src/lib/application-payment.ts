import type { ApplicationPaymentStatus } from "@prisma/client";

/**
 * The rule that admission is paid-for admission.
 *
 * Lives here rather than inline in the approval action so it can be checked
 * directly, and so the server guard and the UI that hides the approve option
 * are answering the same question rather than two hand-written copies of it.
 */
export function canApproveApplication(
  paymentStatus: ApplicationPaymentStatus | string,
): boolean {
  return paymentStatus === "VERIFIED";
}

/** Why approval is blocked, phrased for whoever is looking at the screen. */
export function approvalBlockedReason(
  paymentStatus: ApplicationPaymentStatus | string,
): string | null {
  switch (paymentStatus) {
    case "VERIFIED":
      return null;
    case "NOT_SUBMITTED":
      return "no membership fee payment has been submitted";
    case "REJECTED":
      return "the submitted payment was rejected";
    default:
      return "the submitted payment has not been verified yet";
  }
}
