import { authenticator } from "otplib";
import { randomBytes, createHash } from "crypto";

authenticator.options = { window: 1, step: 30 };

export function generateTotpSecret(): string {
  return authenticator.generateSecret();
}

export function buildTotpUri(
  secret: string,
  accountEmail: string,
  issuer = process.env.TOTP_ISSUER ?? "KOBAEC",
): string {
  return authenticator.keyuri(accountEmail, issuer, secret);
}

export function verifyTotp(token: string, secret: string): boolean {
  try {
    return authenticator.verify({ token: token.replace(/\s/g, ""), secret });
  } catch {
    return false;
  }
}

/** Ten single-use recovery codes, returned in plaintext once and stored hashed. */
export function generateBackupCodes(count = 10): {
  plain: string[];
  hashed: string[];
} {
  const plain: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = randomBytes(5).toString("hex").toUpperCase();
    plain.push(`${raw.slice(0, 5)}-${raw.slice(5, 10)}`);
  }
  return { plain, hashed: plain.map(hashBackupCode) };
}

export function hashBackupCode(code: string): string {
  return createHash("sha256")
    .update(code.replace(/[\s-]/g, "").toUpperCase())
    .digest("hex");
}

/** Returns the remaining hashes if the code matched, otherwise null. */
export function consumeBackupCode(
  code: string,
  hashedCodes: string[],
): string[] | null {
  const target = hashBackupCode(code);
  const idx = hashedCodes.indexOf(target);
  if (idx === -1) return null;
  return hashedCodes.filter((_, i) => i !== idx);
}
