import { z } from "zod";

/**
 * Shared Zod schemas. Every server action parses its input through one of
 * these before touching the database — client-side validation is a UX
 * nicety, this is the boundary that actually enforces shape.
 */

const bdPhone = z
  .string()
  .trim()
  .regex(
    /^(\+?880|0)1[3-9]\d{8}$/,
    "Enter a valid Bangladeshi mobile number (e.g. 01712345678)",
  );

const optionalUrl = z
  .string()
  .trim()
  .url("Enter a full URL including https://")
  .optional()
  .or(z.literal(""));

// ── Authentication ─────────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
  totp: z.string().trim().optional(),
  backupCode: z.string().trim().optional(),
});

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .regex(/[a-z]/, "Include a lowercase letter")
  .regex(/[A-Z]/, "Include an uppercase letter")
  .regex(/[0-9]/, "Include a number");

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name"),
    email: z.string().trim().toLowerCase().email("Enter a valid email address"),
    phone: bdPhone,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal("on", {
      errorMap: () => ({ message: "You must accept the terms to continue" }),
    }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

/**
 * An untouched HTML form field arrives as "", not as absent.
 *
 * z.coerce then turns that into 0 or an Invalid Date, which fails the field's
 * own constraint — so leaving an *optional* field blank rejected the entire
 * form. Blank has to become undefined before coercion runs, which is what this
 * does. Every optional coerced field goes through it.
 */
export const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

// ── Membership application ─────────────────────────────────────────────────

export const applicationAgencySchema = z.object({
  agencyName: z.string().trim().min(2, "Enter the agency's trading name"),
  legalName: z.string().trim().min(2, "Enter the registered legal name"),
  yearEstablished: z.preprocess(
    blankToUndefined,
    z.coerce
      .number()
      .int()
      .min(1971, "Year looks too early")
      .max(new Date().getFullYear(), "Year cannot be in the future")
      .optional(),
  ),
  tradeLicenseNo: z.string().trim().min(1, "Trade licence number is required"),
  tinNumber: z.string().trim().optional(),
  companyRegNo: z.string().trim().optional(),
  officeAddress: z.string().trim().min(10, "Enter the full office address"),
  city: z.string().trim().min(2, "Enter the city"),
  district: z.string().trim().optional(),
  website: optionalUrl,
  facebookUrl: optionalUrl,
  email: z.string().trim().toLowerCase().email("Enter a valid official email"),
  phone: bdPhone,
});

export const applicationOwnerSchema = z.object({
  ownerName: z.string().trim().min(2, "Enter the owner's full name"),
  ownerNid: z
    .string()
    .trim()
    .regex(/^\d{10}$|^\d{13}$|^\d{17}$/, "NID must be 10, 13 or 17 digits")
    .optional()
    .or(z.literal("")),
  ownerPassport: z.string().trim().optional(),
  ownerPhone: bdPhone,
  ownerEmail: z.string().trim().toLowerCase().email("Enter a valid email address"),
});

/**
 * Membership fee details submitted with the application.
 *
 * The applicant states what they paid and uploads the receipt; nothing is
 * taken on trust. The secretariat checks the stated figure and reference
 * against the receipt image before the application can be approved.
 */
export const applicationPaymentSchema = z.object({
  paymentAmount: z.coerce
    .number({ invalid_type_error: "Enter the amount you paid" })
    .positive("Enter the amount you paid"),
  paymentMethod: z.enum(
    ["BKASH", "NAGAD", "ROCKET", "BANK_TRANSFER", "CASH", "CHEQUE"],
    { errorMap: () => ({ message: "Choose how you paid" }) },
  ),
  paymentTransactionRef: z
    .string()
    .trim()
    .min(4, "Enter the transaction ID or reference from your receipt"),
  paymentDate: z.coerce.date({ invalid_type_error: "Enter the date you paid" }),
});

export const membershipApplicationSchema = applicationAgencySchema
  .merge(applicationOwnerSchema)
  .merge(applicationPaymentSchema)
  .extend({
    requestedType: z
      .enum(["GENERAL", "ASSOCIATE", "FOUNDING", "HONORARY"])
      .default("GENERAL"),
    declaration: z.literal("on", {
      errorMap: () => ({
        message: "You must confirm the declaration before submitting",
      }),
    }),
    rulesAccepted: z.literal("on", {
      errorMap: () => ({
        message:
          "You must accept the KOBAEC Rules and Regulations before submitting",
      }),
    }),
    signatoryName: z
      .string()
      .trim()
      .min(3, "Type the full name of the person signing"),
    signatoryRole: z
      .string()
      .trim()
      .min(2, "State their position, e.g. Proprietor or Managing Director"),
  });

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  BKASH: "bKash",
  NAGAD: "Nagad",
  ROCKET: "Rocket",
  BANK_TRANSFER: "Bank transfer",
  CASH: "Cash",
  CHEQUE: "Cheque",
};

