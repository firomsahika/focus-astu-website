import nodemailer, { type Transporter } from "nodemailer";
import {
  DEFAULT_PARTNERSHIP_CONFIG,
  FREQUENCY_META,
  formatEtb,
  type ContributionFrequencyValue,
} from "@/lib/partnership";

type SendEmailParams = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export type EmailSendResult = {
  ok: boolean;
  providerId?: string;
  error?: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function getAppBaseUrl(): string {
  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}

export function getRequestBaseUrl(request?: Request): string {
  if (request) {
    const forwardedHost = request.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      ?.trim();
    const host =
      forwardedHost || request.headers.get("host")?.split(",")[0]?.trim();

    if (host && !host.startsWith("0.0.0.0")) {
      const forwardedProto = request.headers
        .get("x-forwarded-proto")
        ?.split(",")[0]
        ?.trim();
      const isLocal =
        host.startsWith("localhost") || host.startsWith("127.0.0.1");
      const proto = forwardedProto || (isLocal ? "http" : "https");
      return `${proto}://${host}`;
    }

    try {
      const origin = new URL(request.url).origin;
      if (origin && origin !== "null" && !origin.includes("0.0.0.0")) {
        return origin.replace(/\/+$/, "");
      }
    } catch {
      // Fall through to environment-based URL resolution.
    }
  }

  return getAppBaseUrl();
}

function extractEmailAddress(headerValue: string): string {
  const match = headerValue.match(/<([^>]+)>/);
  return (match ? match[1] : headerValue).trim().toLowerCase();
}

function getEmailDomain(address: string): string {
  const email = extractEmailAddress(address);
  const atIndex = email.lastIndexOf("@");
  return atIndex >= 0 ? email.slice(atIndex + 1) : "";
}

function resolveSmtpFrom(host: string, user: string): string {
  if (process.env.SMTP_FROM) {
    return process.env.SMTP_FROM;
  }

  const candidateEmailFrom = process.env.EMAIL_FROM;
  if (
    candidateEmailFrom &&
    !candidateEmailFrom.includes("resend.dev") &&
    (!host.toLowerCase().includes("gmail.com") ||
      getEmailDomain(candidateEmailFrom) === getEmailDomain(user))
  ) {
    return candidateEmailFrom;
  }

  return `FOCUS ASTU Partnership <${user}>`;
}

async function sendViaSmtp({
  to,
  subject,
  html,
  text,
}: SendEmailParams): Promise<EmailSendResult> {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    console.warn("SMTP email is not configured. Email skipped:", {
      to,
      subject,
    });
    return {
      ok: false,
      error: "SMTP email is not configured (set SMTP_USER and SMTP_PASS).",
    };
  }

  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  // Prefer 587/STARTTLS by default — more reliable than 465 on some hosts/networks.
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === "true"
    : port === 465;
  const from = resolveSmtpFrom(host, user);
  const replyTo = process.env.SMTP_REPLY_TO || extractEmailAddress(from);

  const transporter = getSmtpTransporter({ host, port, secure, user, pass });

  try {
    const info = await transporter.sendMail({
      from,
      replyTo,
      to,
      subject,
      html,
      text,
    });

    return {
      ok: true,
      providerId: info.messageId,
    };
  } catch (error) {
    clearSmtpTransporter();
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Failed to send via SMTP.",
    };
  }
}

type SmtpConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
};

const globalForSmtp = globalThis as typeof globalThis & {
  __focusSmtpPool?: {
    key: string;
    transporter: Transporter;
  };
};

function getSmtpTransporter(config: SmtpConfig): Transporter {
  const key = `${config.host}:${config.port}:${config.secure}:${config.user}`;
  const cached = globalForSmtp.__focusSmtpPool;
  if (cached && cached.key === key) {
    return cached.transporter;
  }

  if (cached) {
    cached.transporter.close();
  }

  // Avoid connection pooling on Vercel — frozen serverless instances leave stale sockets.
  const usePool = process.env.VERCEL !== "1";

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: !config.secure && config.port === 587,
    auth: { user: config.user, pass: config.pass },
    pool: usePool,
    ...(usePool
      ? {
          maxConnections: 3,
          maxMessages: 100,
        }
      : {}),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  globalForSmtp.__focusSmtpPool = { key, transporter };
  return transporter;
}

