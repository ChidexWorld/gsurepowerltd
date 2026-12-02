/**
 * POST /api/contact — Vercel serverless function.
 *
 * Validates a website enquiry and emails it to the company inbox, using Resend
 * (when RESEND_API_KEY is set) or SMTP. Replaces the old Hostinger
 * `send-email.php`. Configure with the environment variables in `.env.example`.
 */
import nodemailer from "nodemailer";

const LIMITS = { name: 120, phone: 40, email: 160, service: 120, location: 200, message: 5000 };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trims, strips control characters (keeping newlines in the message) and caps length. */
function clean(value, maxLength, { multiline = false } = {}) {
  if (typeof value !== "string") return "";
  const controlChars = multiline ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g;
  return value.replace(controlChars, "").trim().slice(0, maxLength);
}

/** Resend if RESEND_API_KEY is set, otherwise SMTP. Returns null when neither is configured. */
function getConfig() {
  const { RESEND_API_KEY, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, CONTACT_TO, MAIL_FROM } = process.env;
  if (!CONTACT_TO) return null;

  if (RESEND_API_KEY) {
    // onboarding@resend.dev works without a verified domain, but only delivers
    // to the email address the Resend account was created with.
    return { provider: "resend", apiKey: RESEND_API_KEY, to: CONTACT_TO, from: MAIL_FROM || "onboarding@resend.dev" };
  }

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  const port = Number(SMTP_PORT) || 465;
  return {
    provider: "smtp",
    transport: { host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } },
    to: CONTACT_TO,
    from: MAIL_FROM || SMTP_USER,
  };
}

async function sendWithResend(config, mail) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: `G-Sure Power Ltd Website <${config.from}>`,
      to: [config.to],
      reply_to: mail.replyTo,
      subject: mail.subject,
      text: mail.text,
    }),
  });
  if (!response.ok) throw new Error(`Resend ${response.status}: ${await response.text()}`);
}

async function sendWithSmtp(config, mail) {
  const transporter = nodemailer.createTransport(config.transport);
  await transporter.sendMail({
    from: { name: "G-Sure Power Ltd Website", address: config.from },
    to: config.to,
    replyTo: mail.replyTo,
    subject: mail.subject,
    text: mail.text,
  });
}

const send = (res, status, body) => res.status(status).json(body);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { ok: false, message: "Method not allowed." });
  }

  const body = typeof req.body === "object" && req.body !== null ? req.body : {};

  // Honeypot: bots fill the hidden "website" field. Pretend success.
  if (clean(body.website, 200)) return send(res, 200, { ok: true });

  const enquiry = {
    name: clean(body.name, LIMITS.name),
    phone: clean(body.phone, LIMITS.phone),
    email: clean(body.email, LIMITS.email),
    service: clean(body.service, LIMITS.service),
    location: clean(body.location, LIMITS.location),
    message: clean(body.message, LIMITS.message, { multiline: true }),
  };

  if (!enquiry.name || !enquiry.phone || !enquiry.message) {
    return send(res, 422, { ok: false, message: "Please complete your name, phone number and message." });
  }
  if (enquiry.email && !EMAIL_PATTERN.test(enquiry.email)) {
    return send(res, 422, { ok: false, message: "Please enter a valid email address." });
  }

  const config = getConfig();
  if (!config) {
    console.error("[contact] Email is not configured. Set CONTACT_TO plus RESEND_API_KEY (or SMTP_HOST, SMTP_USER, SMTP_PASS).");
    return send(res, 503, {
      ok: false,
      message: "We could not send your enquiry right now. Please call or WhatsApp G-Sure Power Ltd.",
    });
  }

  const receivedAt = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(new Date());

  const text = [
    "G-SURE POWER LTD — WEBSITE ENQUIRY",
    "",
    `Name:     ${enquiry.name}`,
    `Phone:    ${enquiry.phone}`,
    `Email:    ${enquiry.email || "—"}`,
    `Service:  ${enquiry.service || "—"}`,
    `Location: ${enquiry.location || "—"}`,
    "",
    "Message:",
    enquiry.message,
    "",
    `Received: ${receivedAt} WAT`,
  ].join("\n");

  const mail = {
    replyTo: enquiry.email || undefined,
    subject: `New website enquiry — ${enquiry.service || "General"} — ${enquiry.name}`,
    text,
  };

  try {
    if (config.provider === "resend") await sendWithResend(config, mail);
    else await sendWithSmtp(config, mail);
  } catch (error) {
    console.error("[contact] Failed to send enquiry:", error);
    return send(res, 502, {
      ok: false,
      message: "We could not send your enquiry right now. Please call or WhatsApp G-Sure Power Ltd.",
    });
  }

  return send(res, 200, { ok: true, message: "Your enquiry has been sent." });
}
