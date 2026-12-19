// Quote form handler: POST /api/quote (Vercel serverless function).
//
// Sends each quote request to the HomeForm inbox through Resend, with
// Reply-To set to the customer, and sends the customer a short confirmation.
//
// Environment variables (set them in Vercel → Project → Settings → Environment
// Variables, and in .env.local for local testing; never commit them):
//   RESEND_API_KEY   Resend API key (re_...)
//   QUOTE_TO_EMAIL   Inbox that receives quote requests; comma-separate several.
//                    Default: brayden@homeformcleaning.com
//   QUOTE_FROM_EMAIL Optional sender. Must be on a domain verified in Resend.
//                    Default: "HomeForm Cleaning <quotes@skycrestmarketing.net>"

const BRAND = "HomeForm Cleaning";
const DEFAULT_TO = "brayden@homeformcleaning.com";
const DEFAULT_FROM = `${BRAND} <quotes@skycrestmarketing.net>`;

const SERVICES = [
  "Standard Cleaning",
  "Heavy Duty Standard Cleaning",
  "Deep Cleaning",
  "Deep Cleaning (Session Based)",
  "Move-In / Move-Out Cleaning",
  "Vacation Rental (Airbnb) Cleaning",
  "Not sure yet",
];
const LOCATIONS = ["Cincinnati, OH", "Phoenix, AZ"];
// Same answers as the original Fillout form
const TIMING = ["ASAP (Within 7 Days)", "Less Than 30 Days", "More Than 30 Days"];
const RECURRING = [
  "Yes, I am looking for a recurring service (weekly, bi-weekly, monthly).",
  "No, I am looking for a one-time service.",
  "I'm a vacation rental owner looking for as-needed servicing.",
];

// field name -> [label, required, max length, allowed values]
const FIELDS = {
  first_name: ["First Name", true, 80],
  last_name: ["Last Name", true, 80],
  phone: ["Phone Number", true, 40],
  email: ["Email", true, 160],
  location: ["Location", true, 40, LOCATIONS],
  service: ["Service", true, 80, SERVICES],
  timing: ["How soon are you looking for a clean?", true, 60, TIMING],
  recurring: ["Are you looking for a recurring service?", true, 120, RECURRING],
  address: ["Property address or ZIP", false, 200],
  message: ["Details", false, 4000],
};

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

// Best-effort rate limit per warm instance: 5 requests / 10 minutes per IP.
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 5;
}

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return parse(req.body, req.headers["content-type"]);
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 64 * 1024) throw Object.assign(new Error("Payload too large"), { status: 413 });
    chunks.push(c);
  }
  return parse(Buffer.concat(chunks).toString("utf8"), req.headers["content-type"]);
}
function parse(raw, type = "") {
  if (type.includes("application/json")) return JSON.parse(raw || "{}");
  return Object.fromEntries(new URLSearchParams(raw));
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

async function resend(apiKey, payload) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.message || `Resend error ${r.status}`), { status: 502 });
  return data;
}

// Shared email shell in HomeForm's navy
function shell(inner, footer) {
  return `<!doctype html><html><body style="margin:0;background:#f2f7fb;font-family:Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f7fb;padding:24px 12px"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #dbe6ef">
      <tr><td style="background:#032d50;padding:22px 24px;border-bottom:4px solid #1b7fd0">
        <div style="color:#fff;font-size:22px;font-weight:800;letter-spacing:.5px">HOME<span style="color:#6db7ef">FORM</span></div>
        <div style="color:#c1d5e3;font-size:13px;margin-top:4px">Cleaning · Cincinnati, OH &amp; Phoenix, AZ</div>
      </td></tr>
      ${inner}
      <tr><td style="padding:16px 24px;background:#f2f7fb;color:#566676;font-size:12px">${footer}</td></tr>
    </table>
  </td></tr></table></body></html>`;
}

function ownerEmail(d) {
  const name = `${d.first_name} ${d.last_name}`;
  const row = (label, value) =>
    `<tr><td style="padding:10px 14px;border-bottom:1px solid #e6eff6;color:#566676;font-size:13px;width:150px;vertical-align:top">${label}</td><td style="padding:10px 14px;border-bottom:1px solid #e6eff6;color:#0a2238;font-size:15px">${value}</td></tr>`;
  const address = d.address
    ? `${esc(d.address)}<br><a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(d.address)}" style="color:#1b7fd0;font-size:13px">View on Google Maps</a>`
    : "";
  const inner = `
      <tr><td style="padding:22px 24px 6px;color:#0a2238;font-size:18px;font-weight:700">New quote request from the website</td></tr>
      <tr><td style="padding:6px 10px 0">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${row("Name", esc(name))}
          ${row("Phone", `<a href="tel:${esc(d.phone.replace(/[^\d+]/g, ""))}" style="color:#0d4f85;font-weight:700">${esc(d.phone)}</a>`)}
          ${row("Email", `<a href="mailto:${esc(d.email)}" style="color:#0d4f85">${esc(d.email)}</a>`)}
          ${row("Location", esc(d.location))}
          ${row("Service", esc(d.service))}
          ${row("How soon", esc(d.timing))}
          ${row("Recurring", esc(d.recurring))}
          ${address ? row("Address / ZIP", address) : ""}
          ${d.message ? row("Details", esc(d.message).replace(/\n/g, "<br>")) : ""}
        </table>
      </td></tr>
      <tr><td style="padding:18px 24px 22px;color:#566676;font-size:13px">Reply to this email to respond to ${esc(d.first_name)} directly.</td></tr>`;
  const text = [
    "New quote request from the HomeForm Cleaning website",
    "",
    `Name: ${name}`,
    `Phone: ${d.phone}`,
    `Email: ${d.email}`,
    `Location: ${d.location}`,
    `Service: ${d.service}`,
    `How soon: ${d.timing}`,
    `Recurring: ${d.recurring}`,
    d.address && `Address / ZIP: ${d.address}`,
    d.message && `\nDetails:\n${d.message}`,
  ]
    .filter(Boolean)
    .join("\n");
  return {
    subject: `New quote request: ${name}, ${d.service} (${d.location})`,
    html: shell(inner, "Sent from the quote form on homeformcleaning.com"),
    text,
  };
}

