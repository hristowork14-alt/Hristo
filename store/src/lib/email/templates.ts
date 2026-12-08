import { brand } from "@/config/brand";
import { formatPrice, type Currency } from "@/lib/utils";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, body: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>
<body style="margin:0;background:#05060a;padding:32px 12px;font-family:Helvetica,Arial,sans-serif;color:#f4efe4">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:560px;background:#0b1226;border:1px solid #2a2a22;border-radius:18px" cellpadding="0" cellspacing="0">
<tr><td style="padding:28px 32px 8px;letter-spacing:.28em;font-size:13px;font-weight:700;color:#e2c375">${esc(brand.logo.wordmark || brand.name)}</td></tr>
<tr><td style="padding:8px 32px 28px;font-size:15px;line-height:1.6;color:#e9e3d6">${body}</td></tr>
<tr><td style="padding:18px 32px 26px;border-top:1px solid #23283a;font-size:12px;line-height:1.5;color:#9a947f">
${esc(brand.imprint)} · ${esc(brand.tagline)}<br>Our books are written with AI and curated by people. You're receiving this email because of your account or purchase.
</td></tr></table></td></tr></table></body></html>`;
}

const h1 = (t: string) => `<h1 style="font-size:24px;line-height:1.25;margin:8px 0 14px;color:#f8f1df">${esc(t)}</h1>`;
const button = (href: string, label: string) =>
  `<p style="margin:26px 0"><a href="${esc(href)}" style="display:inline-block;background:#e2c375;color:#05060a;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:999px">${esc(label)}</a></p>`;

export function orderConfirmationEmail(o: {
  orderNumber: string;
  items: { title: string; unitCents: number }[];
  currency: Currency;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  libraryUrl: string;
}) {
  const rows = o.items
    .map(
      (i) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #23283a">${esc(i.title)}</td><td align="right" style="padding:8px 0;border-bottom:1px solid #23283a">${formatPrice(i.unitCents, o.currency)}</td></tr>`,
    )
    .join("");
  const line = (label: string, cents: number, strong = false) =>
    `<tr><td style="padding:6px 0;${strong ? "font-weight:700;color:#f8f1df" : ""}">${label}</td><td align="right" style="padding:6px 0;${strong ? "font-weight:700;color:#f8f1df" : ""}">${formatPrice(cents, o.currency)}</td></tr>`;
  const html = layout(
    "Order confirmation",
    `${h1("Thank you — your order is confirmed")}
<p>Order <strong>#${esc(o.orderNumber)}</strong>. Your payment was received and your books are already in your library.</p>
<table role="presentation" width="100%" style="font-size:14px;margin-top:14px">${rows}
${line("Subtotal", o.subtotalCents)}${o.discountCents ? line("Discount", -o.discountCents) : ""}${o.taxCents ? line("Tax", o.taxCents) : ""}${line("Total paid", o.totalCents, true)}</table>
${button(o.libraryUrl, "Open my library")}
<p style="font-size:13px;color:#b9b2a3">At checkout you asked for immediate delivery of this digital content and acknowledged that you lose your 14-day right of withdrawal once the download is made available. This email confirms that consent. Faulty or wrong files are always fixed or refunded — just reply to this email.</p>
<p style="font-size:13px;color:#b9b2a3">Your official tax receipt is sent separately by our payment partner, Stripe (shown as Link). On your statement the charge appears as <em>LINK.COM*</em> followed by our name.</p>`,
  );
  const text = `Thank you — order #${o.orderNumber} is confirmed.\n\n${o.items.map((i) => `- ${i.title}: ${formatPrice(i.unitCents, o.currency)}`).join("\n")}\nTotal paid: ${formatPrice(o.totalCents, o.currency)}\n\nOpen your library: ${o.libraryUrl}\n\nAt checkout you asked for immediate delivery of this digital content and acknowledged that you lose your 14-day right of withdrawal once the download is made available. This email confirms that consent.`;
  return { subject: `Order #${o.orderNumber} confirmed — ${brand.name}`, html, text };
}