function clearSmtpTransporter() {
  const cached = globalForSmtp.__focusSmtpPool;
  if (cached) {
    cached.transporter.close();
    delete globalForSmtp.__focusSmtpPool;
  }
}

export async function sendPartnershipEmail(
  params: SendEmailParams
): Promise<EmailSendResult> {
  return sendViaSmtp(params);
}

type EmailTemplateContext = {
  fullName: string;
  frequency: ContributionFrequencyValue;
  amountEtb: number;
  nextDueDate: Date;
  manageToken: string;
  baseUrl?: string;
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
  contactPhones?: string;
};

export function buildManageUrl(manageToken: string, baseUrl?: string): string {
  const origin = (baseUrl || getAppBaseUrl()).replace(/\/+$/, "");
  return `${origin}/partnership/manage?token=${encodeURIComponent(manageToken)}`;
}

function renderManageLinkSection(manageUrl: string, buttonLabel: string): string {
  return `
    <p style="margin:20px 0;">
      <a href="${escapeHtml(manageUrl)}" style="display:inline-block;background:#0B1221;color:#F5D06E;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;">${escapeHtml(buttonLabel)}</a>
    </p>
    <p style="margin:12px 0 0;font-size:12px;color:#64748b;word-break:break-all;">
      Direct link: <a href="${escapeHtml(manageUrl)}" style="color:#0B1221;">${escapeHtml(manageUrl)}</a>
    </p>
  `;
}

function renderEmailShell(title: string, bodyHtml: string): string {
  return `
    <div style="background:#f8fafc;padding:24px 12px;font-family:Inter,Arial,sans-serif;color:#1e293b;">
      <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #cbd5e1;">
        <div style="background:#0B1221;padding:24px 26px 20px;border-bottom:4px solid #F5D06E;">
          <p style="margin:0 0 6px;font-size:11px;letter-spacing:1.8px;text-transform:uppercase;color:#F5D06E;font-weight:700;">FOCUS ASTU Partnership</p>
          <h1 style="margin:0;font-size:21px;line-height:1.3;color:#ffffff;">${escapeHtml(title)}</h1>
        </div>
        <div style="padding:26px;line-height:1.65;font-size:15px;color:#334155;">
          ${bodyHtml}
          <p style="margin:24px 0 0;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:14px;">
            <strong>A Small Contribution, A Greater Impact.</strong><br/>
            Together in Partnership. Together in Ministry. Together in Impact.<br/>
            <span style="display:inline-block;margin-top:6px;">You received this message because you registered with FOCUS ASTU Partnership.</span>
          </p>
        </div>
      </div>
    </div>
  `;
}

function getBankBlock(ctx: EmailTemplateContext) {
  const bankName = ctx.bankName || DEFAULT_PARTNERSHIP_CONFIG.bankName;
  const accountNumber =
    ctx.accountNumber || DEFAULT_PARTNERSHIP_CONFIG.accountNumber;
  const accountHolder =
    ctx.accountHolder || DEFAULT_PARTNERSHIP_CONFIG.accountHolder;
  const contactPhones =
    ctx.contactPhones || DEFAULT_PARTNERSHIP_CONFIG.contactPhones;

  const html = `
    <div style="margin:20px 0;padding:16px;border-radius:12px;background:#f8fafc;border:1px solid #cbd5e1;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#0B1221;">Transfer Details</p>
      <p style="margin:0;font-size:14px;"><strong>Bank:</strong> ${escapeHtml(bankName)}</p>
      <p style="margin:4px 0 0;font-size:14px;"><strong>Account Number:</strong> ${escapeHtml(accountNumber)}</p>
      <p style="margin:4px 0 0;font-size:14px;"><strong>Account Name:</strong> ${escapeHtml(accountHolder)}</p>
      <p style="margin:8px 0 0;font-size:13px;color:#64748b;">Questions or support: ${escapeHtml(contactPhones)}</p>
    </div>
  `;

  const text = `Bank: ${bankName}\nAccount Number: ${accountNumber}\nAccount Name: ${accountHolder}\nContact: ${contactPhones}`;
  return { html, text };
}

