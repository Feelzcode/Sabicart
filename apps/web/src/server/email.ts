import "server-only";
import { env } from "@/env";

interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/** Sends through Resend's HTTP API. Without RESEND_API_KEY in development, prints the email instead. */
export async function sendEmail(mail: Mail): Promise<void> {
  const { RESEND_API_KEY, EMAIL_FROM, NODE_ENV } = env();
  if (!RESEND_API_KEY) {
    if (NODE_ENV === "production") throw new Error("RESEND_API_KEY is not set");
    console.info(`\n[email] to=${mail.to} subject=${mail.subject}\n${mail.text}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: [mail.to],
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    }),
  });
  if (!res.ok) throw new Error(`Email failed (${res.status}): ${await res.text()}`);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Simple, LinkedIn-style layout shared by every KobaCart email. */
export function layout(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#F3F2EF;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1F2937">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:10px;overflow:hidden">
<tr><td style="padding:20px 28px;border-bottom:1px solid #EEF0F2"><b style="font-size:18px;color:#0A1628">KobaCart</b></td></tr>
<tr><td style="padding:28px"><h1 style="font-size:20px;margin:0 0 12px;color:#0F172A">${esc(title)}</h1>${body}</td></tr>
<tr><td style="padding:16px 28px;background:#FAFAF9;color:#6B7280;font-size:12px">KobaCart · operated by AdharaEdu Tech Solutions Limited (RC 9430024) · Enugu, Nigeria · WhatsApp +234 816 048 6223</td></tr>
</table></td></tr></table></body></html>`;
}

export function loginCodeEmail(code: string) {
  return {
    subject: `${code} is your KobaCart code`,
    text: `Your KobaCart sign-in code is ${code}. It expires in 10 minutes. If you didn't ask for it, you can ignore this email.`,
    html: layout(
      "Your sign-in code",
      `<p style="margin:0 0 16px;font-size:15px;line-height:1.5">Enter this code to sign in to KobaCart. It expires in 10 minutes.</p>
<div style="font-size:32px;font-weight:800;letter-spacing:8px;background:#F1F5F9;border-radius:10px;padding:16px;text-align:center;color:#0A1628">${code}</div>
<p style="margin:16px 0 0;font-size:13px;color:#6B7280">If you didn't ask for this code, you can ignore this email. Someone may have typed your email by mistake.</p>`,
    ),
  };
}