export function booksReadyEmail(o: { titles: string[]; libraryUrl: string; downloadLimit: number }) {
  const list = o.titles.map((t) => `<li style="margin:4px 0">${esc(t)}</li>`).join("");
  const html = layout(
    "Your book is ready",
    `${h1(o.titles.length === 1 ? "Your book is ready in your library" : "Your books are ready in your library")}
<ul style="padding-left:18px;margin:12px 0">${list}</ul>
<p>Each download is a fresh PDF personalised with your email address. You can download each book up to <strong>${o.downloadLimit} times</strong>, and it stays in your library for good.</p>
${button(o.libraryUrl, "Download now")}`,
  );
  const text = `Ready in your library:\n${o.titles.map((t) => `- ${t}`).join("\n")}\n\nDownload: ${o.libraryUrl}`;
  return { subject: o.titles.length === 1 ? `“${o.titles[0]}” is ready in your library` : "Your books are ready in your library", html, text };
}

export function subscriptionStartedEmail(o: { renewsAt: string | null; priceLabel: string | null; libraryUrl: string; accountUrl: string }) {
  const html = layout(
    "Membership started",
    `${h1(`Welcome to ${brand.membershipName}`)}
<p>Your membership is active. Every book in the ${esc(brand.name)} library is now yours to read and download for as long as you stay a member.</p>
${o.priceLabel ? `<p>Plan: <strong>${esc(o.priceLabel)} per month</strong>${o.renewsAt ? `, next renewal on <strong>${esc(o.renewsAt)}</strong>` : ""}.</p>` : ""}
${button(o.libraryUrl, "Start reading")}
<p style="font-size:13px;color:#b9b2a3">You can cancel anytime from your account page: <a style="color:#e2c375" href="${esc(o.accountUrl)}">${esc(o.accountUrl)}</a>. Books you bought separately stay yours either way.</p>
<p style="font-size:13px;color:#b9b2a3">At checkout you asked for access to start immediately and acknowledged that you lose your 14-day right of withdrawal once access begins. This email confirms that consent. Cancelling stops future renewals.</p>`,
  );
  return {
    subject: `Your ${brand.membershipName} membership is active`,
    html,
    text: `Your ${brand.membershipName} membership is active. Start reading: ${o.libraryUrl}\nManage or cancel: ${o.accountUrl}\n\nAt checkout you asked for access to start immediately and acknowledged that you lose your 14-day right of withdrawal once access begins. This email confirms that consent.`,
  };
}

export function subscriptionCancelledEmail(o: { endsAt: string | null; pricingUrl: string }) {
  const html = layout(
    "Membership cancelled",
    `${h1("Your membership has been cancelled")}
<p>${o.endsAt ? `You keep full access until <strong>${esc(o.endsAt)}</strong>. After that, membership downloads stop.` : "Membership downloads have now stopped."} Any books you bought separately remain in your library for good.</p>
<p>Changed your mind? You can rejoin anytime.</p>${button(o.pricingUrl, "See membership")}`,
  );
  return { subject: `Your ${brand.membershipName} membership was cancelled`, html, text: `Your membership was cancelled.${o.endsAt ? ` Access continues until ${o.endsAt}.` : ""} Rejoin: ${o.pricingUrl}` };
}

export function contactEmail(o: { name: string; email: string; subject: string; message: string }) {
  const html = layout(
    "New contact message",
    `${h1("New message from the contact form")}
<p><strong>From:</strong> ${esc(o.name)} &lt;${esc(o.email)}&gt;<br><strong>Subject:</strong> ${esc(o.subject || "(none)")}</p>
<div style="white-space:pre-wrap;background:#070b18;border:1px solid #23283a;border-radius:12px;padding:16px">${esc(o.message)}</div>
<p style="font-size:13px;color:#b9b2a3">Reply to this email to answer the customer directly.</p>`,
  );
  return { subject: `[Contact] ${o.subject || "New message"} — ${o.name}`, html, text: `From: ${o.name} <${o.email}>\nSubject: ${o.subject}\n\n${o.message}` };
}
