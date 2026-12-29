import type { Participant, MealSignup, WaitlistEntryWithParticipant } from "@/app/lib/definitions";
import type { DateDriver } from "@/app/lib/db";
import { formatDeliveryDay, getDeliveryDay, formatFrozenWindow } from "@/app/lib/delivery-day";
import {
  getCommunityPetsConfig,
  getTaxStatusCopy,
} from "@/app/lib/community-pets-config";
import { readEnvVar } from "@/app/lib/env";
import { absolutizeHtmlUrls, getSiteUrl, normalizeQuillLists } from "@/app/lib/html";
import { interestLabel, type InterestValue } from "@/app/lib/volunteer-interests";
import { formatArrivalDetails } from "@/app/lib/volunteer-day";

function mealQuantityParts(signup: MealSignup): string[] {
  if (signup.meal_kind === "frozen") {
    return [`${signup.regular_quantity} Frozen plate${signup.regular_quantity === 1 ? "" : "s"}`];
  }
  const parts: string[] = [];
  if (signup.regular_quantity > 0) parts.push(`${signup.regular_quantity} Regular`);
  if (signup.vegan_quantity > 0) parts.push(`${signup.vegan_quantity} Vegan / GF`);
  return parts;
}

export async function sendMealSignupConfirmation(signups: MealSignup[], participant: Participant, waitlistedDates?: string[]): Promise<void> {
  if (signups.length === 0 && (!waitlistedDates || waitlistedDates.length === 0)) return;
  const address = `${participant.address1}${participant.address2 ? `, ${participant.address2}` : ""}, ${participant.city}, ${participant.state} ${participant.zip_code}`;

  const signupDates = Array.from(new Set(signups.map((s) => s.delivery_date)));
  const datesFormatted = signupDates.map((d) =>
    new Date(d + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })
  ).join(", ");

  const mealLines: string[] = [];
  for (const s of signups) {
    const parts = mealQuantityParts(s);
    const formatted = new Date(s.delivery_date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
    const day = formatDeliveryDay(s.delivery_day);
    const windowLabel = s.meal_kind === "frozen" && s.delivery_window ? ` - ${formatFrozenWindow(s.delivery_window)}` : "";
    mealLines.push(`${formatted} (${day}${windowLabel}): ${parts.join(" + ")}`);
  }

  const parts: string[] = signups.length > 0 ? mealQuantityParts(signups[0]) : [];
  const allFrozen = signups.length > 0 && signups.every((s) => s.meal_kind === "frozen");

  let text = "";
  if (signups.length > 0) {
    text += `${allFrozen ? "Your frozen meal delivery has been scheduled." : "Your meal delivery signup has been received."}\n\n${mealLines.join("\n")}\nAddress: ${address}\nContact Method: ${participant.contact_method}\n\n`;
  }

  if (waitlistedDates && waitlistedDates.length > 0) {
    const waitlistedFormatted = waitlistedDates.map((d) => {
      const formatted = new Date(d + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
      const day = formatDeliveryDay(getDeliveryDay(d));
      return `${formatted} (${day}): ${parts.join(" + ") || "None"}`;
    }).join("\n");

    text += `You have been added to the waitlist for:\n${waitlistedFormatted}\n\nWe will notify you if a spot opens up.\n\n`;
  }

  text += `Take care,\nMeal Delivery Coordinator\nPurple Fireflies`;

  const allDatesFormatted = [...signupDates, ...(waitlistedDates || [])].map((d) =>
    new Date(d + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })
  ).join(", ");
  const subject = `Meal Signup Confirmed — ${allDatesFormatted}`;

  await sendEmail({ to: participant.email, subject, text });
}

