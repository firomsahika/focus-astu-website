import nodemailer from "nodemailer";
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

async function sendViaResend({
  to,
  subject,
  html,
  text,
}: SendEmailParams): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "RESEND_API_KEY is not configured." };
  }

  const from =
    process.env.EMAIL_FROM || "FOCUS ASTU Partnership <onboarding@resend.dev>";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
        text,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };

    if (!response.ok) {
      return {
        ok: false,
        error: data.message || `Resend returned status ${response.status}`,
      };
    }

    return {
      ok: true,
      providerId: data.id,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Failed to send via Resend.",
    };
  }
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
    return { ok: false, error: "SMTP_USER / SMTP_PASS is not configured." };
  }

  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === "true"
    : port === 465;
  const from =
    process.env.SMTP_FROM ||
    (process.env.EMAIL_FROM && !process.env.EMAIL_FROM.includes("resend.dev")
      ? process.env.EMAIL_FROM
      : `FOCUS ASTU Partnership <${user}>`);

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    const info = await transporter.sendMail({
      from,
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
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Failed to send via SMTP.",
    };
  }
}

export async function sendPartnershipEmail(
  params: SendEmailParams
): Promise<EmailSendResult> {
  const hasResend = Boolean(process.env.RESEND_API_KEY);
  const hasSmtp = Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

  if (!hasResend && !hasSmtp) {
    console.warn("No email provider configured. Email skipped:", {
      to: params.to,
      subject: params.subject,
    });
    return {
      ok: false,
      error:
        "No email provider configured (set RESEND_API_KEY or SMTP_USER/SMTP_PASS).",
    };
  }

  if (hasResend) {
    const resendResult = await sendViaResend(params);
    if (resendResult.ok || !hasSmtp) {
      return resendResult;
    }

    console.warn("Resend failed, falling back to SMTP:", resendResult.error);
    const smtpResult = await sendViaSmtp(params);
    if (smtpResult.ok) {
      return smtpResult;
    }

    return {
      ok: false,
      error: `Resend: ${resendResult.error}; SMTP fallback: ${smtpResult.error}`,
    };
  }

  return sendViaSmtp(params);
}

type EmailTemplateContext = {
  fullName: string;
  frequency: ContributionFrequencyValue;
  amountEtb: number;
  nextDueDate: Date;
  manageToken: string;
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
  contactPhones?: string;
};

function renderEmailShell(title: string, bodyHtml: string): string {
  return `
    <div style="background:#0B1221;padding:32px 16px;font-family:Inter,Arial,sans-serif;color:#1e293b;">
      <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
        <div style="background:#0B1221;padding:28px 28px 22px;border-bottom:4px solid #F5D06E;">
          <p style="margin:0 0 6px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#F5D06E;font-weight:700;">FOCUS ASTU PARTNERSHIP</p>
          <h1 style="margin:0;font-size:22px;line-height:1.3;color:#ffffff;">${escapeHtml(title)}</h1>
        </div>
        <div style="padding:28px;line-height:1.65;font-size:15px;color:#334155;">
          ${bodyHtml}
          <p style="margin:24px 0 0;font-size:13px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:16px;">
            <strong>A Small Contribution, A Greater Impact!</strong><br/>
            Together in Partnership. Together in Ministry. Together in Impact.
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
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#0B1221;">Bank Transfer Details</p>
      <p style="margin:0;font-size:14px;"><strong>Bank:</strong> ${escapeHtml(bankName)}</p>
      <p style="margin:4px 0 0;font-size:14px;"><strong>Account Number:</strong> ${escapeHtml(accountNumber)}</p>
      <p style="margin:4px 0 0;font-size:14px;"><strong>Account Name:</strong> ${escapeHtml(accountHolder)}</p>
      <p style="margin:8px 0 0;font-size:13px;color:#64748b;">Questions? Contact: ${escapeHtml(contactPhones)}</p>
    </div>
  `;

  const text = `Bank: ${bankName}\nAccount Number: ${accountNumber}\nAccount Name: ${accountHolder}\nContact: ${contactPhones}`;
  return { html, text };
}