function customerEmail(d) {
  const phone = d.location === "Phoenix, AZ" ? "(602) 759-9323" : "(513) 647-9050";
  const inner = `
      <tr><td style="padding:26px 24px;color:#1d2b38;font-size:15px;line-height:1.6">
        <p style="margin:0 0 14px">Hi ${esc(d.first_name)},</p>
        <p style="margin:0 0 14px"><strong>Thank you!</strong> We've received your request for <strong>${esc(d.service)}</strong> in ${esc(d.location)}, and we will reach out to you ASAP with more information.</p>
        <p style="margin:0 0 14px">Have questions in the meantime? Call us at <a href="tel:${phone.replace(/\D/g, "")}" style="color:#0d4f85;font-weight:700">${phone}</a> or simply reply to this email.</p>
        <p style="margin:0">Talk soon,<br><strong>The HomeForm Cleaning team</strong></p>
      </td></tr>`;
  const text = `Hi ${d.first_name},

Thank you! We've received your request for ${d.service} in ${d.location}, and we will reach out to you ASAP with more information.

Have questions in the meantime? Call us at ${phone} or simply reply to this email.

Talk soon,
The HomeForm Cleaning team`;
  return {
    subject: "We received your request | HomeForm Cleaning",
    html: shell(inner, "All appointments cancelled within 24 hours of the scheduled time are subject to a $100 cancellation fee."),
    text,
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { ok: false, error: "Method not allowed" });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = (process.env.QUOTE_TO_EMAIL || DEFAULT_TO).split(",").map((s) => s.trim()).filter(Boolean);
  if (!apiKey) {
    console.error("Quote form is not configured: set RESEND_API_KEY");
    return send(res, 500, { ok: false, error: "The quote form is not configured yet." });
  }

  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "").split(",")[0].trim();
  if (rateLimited(ip)) return send(res, 429, { ok: false, error: "Too many requests. Please try again in a few minutes." });

  let body;
  try {
    body = await readBody(req);
  } catch (e) {
    return send(res, e.status || 400, { ok: false, error: "Invalid request." });
  }

  // Honeypot: bots fill the hidden field. Pretend success so they move on.
  if (body._gotcha) return send(res, 200, { ok: true });

  const data = {};
  const errors = {};
  for (const [name, [label, required, max, allowed]] of Object.entries(FIELDS)) {
    const value = String(body[name] ?? "").trim().replace(/\r\n?/g, "\n");
    if (required && !value) errors[name] = allowed ? "Please choose an option." : `${label} is required.`;
    else if (value.length > max) errors[name] = `${label} is too long.`;
    else if (allowed && value && !allowed.includes(value)) errors[name] = "Please choose one of the listed options.";
    data[name] = value;
  }
  if (data.email && !errors.email && !EMAIL_RE.test(data.email)) errors.email = "Email addresses should follow the format user@domain.com.";
  if (data.phone && !errors.phone && data.phone.replace(/\D/g, "").length < 10) errors.phone = "Please enter a valid phone number.";
  // Single-line fields must not contain line breaks (header injection)
  for (const k of Object.keys(FIELDS)) if (k !== "message" && /\n/.test(data[k])) errors[k] = "Invalid value.";
  if (Object.keys(errors).length) return send(res, 422, { ok: false, error: "Please check the highlighted fields.", errors });

  const from = process.env.QUOTE_FROM_EMAIL || DEFAULT_FROM;
  try {
    const sent = await resend(apiKey, { from, to, reply_to: data.email, ...ownerEmail(data) });

    // The customer's confirmation is a courtesy: if it fails, the request still went through.
    try {
      await resend(apiKey, { from, to: [data.email], reply_to: to, ...customerEmail(data) });
    } catch (e) {
      console.warn("Customer confirmation not sent:", e.message);
    }

    return send(res, 200, { ok: true, id: sent.id });
  } catch (e) {
    console.error("Quote email failed:", e.message);
    return send(res, 502, { ok: false, error: "We couldn't send your request. Please try again or call us." });
  }
};