export async function sendWaitlistNotification(entry: WaitlistEntryWithParticipant): Promise<void> {
  const formattedDate = new Date(entry.delivery_date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
  const subject = `Spot Available — ${formattedDate}`;
  const text = `Hi ${entry.participant_name},\n\nA spot has opened up for meal delivery on ${formattedDate}! Please sign up as soon as possible at:\n\nhttps://purplefireflies.org/programs/meal-delivery/delivery-signup\n\nThis spot will be offered to the next person on the waitlist if not claimed.\n\nTake care,\nMeal Delivery Coordinator\nPurple Fireflies`;
  await sendEmail({ to: entry.participant_email, subject, text });
}

export async function sendVolunteerAccountEmail(to: string, name: string, tempPassword: string): Promise<void> {
  const subject = "Your Purple Fireflies volunteer account";
  const text = `Hi ${name},

An account has been created for you to sign in and manage your meal delivery volunteer signups.

Temporary password: ${tempPassword}

Sign in at: https://purplefireflies.org/login

Your account is awaiting approval from our coordinators. You'll be able to sign in once it has been approved.

After signing in, you can change your password from the Volunteer Portal.

Take care,
Meal Delivery Coordinator
Purple Fireflies`;
  await sendEmail({ to, subject, text });
}

export async function sendInviteEmail(to: string, name: string, tempPassword: string, status: string): Promise<void> {
  const subject = "Your Purple Fireflies account";
  const approvalNote =
    status === "pending"
      ? "\nYour account is awaiting approval from our coordinators. You'll be able to sign in once it has been approved.\n"
      : "";
  const text = `Hi ${name},

Your password has been reset. Here is your new temporary password to sign in to your Purple Fireflies account:

Temporary password: ${tempPassword}

Sign in at: https://purplefireflies.org/login
${approvalNote}
After signing in, you can change your password from your account settings.

Take care,
Meal Delivery Coordinator
Purple Fireflies`;
  await sendEmail({ to, subject, text });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export type EmailAttachment = {
  filename: string;
  /** Base64-encoded file content, as required by the Resend API. */
  content: string;
};

export async function sendEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  from?: string;
  attachments?: EmailAttachment[];
}): Promise<void> {
  const apiKey = await readEnvVar("EMAIL_API_KEY");
  const from = params.from?.trim() || (await readEnvVar("EMAIL_FROM"));

  if (!apiKey || !from) {
    console.log("[EMAIL STUB] Would send email:", {
      ...params,
      attachments: params.attachments?.map((a) => ({
        filename: a.filename,
        base64Length: a.content.length,
      })),
    });
    return;
  }

  const apiUrl = (await readEnvVar("EMAIL_API_URL")) || "https://api.resend.com/emails";

  const body: Record<string, unknown> = {
    from,
    to: params.to,
    subject: params.subject,
    text: params.text,
  };
  if (params.html) {
    body.html = params.html;
  }
  if (params.attachments && params.attachments.length > 0) {
    body.attachments = params.attachments;
  }

  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (response.ok) {
      return;
    }

    const error = await response.text();
    lastError = new Error(`Email send failed (${response.status}): ${error}`);

    if (response.status === 429 && attempt < 2) {
      await sleep(1000 * (attempt + 1));
      continue;
    }
    throw lastError;
  }

  if (lastError) throw lastError;
}