export function buildWelcomeEmail(ctx: EmailTemplateContext) {
  const manageUrl = buildManageUrl(ctx.manageToken, ctx.baseUrl);
  const freqLabel = FREQUENCY_META[ctx.frequency].label;
  const formattedAmount = formatEtb(ctx.amountEtb);
  const dueStr = ctx.nextDueDate.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const bank = getBankBlock(ctx);

  const subject = "Your FOCUS ASTU Partnership Details";
  const html = renderEmailShell(
    "Thank You for Standing With FOCUS ASTU",
    `
      <p style="margin-top:0;">Dear ${escapeHtml(ctx.fullName)},</p>
      <p>Thank you for joining <strong>FOCUS ASTU Partnership</strong>. Your commitment helps strengthen students spiritually, support evangelism, sustain our fellowship house, and advance God's work on campus.</p>
      <p><strong>Your Commitment Summary:</strong><br/>
      Frequency: ${escapeHtml(freqLabel)}<br/>
      Contribution: ${escapeHtml(formattedAmount)}<br/>
      First Cycle Date: ${escapeHtml(dueStr)}</p>
      ${bank.html}
      <p>After making your transfer, you can upload your receipt or update your commitment anytime using your personal partnership page:</p>
      ${renderManageLinkSection(manageUrl, "Manage My Partnership")}
    `
  );

  const text = `Dear ${ctx.fullName},\n\nThank you for joining FOCUS ASTU Partnership.\n\nCommitment: ${formattedAmount} (${freqLabel})\nFirst Cycle Date: ${dueStr}\n\n${bank.text}\n\nUpload your receipt or manage your partnership at the link below:\n\n${manageUrl}\n\nA Small Contribution, A Greater Impact.`;

  return { subject, html, text };
}

export function buildReminderEmail(
  ctx: EmailTemplateContext,
  type: "UPCOMING" | "DUE"
) {
  const manageUrl = buildManageUrl(ctx.manageToken, ctx.baseUrl);
  const freqLabel = FREQUENCY_META[ctx.frequency].label;
  const formattedAmount = formatEtb(ctx.amountEtb);
  const dueStr = ctx.nextDueDate.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const bank = getBankBlock(ctx);

  const isUpcoming = type === "UPCOMING";
  const subject = isUpcoming
    ? "Upcoming FOCUS ASTU Partnership Cycle"
    : "FOCUS ASTU Partnership Cycle Update";

  const leadParagraph = isUpcoming
    ? `This is a gentle reminder that your <strong>${escapeHtml(freqLabel)}</strong> partnership contribution of <strong>${escapeHtml(formattedAmount)}</strong> is coming up on <strong>${escapeHtml(dueStr)}</strong>.`
    : `Your <strong>${escapeHtml(freqLabel)}</strong> partnership contribution of <strong>${escapeHtml(formattedAmount)}</strong> (scheduled for <strong>${escapeHtml(dueStr)}</strong>) is ready for this cycle. Thank you for standing faithfully with FOCUS ASTU.`;

  const html = renderEmailShell(
    isUpcoming ? "Upcoming Partnership Cycle" : "Partnership Cycle Update",
    `
      <p style="margin-top:0;">Dear ${escapeHtml(ctx.fullName)},</p>
      <p>${leadParagraph}</p>
      <p>What may seem small in one person's hands becomes a great blessing when we give together. Thank you for investing in the spiritual growth of ASTU students.</p>
      ${bank.html}
      <p>Once you transfer, please upload your receipt or adjust your commitment anytime here:</p>
      ${renderManageLinkSection(manageUrl, "Upload Receipt / Manage Commitment")}
    `
  );

  const text = `Dear ${ctx.fullName},\n\nYour ${freqLabel} FOCUS ASTU Partnership contribution of ${formattedAmount} (due ${dueStr}) is ${isUpcoming ? "coming up soon" : "ready for this cycle"}.\n\n${bank.text}\n\nUpload your receipt or manage your commitment:\n\n${manageUrl}`;

  return { subject, html, text };
}

export function buildEncouragementEmail(params: {
  fullName: string;
  subject: string;
  message: string;
  manageToken: string;
  baseUrl?: string;
}) {
  const manageUrl = buildManageUrl(params.manageToken, params.baseUrl);
  const paragraphs = params.message
    .split(/\n+/)
    .filter(Boolean)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");

  const html = renderEmailShell(
    params.subject,
    `
      <p style="margin-top:0;">Dear ${escapeHtml(params.fullName)},</p>
      ${paragraphs}
      ${renderManageLinkSection(manageUrl, "View My Partnership")}
    `
  );

  const text = `Dear ${params.fullName},\n\n${params.message}\n\nManage your partnership:\n\n${manageUrl}`;

  return { subject: params.subject, html, text };
}
