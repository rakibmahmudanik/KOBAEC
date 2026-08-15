/**
 * Visa knowledge categories.
 *
 * Kept out of `actions/visa.ts` because a "use server" module may only export
 * async functions — a constant array there fails the build at page-data
 * collection rather than at typecheck, which is a slow way to find out.
 */
export const VISA_CATEGORIES = [
  { value: "D4_VISA", label: "D-4 visa", blurb: "Language training and preparatory study" },
  { value: "D2_VISA", label: "D-2 visa", blurb: "Degree study at a Korean university" },
  {
    value: "VISA_ISSUANCE_NUMBER",
    label: "Visa issuance number",
    blurb: "The certificate the institution obtains before application",
  },
  { value: "E_VISA", label: "e-Visa", blurb: "Online application route" },
  {
    value: "EMBASSY_PROCEDURES",
    label: "Embassy procedures",
    blurb: "Appointments, submission and collection",
  },
  {
    value: "IMMIGRATION",
    label: "Immigration",
    blurb: "Arrival, alien registration and reporting",
  },
  { value: "PART_TIME_WORK", label: "Part-time work", blurb: "Permission, limits and conditions" },
  { value: "VISA_EXTENSION", label: "Visa extension", blurb: "Renewing an existing status" },
  {
    value: "CHANGE_OF_STATUS",
    label: "Change of status",
    blurb: "Moving between visa categories in Korea",
  },
  {
    value: "REQUIRED_DOCUMENTS",
    label: "Required documents",
    blurb: "Checklists by visa type",
  },
] as const;

/**
 * Categories where members learning about a change late costs a student an
 * embassy appointment. Publishing in one of these notifies the membership.
 */
export const URGENT_VISA_CATEGORIES: string[] = [
  "EMBASSY_PROCEDURES",
  "IMMIGRATION",
  "VISA_ISSUANCE_NUMBER",
];