export async function sendDeliverySummaryEmail(date: string, drivers: DateDriver[], waitlistEntries?: WaitlistEntryWithParticipant[]): Promise<void> {
  const formattedDate = new Date(date + "T00:00:00").toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const rows: Array<{
    name: string;
    phone: string;
    address: string;
    meals: string;
    notes: string;
    driver: string;
  }> = [];

  for (const driver of drivers) {
    for (const d of driver.deliveries) {
      const parts: string[] = [];
      if (d.regular_quantity > 0) parts.push(`${d.regular_quantity} Regular`);
      if (d.vegan_quantity > 0) parts.push(`${d.vegan_quantity} Vegan/GF`);
      const notes: string[] = [];
      if (d.comments) notes.push(`Comments: ${d.comments}`);
      if (d.internal_notes) notes.push(`Internal Notes: ${d.internal_notes}`);
      rows.push({
        name: d.meal_name,
        phone: d.meal_phone,
        address: d.address,
        meals: parts.join(" + ") || "None",
        notes: notes.join("; ") || "None",
        driver: driver.driver_name,
      });
    }
  }

  if (rows.length === 0) return;

  const tableRows = rows
    .map(
      (r) => `          <tr>
            <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;">${r.name}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;">${r.phone}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;">${r.address}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;">${r.meals}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;">${r.notes}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;">${r.driver}</td>
          </tr>`,
    )
    .join("\n");

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;font-family:Arial,sans-serif;background-color:#f9fafb;">
  <div style="max-width:900px;margin:20px auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
    <div style="background-color:#6b21a8;padding:16px 24px;">
      <h1 style="margin:0;color:#ffffff;font-size:18px;font-weight:600;">Meal Delivery Summary — ${formattedDate}</h1>
    </div>
    <div style="padding:16px 24px;">
      <p style="margin:0 0 12px;font-size:14px;color:#374151;">${rows.length} delivery(ies) across ${drivers.length} driver(s)${waitlistEntries && waitlistEntries.length > 0 ? `, ${waitlistEntries.length} on waitlist` : ""}.</p>
      <table style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb;">
        <thead>
          <tr style="background-color:#f3f4f6;">
            <th style="padding:8px 12px;text-align:left;font-size:12px;font-weight:600;color:#6b7280;border-bottom:1px solid #e5e7eb;">Name</th>
            <th style="padding:8px 12px;text-align:left;font-size:12px;font-weight:600;color:#6b7280;border-bottom:1px solid #e5e7eb;">Phone</th>
            <th style="padding:8px 12px;text-align:left;font-size:12px;font-weight:600;color:#6b7280;border-bottom:1px solid #e5e7eb;">Address</th>
            <th style="padding:8px 12px;text-align:left;font-size:12px;font-weight:600;color:#6b7280;border-bottom:1px solid #e5e7eb;">Meals</th>
            <th style="padding:8px 12px;text-align:left;font-size:12px;font-weight:600;color:#6b7280;border-bottom:1px solid #e5e7eb;">Notes</th>
            <th style="padding:8px 12px;text-align:left;font-size:12px;font-weight:600;color:#6b7280;border-bottom:1px solid #e5e7eb;">Driver</th>
          </tr>
        </thead>
        <tbody>
${tableRows}
        </tbody>
      </table>
      ${waitlistEntries && waitlistEntries.length > 0 ? `
      <h2 style="font-size:16px;font-weight:600;color:#6b21a8;margin:24px 0 8px;">Waitlist (${waitlistEntries.length})</h2>
      <table style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb;">
        <thead>
          <tr style="background-color:#f3f4f6;">
            <th style="padding:8px 12px;text-align:left;font-size:12px;font-weight:600;color:#6b7280;border-bottom:1px solid #e5e7eb;">Name</th>
            <th style="padding:8px 12px;text-align:left;font-size:12px;font-weight:600;color:#6b7280;border-bottom:1px solid #e5e7eb;">Phone</th>
            <th style="padding:8px 12px;text-align:left;font-size:12px;font-weight:600;color:#6b7280;border-bottom:1px solid #e5e7eb;">Email</th>
            <th style="padding:8px 12px;text-align:left;font-size:12px;font-weight:600;color:#6b7280;border-bottom:1px solid #e5e7eb;">Meals</th>
            <th style="padding:8px 12px;text-align:left;font-size:12px;font-weight:600;color:#6b7280;border-bottom:1px solid #e5e7eb;">Waitlisted</th>
          </tr>
        </thead>
        <tbody>
          ${waitlistEntries.map((w) => {
            const parts: string[] = [];
            if (w.regular_quantity > 0) parts.push(`${w.regular_quantity} Regular`);
            if (w.vegan_quantity > 0) parts.push(`${w.vegan_quantity} Vegan/GF`);
            const waitlistedDate = new Date(w.created_at + (w.created_at.includes("T") ? "" : "T00:00:00")).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
            return `          <tr>
            <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;">${w.participant_name}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;">${w.participant_phone}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;">${w.participant_email}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;">${parts.join(" + ") || "None"}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;">${waitlistedDate}</td>
          </tr>`;
          }).join("\n")}
        </tbody>
      </table>` : ""}
    </div>
  </div>
</body>
</html>`;

  let text = `Meal Delivery Summary — ${formattedDate}\n${rows.length} delivery(ies) across ${drivers.length} driver(s)${waitlistEntries && waitlistEntries.length > 0 ? `, ${waitlistEntries.length} on waitlist` : ""}.\n\n` +
    rows.map((r) => `${r.name} | ${r.phone} | ${r.address} | ${r.meals} | ${r.notes} | ${r.driver}`).join("\n");

  if (waitlistEntries && waitlistEntries.length > 0) {
    text += `\n\n--- Waitlist (${waitlistEntries.length}) ---\n`;
    for (const w of waitlistEntries) {
      const parts: string[] = [];
      if (w.regular_quantity > 0) parts.push(`${w.regular_quantity} Regular`);
      if (w.vegan_quantity > 0) parts.push(`${w.vegan_quantity} Vegan/GF`);
      const waitlistedDate = new Date(w.created_at + (w.created_at.includes("T") ? "" : "T00:00:00")).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      text += `\n${w.participant_name} | ${w.participant_phone} | ${w.participant_email} | ${parts.join(" + ") || "None"} | Waitlisted: ${waitlistedDate}`;
    }
  }

  await sendEmail({
    to: "meal.delivery@purplefireflies.org",
    subject: `Meal Delivery Summary — ${formattedDate}`,
    text,
    html,
  });
}

/**
 * Sponsor a Pet Program gift acknowledgement.
 *
 * Sent once per donor per pet (the first gift), not on every recurring charge,
 * so a monthly sponsor does not get twelve near-identical emails a year. The tax
 * line comes from `getTaxStatusCopy()` rather than being written here, so
 * gaining 501(c)(3) status is a var flip and this copy follows.
 */
export async function sendSponsorshipAcknowledgementEmail(params: {
  to: string;
  donorName: string;
  animalName: string;
  amountCents: number;
  isRecurring: boolean;
  campaignUrl: string | null;
}): Promise<void> {
  const { nonprofitStatus } = await getCommunityPetsConfig();
  const taxCopy = getTaxStatusCopy(nonprofitStatus);
  const amount = formatUsd(params.amountCents);
  const greeting = params.donorName.trim() || "there";

  const recurringLine = params.isRecurring
    ? `\nYour gift is recurring, so it will be charged again on the schedule you chose in Givebutter. You can change or cancel it there at any time.\n`
    : "";

  const campaignLine = params.campaignUrl
    ? `\nYou can see ${params.animalName}'s progress any time at:\n${params.campaignUrl}\n`
    : "";

  const text = `Hi ${greeting},

Thank you for sponsoring ${params.animalName} through the Sponsor a Pet Program. Your gift of ${amount} has been received and will go toward this pet's care.

${taxCopy}${recurringLine}${campaignLine}
If ${params.animalName}'s listed needs are fully met, or the pet leaves the program, any remaining gifts stay in the Sponsor a Pet Program and support other neighbors' pets. We do not pay leftovers to the owner. We never publish donor names, email addresses, or individual gift amounts.

With gratitude,
Purple Fireflies`;

  await sendEmail({
    to: params.to,
    subject: `Thank you for sponsoring ${params.animalName}`,
    text,
  });
}

