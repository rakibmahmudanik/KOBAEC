/**
 * Resolves a policy version's attached PDF to a URL.
 *
 * Most attachments are private storage objects served through the authorising
 * `/api/files` route. The rules and regulations are different: an applicant has
 * to read them before they can sign, and at that point they have no account, so
 * an authorising route would lock them out of the document they are agreeing
 * to. That one is a public asset, and a key already beginning with "/" is taken
 * as a path to serve directly.
 */
export function policyPdfUrl(key: string): string {
  return key.startsWith("/") ? key : `/api/files/${key}`;
}
