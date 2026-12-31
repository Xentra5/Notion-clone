/**
 * lib/email.ts
 *
 * Lightweight Nodemailer wrapper for transactional emails.
 * In development (NODE_ENV !== "production") the email is NOT sent —
 * instead the invite URL is printed to the server console so you can
 * test the full invite flow without real SMTP credentials.
 *
 * Required environment variables (production):
 *   EMAIL_FROM   — display address, e.g. "Notion Clone <no-reply@yourapp.com>"
 *   EMAIL_HOST   — SMTP host, e.g. "smtp.gmail.com"
 *   EMAIL_PORT   — SMTP port, e.g. "587"
 *   EMAIL_USER   — SMTP username / Gmail address
 *   EMAIL_PASS   — SMTP password / Gmail App Password
 *
 * Gmail quick-start:
 *   1. Enable 2FA on your Google account
 *   2. Go to myaccount.google.com → Security → App Passwords
 *   3. Create an app password for "Mail"
 *   4. Use that 16-char password as EMAIL_PASS
 */

import nodemailer from "nodemailer";
import { escapeHtml, sanitizeSafeUrl } from "@/lib/url-safety";

function stripHeaderNewlines(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

interface InviteEmailParams {
  /** Invitee's email address */
  to: string;
  /** Display name of the person who sent the invite */
  inviterName: string;
  /** Title of the page being shared */
  pageTitle: string;
  /** Full accept URL including token query param */
  inviteUrl: string;
  /** Role granted to the invitee */
  role: "full" | "edit" | "comment" | "view";
}

const ROLE_LABELS: Record<string, string> = {
  full: "full access",
  edit: "edit access",
  comment: "comment access",
  view: "view access",
};

/**
 * Build an HTML email body for the invite.
 * Kept inline to avoid extra file dependencies.
 */
function buildInviteHtml(params: InviteEmailParams): string {
  const { inviterName, pageTitle, inviteUrl, role } = params;
  const roleLabel = escapeHtml(ROLE_LABELS[role] ?? role);
  const safeInviteUrl = escapeHtml(sanitizeSafeUrl(inviteUrl) || "#");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>You've been invited to collaborate</title>
  <style>
    body { margin: 0; padding: 0; background: #0f0f0f; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .wrapper { max-width: 520px; margin: 40px auto; background: #1a1a1a; border-radius: 16px; border: 1px solid #2a2a2a; overflow: hidden; }
    .header { padding: 28px 32px 20px; border-bottom: 1px solid #2a2a2a; }
    .logo { font-size: 18px; font-weight: 700; color: #ffffff; letter-spacing: -0.5px; }
    .body { padding: 28px 32px; }
    .headline { font-size: 20px; font-weight: 600; color: #ffffff; margin: 0 0 8px; line-height: 1.3; }
    .sub { font-size: 14px; color: #a1a1aa; line-height: 1.6; margin: 0 0 24px; }
    .page-card { background: #252525; border: 1px solid #333; border-radius: 10px; padding: 14px 16px; display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }
    .page-icon { font-size: 22px; }
    .page-info { flex: 1; }
    .page-title { font-size: 14px; font-weight: 600; color: #ffffff; }
    .page-role { font-size: 12px; color: #71717a; margin-top: 2px; }
    .cta { display: inline-block; background: #2563eb; color: #ffffff; font-size: 14px; font-weight: 600; text-decoration: none; padding: 12px 28px; border-radius: 8px; }
    .footer { padding: 20px 32px; border-top: 1px solid #2a2a2a; }
    .footer-text { font-size: 12px; color: #52525b; line-height: 1.5; }
    .footer-url { color: #3f3f46; word-break: break-all; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <div class="logo">✦ Notion Clone</div>
    </div>
    <div class="body">
      <p class="headline">${escapeHtml(inviterName)} invited you to collaborate</p>
      <p class="sub">You've been granted <strong style="color:#ffffff">${roleLabel}</strong> to the following workspace page.</p>
      <div class="page-card">
        <div class="page-icon">📄</div>
        <div class="page-info">
          <div class="page-title">${escapeHtml(pageTitle)}</div>
          <div class="page-role">You can ${roleLabel}</div>
        </div>
      </div>
      <a href="${safeInviteUrl}" class="cta">Accept invitation</a>
    </div>
    <div class="footer">
      <p class="footer-text">
        If the button above doesn't work, paste this URL into your browser:<br/>
        <span class="footer-url">${safeInviteUrl}</span>
      </p>
      <p class="footer-text" style="margin-top:12px">
        If you weren't expecting this invitation you can safely ignore this email.
      </p>
    </div>
  </div>
</body>
</html>`;
}

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
}

/**
 * Resolve SMTP settings from `MAIL_SERVER` URL (e.g. `smtp://user:pass@host:587`)
 * or fallback `EMAIL_HOST` / `EMAIL_PORT` / `EMAIL_USER` / `EMAIL_PASS` env vars.
 */
export function resolveSmtpConfig(env: NodeJS.ProcessEnv = process.env): SmtpConfig | null {
  if (env.MAIL_SERVER) {
    try {
      const parsed = new URL(env.MAIL_SERVER);
      const isSmtps = parsed.protocol === "smtps:";
      const port = parsed.port ? parseInt(parsed.port, 10) : isSmtps ? 465 : 587;
      if (parsed.hostname && Number.isFinite(port)) {
        return {
          host: parsed.hostname,
          port,
          secure: isSmtps || port === 465,
          user: decodeURIComponent(parsed.username),
          pass: decodeURIComponent(parsed.password),
        };
      }
    } catch {
      // Fall back to discrete EMAIL_* env vars below if MAIL_SERVER is malformed.
    }
  }

  if (env.EMAIL_HOST && env.EMAIL_USER && env.EMAIL_PASS) {
    const port = parseInt(env.EMAIL_PORT ?? "587", 10);
    return {
      host: env.EMAIL_HOST,
      port: Number.isFinite(port) ? port : 587,
      secure: port === 465,
      user: env.EMAIL_USER,
      pass: env.EMAIL_PASS,
    };
  }

  return null;
}

let cachedTransporter: nodemailer.Transporter | null = null;
let cachedTransporterKey = "";

function getPooledTransporter(smtp: SmtpConfig): nodemailer.Transporter {
  const key = `${smtp.host}:${smtp.port}:${smtp.secure}:${smtp.user}`;
  if (!cachedTransporter || cachedTransporterKey !== key) {
    cachedTransporter = nodemailer.createTransport({
      pool: true,
      maxConnections: 5,
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: smtp.user || smtp.pass ? { user: smtp.user, pass: smtp.pass } : undefined,
    });
    cachedTransporterKey = key;
  }
  return cachedTransporter;
}

export async function sendInviteEmail(params: InviteEmailParams): Promise<void> {
  const to = stripHeaderNewlines(params.to);
  const inviterName = stripHeaderNewlines(params.inviterName);
  const pageTitle = stripHeaderNewlines(params.pageTitle);
  const inviteUrl = sanitizeSafeUrl(params.inviteUrl);
  if (!inviteUrl) {
    throw new Error("Invalid invite URL");
  }

  // ── Dev / test shortcut ────────────────────────────────────────────────────
  const isDev = process.env.NODE_ENV !== "production";
  const smtp = resolveSmtpConfig();

  if (isDev && !smtp) {
    console.log("\n📧 [DEV] Invite email would have been sent:");
    console.log(`   To:       ${to}`);
    console.log(`   From:     ${inviterName}`);
    console.log(`   Page:     ${pageTitle}`);
    console.log(`   Role:     ${params.role}`);
    console.log(`   ✅ Accept: ${inviteUrl}\n`);
    return;
  }

  if (!smtp) {
    throw new Error("SMTP configuration is missing (set MAIL_SERVER or EMAIL_HOST/EMAIL_USER/EMAIL_PASS)");
  }

  // ── Production SMTP ────────────────────────────────────────────────────────
  const transport = getPooledTransporter(smtp);

  await transport.sendMail({
    from: process.env.EMAIL_FROM ?? `"Notion Clone" <${smtp.user || "no-reply@example.com"}>`,
    to,
    subject: `${inviterName} invited you to "${pageTitle}"`,
    html: buildInviteHtml({ ...params, to, inviterName, pageTitle, inviteUrl }),
    text: `${inviterName} invited you to collaborate on "${pageTitle}".\n\nAccept the invitation: ${inviteUrl}`,
  });
}

export async function sendVerificationCode(email: string, code: string) {
  const smtp = resolveSmtpConfig();
  if (!smtp) {
    if (process.env.NODE_ENV === "development") {
      console.info("[DEV] Verification code", code);
      return;
    }
    throw new Error("SMTP unavailable");
  }
  await getPooledTransporter(smtp).sendMail({
    from: process.env.EMAIL_FROM ?? smtp.user,
    to: { name: "", address: email },
    subject: "Verify your workspace email",
    text: "Your verification code is " + code + ". It expires in 10 minutes. Never share this code.",
  });
}