/**
 * Internal alert for a failed recurring plan.
 *
 * Goes to `ADMIN_EMAIL` when set, otherwise the public contact address, so a
 * lapsed plan is not silently missed. Deliberately not sent to the donor: a
 * failed card is Givebutter's retry flow to handle, and a second email from us
 * would only confuse them.
 */
export async function sendPlanFailureEmail(params: {
  planId: string;
  donorName: string;
  donorEmail: string;
  amountCents: number;
  frequency: string | null;
  nextBillDate: string | null;
}): Promise<void> {
  const adminEmail = (await readEnvVar("ADMIN_EMAIL"))?.trim() || "info@purplefireflies.org";

  const lines = [
    `Plan ID: ${params.planId}`,
    `Donor: ${params.donorName || "Unknown"} <${params.donorEmail || "no email"}>`,
    `Amount: ${formatUsd(params.amountCents)}`,
    `Frequency: ${params.frequency || "unknown"}`,
    `Next bill date: ${params.nextBillDate || "unknown"}`,
  ];

  const text = `A recurring Sponsor a Pet Program plan failed in Givebutter.

${lines.join("\n")}

Givebutter retries failed plans on its own schedule. Check the plan in the Givebutter dashboard if it keeps failing.

Purple Fireflies`;

  await sendEmail({
    to: adminEmail,
    subject: `Givebutter plan failed - ${params.donorName || params.planId}`,
    text,
  });
}

