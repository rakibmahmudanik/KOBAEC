import { APP_URL } from "@/lib/env";

/**
 * Transactional email.
 *
 * Driver "console" prints to the terminal so development never needs an API
 * key or risks sending real mail to members. Driver "resend" sends for real.
 * Sends never throw — a failed notification email must not roll back the
 * business action that triggered it.
 */

type SendArgs = {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
};

export async function sendEmail(args: SendArgs): Promise<{ ok: boolean; error?: string }> {
  const driver = process.env.EMAIL_DRIVER ?? "console";
  const from = process.env.EMAIL_FROM ?? "KOBAEC <noreply@kobaec.org>";

  if (driver === "console") {
    console.info(
      [
        "",
        "──────────── EMAIL (console driver) ────────────",
        `To:      ${Array.isArray(args.to) ? args.to.join(", ") : args.to}`,
        `Subject: ${args.subject}`,
        "────────────────────────────────────────────────",
        args.text ?? stripHtml(args.html),
        "────────────────────────────────────────────────",
        "",
      ].join("\n"),
    );
    return { ok: true };
  }

  try {
    const { Resend } = await import("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from,
      to: args.to,
      subject: args.subject,
      html: args.html,
      text: args.text ?? stripHtml(args.html),
    });
    if (error) {
      console.error("[email] resend error", error);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (error) {
    console.error("[email] send failed", error);
    return { ok: false, error: String(error) };
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ── Templates ─────────────────────────────────────────────────────────────

function layout(title: string, body: string, cta?: { label: string; url: string }) {
  return `
<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f4f5f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
      <tr><td align="center">
        <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
          <tr><td style="background:#0f2942;padding:20px 28px;">
            <span style="color:#ffffff;font-size:18px;font-weight:700;letter-spacing:0.5px;">KOBAEC</span>
            <div style="color:#94a3b8;font-size:11px;margin-top:2px;">Korea–Bangladesh Association of Education Consultancies</div>
          </td></tr>
          <tr><td style="padding:28px;">
            <h1 style="margin:0 0 16px;font-size:18px;color:#0f172a;">${title}</h1>
            <div style="font-size:14px;line-height:1.6;color:#334155;">${body}</div>
            ${
              cta
                ? `<div style="margin-top:24px;"><a href="${cta.url}" style="display:inline-block;background:#0f2942;color:#ffffff;text-decoration:none;padding:11px 20px;border-radius:8px;font-size:14px;font-weight:600;">${cta.label}</a></div>`
                : ""
            }
          </td></tr>
          <tr><td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e5e7eb;font-size:11px;color:#64748b;">
            This is an automated message from the KOBAEC member platform. Please do not reply.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

export const emailTemplates = {
  verifyEmail: (name: string, token: string) => ({
    subject: "Verify your KOBAEC account email",
    html: layout(
      `Welcome, ${name}`,
      `<p>Confirm this email address to activate your KOBAEC account. The link expires in 24 hours.</p>`,
      { label: "Verify email address", url: `${APP_URL}/verify-email?token=${token}` },
    ),
  }),

  passwordReset: (name: string, token: string) => ({
    subject: "Reset your KOBAEC password",
    html: layout(
      "Password reset requested",
      `<p>Hello ${name},</p><p>Use the button below to choose a new password. The link expires in 1 hour. If you did not request this, no action is needed.</p>`,
      { label: "Reset password", url: `${APP_URL}/reset-password?token=${token}` },
    ),
  }),

  applicationSubmitted: (agencyName: string, reference: string) => ({
    subject: `KOBAEC membership application received — ${reference}`,
    html: layout(
      "Application received",
      `<p>We have received the membership application for <strong>${agencyName}</strong>.</p>
       <p>Your reference number is <strong>${reference}</strong>. Keep it for correspondence. The review team will contact you if additional documents are required.</p>`,
      { label: "Track application", url: `${APP_URL}/apply/status` },
    ),
  }),

  applicationApproved: (agencyName: string, membershipId: string) => ({
    subject: "Your KOBAEC membership has been approved",
    html: layout(
      "Membership approved",
      `<p>Congratulations — <strong>${agencyName}</strong> is now a member of KOBAEC.</p>
       <p>Your membership ID is <strong>${membershipId}</strong>. Sign in to accept the required policies, download your certificate and access the member portal.</p>`,
      { label: "Open member portal", url: `${APP_URL}/portal` },
    ),
  }),

  applicationRejected: (agencyName: string, reason: string) => ({
    subject: "Update on your KOBAEC membership application",
    html: layout(
      "Application decision",
      `<p>After review, the application for <strong>${agencyName}</strong> has not been approved at this time.</p>
       <p><strong>Reason:</strong> ${reason}</p>
       <p>You may address the points above and reapply, or contact the secretariat for clarification.</p>`,
    ),
  }),

  documentsRequired: (agencyName: string, note: string) => ({
    subject: "Additional documents required — KOBAEC application",
    html: layout(
      "Documents required",
      `<p>The review team needs further documentation for <strong>${agencyName}</strong>.</p>
       <p><strong>Requested:</strong> ${note}</p>`,
      { label: "Upload documents", url: `${APP_URL}/apply/status` },
    ),
  }),

  policyPublished: (policyTitle: string, version: string, url: string) => ({
    subject: `Action required: ${policyTitle} ${version} published`,
    html: layout(
      "New policy version published",
      `<p>A new version of the <strong>${policyTitle}</strong> (${version}) has been published. Please review and acknowledge it.</p>`,
      { label: "Review and acknowledge", url },
    ),
  }),

  announcementPublished: (title: string, summary: string, url: string) => ({
    subject: `KOBAEC notice: ${title}`,
    html: layout(title, `<p>${summary}</p>`, { label: "Read the full notice", url }),
  }),

  renewalReminder: (agencyName: string, daysLeft: number, expiryDate: string) => ({
    subject: `KOBAEC membership expires in ${daysLeft} days`,
    html: layout(
      "Membership renewal due",
      `<p>The KOBAEC membership for <strong>${agencyName}</strong> expires on <strong>${expiryDate}</strong> — ${daysLeft} days from now.</p>
       <p>Renew before the expiry date to avoid interruption to portal access and directory listing.</p>`,
      { label: "Renew membership", url: `${APP_URL}/portal/membership` },
    ),
  }),

  warningIssued: (agencyName: string, actionType: string, reference: string) => ({
    subject: `KOBAEC disciplinary notice — ${reference}`,
    html: layout(
      "Disciplinary notice issued",
      `<p>A <strong>${actionType.replace(/_/g, " ").toLowerCase()}</strong> has been issued to <strong>${agencyName}</strong> (reference ${reference}).</p>
       <p>Full details, the related policy and the appeal deadline are available in the member portal.</p>`,
      { label: "View notice", url: `${APP_URL}/portal/compliance` },
    ),
  }),
};