export function buildWelcomeEmail(ctx: EmailTemplateContext) {
  const manageUrl = `${getAppBaseUrl()}/partnership/manage?token=${encodeURIComponent(ctx.manageToken)}`;
  const freqLabel = FREQUENCY_META[ctx.frequency].label;
  const formattedAmount = formatEtb(ctx.amountEtb);
  const dueStr = ctx.nextDueDate.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const bank = getBankBlock(ctx);

  const subject = "Welcome to FOCUS ASTU Partnership!";
  const html = renderEmailShell(
    "Thank You for Standing With FOCUS ASTU",
    `
      <p style="margin-top:0;">Dear ${escapeHtml(ctx.fullName)},</p>
      <p>Thank you for joining <strong>FOCUS ASTU Partnership</strong>. Your commitment helps strengthen students spiritually, support evangelism, sustain our fellowship house, and advance God's work on campus.</p>
      <p><strong>Your Pledge Summary:</strong><br/>
      Frequency: ${escapeHtml(freqLabel)}<br/>
      Contribution: ${escapeHtml(formattedAmount)}<br/>
      First Cycle Date: ${escapeHtml(dueStr)}</p>
      ${bank.html}
      <p>After making your transfer, you can submit your transaction reference or update your pledge anytime using your personal partnership link:</p>
      <p style="margin:20px 0;"><a href="${escapeHtml(manageUrl)}" style="display:inline-block;background:#0B1221;color:#F5D06E;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;">Manage My Partnership</a></p>
    `
  );

  const text = `Dear ${ctx.fullName},\n\nThank you for joining FOCUS ASTU Partnership!\n\nPledge: ${formattedAmount} (${freqLabel})\n\n${bank.text}\n\nSubmit your payment reference or manage your partnership:\n${manageUrl}\n\nA Small Contribution, A Greater Impact!`;

  return { subject, html, text };
}

export function buildReminderEmail(
  ctx: EmailTemplateContext,
  type: "UPCOMING" | "DUE"
) {
  const manageUrl = `${getAppBaseUrl()}/partnership/manage?token=${encodeURIComponent(ctx.manageToken)}`;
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
    ? "Friendly Reminder: Upcoming FOCUS ASTU Partnership Contribution"
    : "FOCUS ASTU Partnership Reminder — Thank You for Your Faithfulness";

  const leadParagraph = isUpcoming
    ? `This is a gentle reminder that your <strong>${escapeHtml(freqLabel)}</strong> partnership contribution of <strong>${escapeHtml(formattedAmount)}</strong> is coming up on <strong>${escapeHtml(dueStr)}</strong>.`
    : `Your <strong>${escapeHtml(freqLabel)}</strong> partnership contribution of <strong>${escapeHtml(formattedAmount)}</strong> (scheduled for <strong>${escapeHtml(dueStr)}</strong>) is ready for this cycle. Thank you for standing faithfully with FOCUS ASTU!`;

  const html = renderEmailShell(
    isUpcoming ? "Upcoming Partnership Reminder" : "Partnership Contribution Reminder",
    `
      <p style="margin-top:0;">Dear ${escapeHtml(ctx.fullName)},</p>
      <p>${leadParagraph}</p>
      <p>What may seem small in one person's hands becomes a great blessing when we give together. Thank you for investing in the spiritual growth of ASTU students.</p>
      ${bank.html}
      <p>Once you transfer, please record your reference number or adjust your pledge anytime here:</p>
      <p style="margin:20px 0;"><a href="${escapeHtml(manageUrl)}" style="display:inline-block;background:#0B1221;color:#F5D06E;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;">Submit Transfer / Manage Pledge</a></p>
    `
  );

  const text = `Dear ${ctx.fullName},\n\nYour ${freqLabel} FOCUS ASTU Partnership contribution of ${formattedAmount} (due ${dueStr}) is ${isUpcoming ? "coming up soon" : "ready for this cycle"}.\n\n${bank.text}\n\nSubmit transfer reference or manage your pledge:\n${manageUrl}`;

  return { subject, html, text };
}

export function buildEncouragementEmail(params: {
  fullName: string;
  subject: string;
  message: string;
  manageToken: string;
}) {
  const manageUrl = `${getAppBaseUrl()}/partnership/manage?token=${encodeURIComponent(params.manageToken)}`;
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
      <p style="margin:20px 0;"><a href="${escapeHtml(manageUrl)}" style="display:inline-block;background:#0B1221;color:#F5D06E;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;">View My Partnership</a></p>
    `
  );

  const text = `Dear ${params.fullName},\n\n${params.message}\n\nManage your partnership: ${manageUrl}`;

  return { subject: params.subject, html, text };
}