export async function sendPetApplicationAdminEmail(params: {
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  applicantAddress?: string | null;
  petName: string;
  species: string;
  breed?: string | null;
  ageText?: string | null;
  sex?: string | null;
  story: string;
  needs?: string | null;
  availability?: string | null;
}): Promise<void> {
  const adminEmail = (await readEnvVar("ADMIN_EMAIL"))?.trim() || "info@purplefireflies.org";
  const lines = [
    `Applicant: ${params.applicantName} <${params.applicantEmail}>`,
    `Phone: ${params.applicantPhone}`,
    params.applicantAddress ? `Address: ${params.applicantAddress}` : null,
    `Pet: ${params.petName}`,
    `Species: ${params.species}`,
    params.breed ? `Breed: ${params.breed}` : null,
    params.ageText ? `Age: ${params.ageText}` : null,
    params.sex ? `Sex: ${params.sex}` : null,
    params.needs ? `Needs: ${params.needs}` : null,
    params.availability ? `Availability: ${params.availability}` : null,
    "",
    "Story:",
    params.story,
  ].filter((l) => l !== null) as string[];
  const text = `A new Sponsor a Pet application was submitted.\n\n${lines.join("\n")}\n\nReview it in the admin panel under Community Pets -> Applications.\n\nPurple Fireflies`;
  await sendEmail({ to: adminEmail, subject: `New Sponsor a Pet application: ${params.petName}`, text });
}

export async function sendPetApplicationConfirmationEmail(params: {
  to: string;
  applicantName: string;
  petName: string;
}): Promise<void> {
  const text = `Hi ${params.applicantName},

Thank you for submitting ${params.petName} to the Sponsor a Pet Program. We have received your application and our team will follow up with you.

Nothing is published without your written consent.

Take care,
Purple Fireflies`;
  await sendEmail({ to: params.to, subject: `We received your Sponsor a Pet application for ${params.petName}`, text });
}

export async function sendVolunteerInterestConfirmationEmail(params: {
  to: string;
  name: string;
  interests: string[];
}): Promise<void> {
  const interestList = params.interests
    .map((value) => interestLabel(value as InterestValue))
    .map((label) => `- ${label}`)
    .join("\n");
  const text = `Hi ${params.name},

Thank you for raising your hand to help Purple Fireflies. We received your interest in:

${interestList}

A real person on our team reads every note. We will reach out soon with a concrete next step: a training date, a shift you can claim, or just a conversation about where you fit best.

If you need us sooner, reply to this email or call (740) 819-4003.

With gratitude,
Purple Fireflies`;
  await sendEmail({ to: params.to, subject: "We got your note about getting involved", text });
}

function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format((Number.isFinite(cents) ? cents : 0) / 100);
}

async function getNewsletterFrom(): Promise<string> {
  for (const name of [
    "NEWSLETTER_FROM",
    "NEWSLETTER_EMAIL_FROM",
    "NEWSLETTER_FROM_EMAIL",
    "NEWSLETTER_FROM_ADDRESS",
  ]) {
    const value = (await readEnvVar(name))?.trim();
    if (value) return value;
  }
  return "PF Admin <admin@purplefireflies.org>";
}