export type MembershipApplicationInput = z.infer<typeof membershipApplicationSchema>;

// ── Verification ───────────────────────────────────────────────────────────

export const verifySchema = z.object({
  membershipId: z
    .string()
    .trim()
    .min(3, "Enter a membership ID")
    .transform((v) => v.toUpperCase()),
});

// ── Policies ───────────────────────────────────────────────────────────────

export const policySchema = z.object({
  title: z.string().trim().min(3, "Enter a policy title"),
  category: z.enum([
    "CODE_OF_CONDUCT",
    "STUDENT_RECRUITMENT",
    "ADVERTISEMENT",
    "FINANCIAL",
    "REFUND",
    "STUDENT_TRANSFER",
    "DOCUMENT_ETHICS",
    "UNIVERSITY_COMMUNICATION",
    "MEMBER_CONDUCT",
    "COMPLAINT",
    "DISCIPLINARY",
    "GENERAL",
  ]),
  summary: z.string().trim().optional(),
  isPublic: z.coerce.boolean().default(false),
});

export const policyVersionSchema = z.object({
  policyId: z.string().min(1),
  version: z.string().trim().min(1, "Enter a version label, e.g. 2.0"),
  content: z.string().trim().min(50, "Policy content is too short to publish"),
  changeSummary: z.string().trim().optional(),
  requiresAcknowledgement: z.coerce.boolean().default(false),
  acknowledgementDeadline: z.preprocess(blankToUndefined, z.coerce.date().optional()),
  effectiveAt: z.preprocess(blankToUndefined, z.coerce.date().optional()),
});

export const policyAcceptanceSchema = z.object({
  policyVersionId: z.string().min(1),
  confirm: z.literal("on", {
    errorMap: () => ({ message: "Tick the box to record your acceptance" }),
  }),
});

// ── Announcements ──────────────────────────────────────────────────────────

export const announcementSchema = z.object({
  title: z.string().trim().min(3, "Enter a title"),
  summary: z.string().trim().optional(),
  content: z.string().trim().min(10, "Enter the notice content"),
  priority: z.enum(["URGENT", "IMPORTANT", "GENERAL", "INFORMATION"]).default("GENERAL"),
  category: z
    .enum([
      "EMBASSY",
      "IMMIGRATION",
      "UNIVERSITY",
      "VISA",
      "ORGANIZATION",
      "MEETING",
      "POLICY",
      "MEMBERSHIP",
    ])
    .default("ORGANIZATION"),
  audienceScope: z
    .enum(["ALL_MEMBERS", "EXECUTIVE_ONLY", "ADMINS_ONLY", "SPECIFIC_AGENCIES"])
    .default("ALL_MEMBERS"),
  isPublic: z.coerce.boolean().default(false),
  isPinned: z.coerce.boolean().default(false),
  publishNow: z.coerce.boolean().default(false),
});

// ── Agency management ──────────────────────────────────────────────────────

export const agencyProfileSchema = z.object({
  name: z.string().trim().min(2),
  officeAddress: z.string().trim().min(10),
  city: z.string().trim().min(2),
  district: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  phone: bdPhone,
  email: z.string().trim().toLowerCase().email(),
  website: optionalUrl,
  facebookUrl: optionalUrl,
  linkedinUrl: optionalUrl,
  publicBio: z.string().trim().max(1000, "Keep the profile under 1000 characters").optional(),
  isPubliclyListed: z.coerce.boolean().default(true),
});

export const staffInviteSchema = z.object({
  name: z.string().trim().min(2, "Enter the staff member's name"),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: bdPhone.optional().or(z.literal("")),
  role: z.enum([
    "MANAGER",
    "CONSULTANT",
    "DOCUMENTATION_OFFICER",
    "ADMISSION_OFFICER",
    "FINANCE_STAFF",
  ]),
  jobTitle: z.string().trim().optional(),
});

export const applicationDecisionSchema = z.object({
  applicationId: z.string().min(1),
  decision: z.enum([
    "UNDER_REVIEW",
    "DOCUMENTS_REQUIRED",
    "INTERVIEW_REQUIRED",
    "EXECUTIVE_REVIEW",
    "APPROVED",
    "REJECTED",
  ]),
  comment: z.string().trim().optional(),
});

export const agencyStatusChangeSchema = z.object({
  agencyId: z.string().min(1),
  status: z.enum(["ACTIVE", "SUSPENDED", "TERMINATED"]),
  reason: z.string().trim().min(10, "Give a reason — it is recorded and shown to the member"),
});

/** Turns a ZodError into the `{ field: [messages] }` shape forms render. */
export function fieldErrors(error: z.ZodError): Record<string, string[]> {
  return error.flatten().fieldErrors as Record<string, string[]>;
}