export async function sendNewsletterConfirmation(email: string, name: string | null, confirmToken: string): Promise<void> {
  const link = `${getSiteUrl()}/newsletters/confirm?token=${confirmToken}`;
  const subject = "Confirm your Purple Fireflies newsletter subscription";
  const text = `Hi${name ? " " + name : ""},

Thanks for subscribing to the Purple Fireflies newsletter. Please confirm your email address by clicking the link below:

${link}

If you didn't request this, you can ignore this email.

Take care,
Purple Fireflies`;
  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;font-family:Arial,sans-serif;background-color:#f9fafb;">
  <div style="max-width:560px;margin:20px auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
    <div style="background-color:#6b21a8;padding:16px 24px;">
      <h1 style="margin:0;color:#ffffff;font-size:18px;font-weight:600;">Confirm your subscription</h1>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 12px;font-size:14px;color:#374151;">Hi${name ? " " + name : ""},</p>
      <p style="margin:0 0 16px;font-size:14px;color:#374151;">Thanks for subscribing to the Purple Fireflies newsletter. Please confirm your email address by clicking the button below.</p>
      <p style="text-align:center;margin:24px 0;">
        <a href="${link}" style="display:inline-block;background-color:#7C3AED;color:#ffffff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">Confirm subscription</a>
      </p>
      <p style="margin:0;font-size:12px;color:#6b7280;">If you didn't request this, you can ignore this email.</p>
    </div>
  </div>
</body>
</html>`;
  await sendEmail({ to: email, subject, text, html, from: await getNewsletterFrom() });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildNewsletterHtml(subject: string, htmlBody: string, unsubLink: string): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;font-family:Arial,sans-serif;background-color:#f9fafb;">
  <div style="max-width:640px;margin:20px auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
    <div style="background-color:#6b21a8;padding:16px 24px;">
      <h1 style="margin:0;color:#ffffff;font-size:18px;font-weight:600;">${escapeHtml(subject)}</h1>
    </div>
    <div style="padding:24px;font-size:14px;color:#374151;line-height:1.6;">
      ${htmlBody}
    </div>
    <div style="padding:16px 24px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;">
      <p style="margin:0;">You are receiving this because you subscribed to the Purple Fireflies newsletter.</p>
      <p style="margin:4px 0 0;"><a href="${unsubLink}" style="color:#7C3AED;">Unsubscribe</a></p>
    </div>
  </div>
</body>
</html>`;
}

function buildNewsletterText(subject: string, htmlBody: string, unsubLink: string): string {
  const plain = htmlBody
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
  return `${subject}\n\n${plain}\n\nUnsubscribe: ${unsubLink}`;
}

function prepareNewsletterBody(htmlBody: string): string {
  return absolutizeHtmlUrls(normalizeQuillLists(htmlBody), getSiteUrl());
}

export async function sendNewsletterIssue(params: {
  to: string;
  subject: string;
  htmlBody: string;
  unsubscribeToken: string;
  attachment?: EmailAttachment;
}): Promise<void> {
  const siteUrl = getSiteUrl();
  const unsubLink = `${siteUrl}/newsletters/unsubscribe?token=${params.unsubscribeToken}`;
  const body = prepareNewsletterBody(params.htmlBody);
  const html = buildNewsletterHtml(params.subject, body, unsubLink);
  const text = buildNewsletterText(params.subject, body, unsubLink);
  await sendEmail({
    to: params.to,
    subject: params.subject,
    text,
    html,
    from: await getNewsletterFrom(),
    attachments: params.attachment ? [params.attachment] : undefined,
  });
}

export async function sendNewsletterIssuesBatch(
  items: Array<{
    to: string;
    subject: string;
    htmlBody: string;
    unsubscribeToken: string;
    attachment?: EmailAttachment;
  }>,
): Promise<{ sentCount: number; errors: string[]; failedEmails: string[] }> {
  const errors: string[] = [];
  if (items.length === 0) return { sentCount: 0, errors, failedEmails: [] };

  const apiKey = await readEnvVar("EMAIL_API_KEY");
  const from = await getNewsletterFrom();
  const apiUrl = (await readEnvVar("EMAIL_API_URL")) || "https://api.resend.com/emails";
  const batchUrl = apiUrl.replace(/\/+$/, "").replace(/\/emails$/, "") + "/emails/batch";

  if (!apiKey || !from) {
    console.log("[EMAIL STUB] Would send newsletter batch:", items.length);
    return { sentCount: items.length, errors, failedEmails: [] };
  }

  const siteUrl = getSiteUrl();
  const payloads = items.map((item) => {
    const unsubLink = `${siteUrl}/newsletters/unsubscribe?token=${item.unsubscribeToken}`;
    const body = prepareNewsletterBody(item.htmlBody);
    return {
      from,
      to: item.to,
      subject: item.subject,
      text: buildNewsletterText(item.subject, body, unsubLink),
      html: buildNewsletterHtml(item.subject, body, unsubLink),
      ...(item.attachment ? { attachments: [item.attachment] } : {}),
    };
  });

  // Resend's batch endpoint does not support attachments, so send issues with
  // an attachment one email at a time. Sequential sends keep memory bounded
  // when the Base64 attachment is large.
  if (items.some((item) => item.attachment)) {
    let sentCount = 0;
    const failedEmails: string[] = [];
    for (const payload of payloads) {
      let attempt = 0;
      let done = false;
      while (!done) {
        try {
          const response = await fetch(apiUrl, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          });
          if (response.ok) {
            sentCount += 1;
            done = true;
          } else {
            const errorText = await response.text();
            if (response.status === 429 && attempt < 2) {
              attempt += 1;
              await sleep(1000 * attempt);
              continue;
            }
            errors.push(`Send to ${payload.to} failed (${response.status}): ${errorText}`);
            failedEmails.push(payload.to);
            done = true;
          }
        } catch (err) {
          errors.push(
            `Send to ${payload.to} error: ${err instanceof Error ? err.message : String(err)}`,
          );
          failedEmails.push(payload.to);
          done = true;
        }
      }
    }
    return { sentCount, errors, failedEmails };
  }

  const chunkSize = 100;
  let sentCount = 0;
  const failedEmails: string[] = [];

  for (let i = 0; i < payloads.length; i += chunkSize) {
    const chunk = payloads.slice(i, i + chunkSize);
    let done = false;
    for (let attempt = 0; attempt < 3 && !done; attempt++) {
      try {
        const response = await fetch(batchUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(chunk),
        });

        if (response.ok) {
          let count = chunk.length;
          try {
            const data = (await response.json()) as { data?: unknown[] };
            if (Array.isArray(data?.data)) count = data.data.length;
          } catch {
            // keep chunk length
          }
          sentCount += count;
          done = true;
        } else {
          const errorText = await response.text();
          if (response.status === 429 && attempt < 2) {
            await sleep(1000 * (attempt + 1));
            continue;
          }
          errors.push(`Batch ${Math.floor(i / chunkSize) + 1} failed (${response.status}): ${errorText}`);
          failedEmails.push(...chunk.map((p) => p.to));
          done = true;
        }
      } catch (err) {
        errors.push(
          `Batch ${Math.floor(i / chunkSize) + 1} error: ${err instanceof Error ? err.message : String(err)}`,
        );
        failedEmails.push(...chunk.map((p) => p.to));
        done = true;
      }
    }
    if (!done) {
      errors.push(`Batch ${Math.floor(i / chunkSize) + 1} failed: max retries exceeded`);
      failedEmails.push(...chunk.map((p) => p.to));
    }
  }

  return { sentCount, errors, failedEmails };
}

export async function sendDonationPledgeConfirmation(params: {
  to: string;
  name: string;
  weekTitle: string | null;
  dropoffLocation: string | null;
  dropoffHours: string | null;
  lines: { item_name: string; quantity: number; unit: string }[];
}): Promise<void> {
  const linesText = params.lines.map((l) => `- ${l.quantity} ${l.unit} of ${l.item_name}`).join("\n");
  const subject = `Thank you for your donation pledge — ${params.weekTitle || "Winter Food Drive"}`;
  const text = `Hi ${params.name},

Thank you for pledging to support the Winter Food Drive!

Your pledge:
${linesText}

Please see the donation page for drop-off details.

Take care,
Purple Fireflies`;
  await sendEmail({ to: params.to, subject, text });
}

export async function sendDonationCoordinatorNotification(params: {
  donorName: string;
  donorEmail: string;
  donorPhone: string;
  weekTitle: string | null;
  lines: { item_name: string; quantity: number; unit: string }[];
}): Promise<void> {
  const adminEmail = (await (await import("@/app/lib/env")).readEnvVar("ADMIN_EMAIL"))?.trim() || "info@purplefireflies.org";
  const linesText = params.lines.map((l) => `- ${l.quantity} ${l.unit} of ${l.item_name}`).join("\n");
  const subject = `New donation pledge — ${params.donorName}`;
  const text = `New donation pledge received.

Donor: ${params.donorName}
Email: ${params.donorEmail}
Phone: ${params.donorPhone}
Week: ${params.weekTitle || "Winter Food Drive"}

Pledge:
${linesText}`;
  await sendEmail({ to: adminEmail, subject, text });
}

export async function sendVolunteerMealConfirmation(params: {
  to: string;
  name: string;
  date: string;
  role: string;
  isGroup: boolean;
  groupName?: string | null;
  headcount: number;
  arrivalTime?: string | null;
  location?: string | null;
  tempPassword?: string | null;
}): Promise<void> {
  const formatted = new Date(params.date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const roleLabel = params.role.charAt(0).toUpperCase() + params.role.slice(1);
  const arrivalDetails = formatArrivalDetails({
    arrival_time: params.arrivalTime,
    location: params.location,
  }) || "Please see the volunteer page for arrival details.";
  const subject = `Winter Food Drive Kitchen Volunteer — ${formatted}`;
  const text = `Hi ${params.name},

Thank you for signing up to volunteer in the kitchen for the Winter Food Drive!

Your assignment:
Date: ${formatted}
Role: ${roleLabel}
${params.isGroup ? `Group: ${params.groupName || ""}\nEstimated headcount: ${params.headcount}\n` : `Headcount: ${params.headcount}\n`}

Arrival details: ${arrivalDetails}

${params.tempPassword ? `A volunteer account has been created for you. Your temporary password is: ${params.tempPassword}\nLog in at /volunteer to view or cancel your signup.\n\n` : `You can view or cancel your signup at /volunteer.\n\n`}Take care,
Purple Fireflies`;
  await sendEmail({ to: params.to, subject, text });
}

export async function sendVolunteerMealCoordinatorNotification(params: {
  volunteerName: string;
  volunteerEmail: string;
  volunteerPhone: string;
  date: string;
  role: string;
  isGroup: boolean;
  groupName?: string | null;
  headcount: number;
  arrivalTime?: string | null;
  location?: string | null;
}): Promise<void> {
  const coordinatorEmail = (await readEnvVar("WINTER_MEALS_COORDINATOR_EMAIL"))?.trim()
    || (await readEnvVar("ADMIN_EMAIL"))?.trim()
    || "info@purplefireflies.org";
  const formatted = new Date(params.date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const roleLabel = params.role.charAt(0).toUpperCase() + params.role.slice(1);
  const arrivalDetails = formatArrivalDetails({
    arrival_time: params.arrivalTime,
    location: params.location,
  }) || "Please see the volunteer page for arrival details.";
  const subject = `New kitchen volunteer signup — ${params.volunteerName}`;
  const text = `New kitchen volunteer signup received.

Volunteer: ${params.volunteerName}
Email: ${params.volunteerEmail}
Phone: ${params.volunteerPhone}
Date: ${formatted}
Role: ${roleLabel}
Arrival details: ${arrivalDetails}
${params.isGroup ? `Group: ${params.groupName || ""}\nHeadcount: ${params.headcount}\n` : `Individual (headcount ${params.headcount})\n`}`;
  await sendEmail({ to: coordinatorEmail, subject, text });
}
