"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verifySession } from "@/app/lib/dal";
import {
  NewsletterSchema,
  NewsletterSubscriberSchema,
} from "@/app/lib/definitions";
import type { Newsletter, NewsletterSubscriber } from "@/app/lib/definitions";
import { normalizeQuillLists } from "@/app/lib/html";
import { readEnvVar } from "@/app/lib/env";
import {
  createNewsletter,
  updateNewsletter,
  deleteNewsletter,
  getNewsletters,
  getNewsletterById,
  getSubscriberByEmail,
  createSubscriber,
  resetSubscriberForResubscribe,
  getSubscriberByConfirmToken,
  updateSubscriberStatus,
  getSubscriberByUnsubscribeToken,
  getConfirmedSubscribers,
  markNewsletterSent,
  publishNewsletter,
} from "@/app/lib/db";
import {
  sendEmail,
  sendNewsletterConfirmation,
  sendNewsletterIssue,
  sendNewsletterIssuesBatch,
  type EmailAttachment,
} from "@/app/lib/email";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export type NewsletterActionState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
  newsletters?: Newsletter[];
} | undefined;

export type SubscribeState = {
  message?: string;
  success?: boolean;
  error?: string;
} | undefined;

function cleanOptional(value: string | undefined): string | null {
  if (value === undefined) return null;
  const s = value.trim();
  return s === "" ? null : s;
}

function toField(value: FormDataEntryValue | null): string {
  return value === null ? "" : String(value);
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const BLOCKED_ATTACHMENT_EXTENSIONS = new Set([
  "exe", "bat", "cmd", "com", "scr", "msi", "dll", "jar", "apk",
  "js", "mjs", "cjs", "jsx", "ts", "tsx", "html", "htm", "svg",
  "php", "sh", "ps1", "vbs",
]);

type UploadedAttachment = {
  key: string;
  name: string;
  type: string;
  size: number;
};

function getFormFile(formData: FormData, field: string): File | null {
  const value = formData.get(field);
  if (!value || typeof value !== "object" || !("arrayBuffer" in value)) return null;
  const file = value as File;
  return file.size > 0 ? file : null;
}

function attachmentDisplayName(name: string): string {
  return (name || "attachment").replace(/[\\/]/g, "_").trim().slice(0, 200) || "attachment";
}

function validateAttachment(file: File): string | null {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return "Attachment must be 10 MB or smaller.";
  }
  const displayName = attachmentDisplayName(file.name);
  const ext = displayName.includes(".") ? displayName.split(".").pop()!.toLowerCase() : "";
  if (BLOCKED_ATTACHMENT_EXTENSIONS.has(ext)) {
    return "That file type can't be attached.";
  }
  return null;
}

async function uploadNewsletterAttachment(file: File): Promise<UploadedAttachment> {
  const name = attachmentDisplayName(file.name);
  const safeName = name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "attachment";
  const contentType = file.type || "application/octet-stream";
  const key = `newsletters/attachments/${crypto.randomUUID()}-${safeName}`;

  const { env } = await getCloudflareContext({ async: true });
  await env.MEDIA_BUCKET.put(key, await file.arrayBuffer(), {
    httpMetadata: {
      contentType,
      contentDisposition: `attachment; filename="${safeName}"`,
    },
  });

  return { key, name, type: contentType, size: file.size };
}

async function deleteStoredAttachment(key: string | null | undefined): Promise<void> {
  if (!key) return;
  try {
    const { env } = await getCloudflareContext({ async: true });
    await env.MEDIA_BUCKET.delete(key);
  } catch (e) {
    console.error("deleteStoredAttachment error:", e);
  }
}

async function loadNewsletterAttachment(newsletter: Newsletter): Promise<EmailAttachment | null> {
  if (!newsletter.attachment_key) return null;
  const { env } = await getCloudflareContext({ async: true });
  const object = await env.MEDIA_BUCKET.get(newsletter.attachment_key);
  if (!object) return null;
  const bytes = await object.arrayBuffer();
  return {
    filename: newsletter.attachment_name || "attachment",
    content: Buffer.from(bytes).toString("base64"),
  };
}

const UpdateNewsletterSchema = NewsletterSchema.extend({
  id: z.coerce.number(),
});

export async function subscribeNewsletterAction(
  _prevState: SubscribeState,
  formData: FormData,
): Promise<SubscribeState> {
  try {
    const validated = NewsletterSubscriberSchema.safeParse({
      email: toField(formData.get("email")),
      name: toField(formData.get("name")),
      tags: toField(formData.get("tags")),
    });

    if (!validated.success) {
      return { success: false, error: validated.error.issues[0]?.message || "Invalid input." };
    }

    const { email, name, tags } = validated.data;
    const existing = await getSubscriberByEmail(email);

    const confirmToken = crypto.randomUUID();
    const unsubscribeToken = crypto.randomUUID();

    if (existing) {
      if (existing.status === "confirmed") {
        // Re-subscribing requires fresh double opt-in
        await resetSubscriberForResubscribe(existing.id, confirmToken);
        await sendNewsletterConfirmation(email, name || existing.name, confirmToken);
        return { success: true, message: "Please check your email to confirm your subscription." };
      }
      if (existing.status === "unsubscribed") {
        await resetSubscriberForResubscribe(existing.id, confirmToken);
        await sendNewsletterConfirmation(email, name || existing.name, confirmToken);
        return { success: true, message: "Please check your email to confirm your subscription." };
      }
      // pending: resend confirmation
      await resetSubscriberForResubscribe(existing.id, confirmToken);
      await sendNewsletterConfirmation(email, name || existing.name, confirmToken);
      return { success: true, message: "Please check your email to confirm your subscription." };
    }

    await createSubscriber({
      email,
      name: name || null,
      tags: tags || "",
      confirmToken,
      unsubscribeToken,
    });
    await sendNewsletterConfirmation(email, name || null, confirmToken);
    return { success: true, message: "Please check your email to confirm your subscription." };
  } catch (e) {
    console.error("subscribeNewsletterAction error:", e);
    return { success: false, error: "Failed to subscribe. Please try again." };
  }
}

export async function confirmSubscriptionAction(token: string): Promise<{ success: boolean; message: string }> {
  try {
    if (!token) return { success: false, message: "Missing confirmation token." };
    const subscriber = await getSubscriberByConfirmToken(token);
    if (!subscriber) return { success: false, message: "Invalid or expired confirmation link." };
    if (subscriber.status === "confirmed") {
      return { success: true, message: "Your subscription is already confirmed." };
    }
    await updateSubscriberStatus(subscriber.id, "confirmed");
    return { success: true, message: "Your subscription has been confirmed. Thank you!" };
  } catch (e) {
    console.error("confirmSubscriptionAction error:", e);
    return { success: false, message: "Failed to confirm subscription." };
  }
}

export async function unsubscribeAction(token: string): Promise<{ success: boolean; message: string }> {
  try {
    if (!token) return { success: false, message: "Missing unsubscribe token." };
    const subscriber = await getSubscriberByUnsubscribeToken(token);
    if (!subscriber) return { success: false, message: "Invalid unsubscribe link." };
    if (subscriber.status === "unsubscribed") {
      return { success: true, message: "You are already unsubscribed." };
    }
    await updateSubscriberStatus(subscriber.id, "unsubscribed");
    return { success: true, message: "You have been unsubscribed." };
  } catch (e) {
    console.error("unsubscribeAction error:", e);
    return { success: false, message: "Failed to unsubscribe." };
  }
}

export async function createNewsletterAction(
  _prevState: NewsletterActionState,
  formData: FormData,
): Promise<NewsletterActionState> {
  try {
    const session = await verifySession();
    if (session.role !== "admin" && session.role !== "content_editor") {
      return { success: false, message: "Unauthorized." };
    }

    const title = toField(formData.get("title"));
    const slugInput = toField(formData.get("slug"));
    const slug = slugInput || slugify(title);

    const validated = NewsletterSchema.safeParse({
      title,
      slug,
      body: toField(formData.get("body")),
      excerpt: toField(formData.get("excerpt")),
      status: toField(formData.get("status")) || "draft",
    });

    if (!validated.success) {
      return { success: false, errors: validated.error.flatten().fieldErrors };
    }

    const { title: t, slug: s, body, excerpt, status } = validated.data;

    const attachmentFile = getFormFile(formData, "attachment");
    let uploaded: UploadedAttachment | null = null;
    if (attachmentFile) {
      const attachmentError = validateAttachment(attachmentFile);
      if (attachmentError) return { success: false, message: attachmentError };
      uploaded = await uploadNewsletterAttachment(attachmentFile);
    }

    try {
      await createNewsletter({
        title: t,
        slug: s,
        body: normalizeQuillLists(body || ""),
        excerpt: cleanOptional(excerpt),
        status,
        publishedAt: status === "published" ? new Date().toISOString() : null,
        authorUserId: session.userId,
        attachmentKey: uploaded?.key ?? null,
        attachmentName: uploaded?.name ?? null,
        attachmentType: uploaded?.type ?? null,
        attachmentSize: uploaded?.size ?? null,
      });
    } catch (e) {
      await deleteStoredAttachment(uploaded?.key);
      throw e;
    }

    const newsletters = await getNewsletters();
    revalidatePath("/admin/newsletters");
    revalidatePath("/newsletters");
    revalidatePath("/news");
    revalidatePath("/");
    return { success: true, message: `Newsletter "${t}" created.`, newsletters };
  } catch (e) {
    console.error("createNewsletterAction error:", e);
    return { success: false, message: "Failed to create newsletter." };
  }
}

export async function updateNewsletterAction(
  _prevState: NewsletterActionState,
  formData: FormData,
): Promise<NewsletterActionState> {
  try {
    const session = await verifySession();
    if (session.role !== "admin" && session.role !== "content_editor") {
      return { success: false, message: "Unauthorized." };
    }

    const id = formData.get("id");
    const title = toField(formData.get("title"));
    const slugInput = toField(formData.get("slug"));
    const slug = slugInput || slugify(title);

    const validated = UpdateNewsletterSchema.safeParse({
      id,
      title,
      slug,
      body: toField(formData.get("body")),
      excerpt: toField(formData.get("excerpt")),
      status: toField(formData.get("status")) || "draft",
    });

    if (!validated.success) {
      return { success: false, errors: validated.error.flatten().fieldErrors };
    }

    const { id: nid, title: t, slug: s, body, excerpt, status } = validated.data;

    const existing = await getNewsletterById(nid);
    const oldSlug = existing?.slug ?? null;
    const oldAttachmentKey = existing?.attachment_key ?? null;

    const attachmentFile = getFormFile(formData, "attachment");
    const removeAttachment = formData.get("remove_attachment") === "on";
    let uploaded: UploadedAttachment | null = null;
    if (attachmentFile) {
      const attachmentError = validateAttachment(attachmentFile);
      if (attachmentError) return { success: false, message: attachmentError };
      uploaded = await uploadNewsletterAttachment(attachmentFile);
    }

    const nextAttachment: UploadedAttachment = uploaded ?? (
      removeAttachment
        ? { key: "", name: "", type: "", size: 0 }
        : {
            key: existing?.attachment_key ?? "",
            name: existing?.attachment_name ?? "",
            type: existing?.attachment_type ?? "",
            size: existing?.attachment_size ?? 0,
          }
    );
    const attachmentKey = removeAttachment && !uploaded ? null : nextAttachment.key || null;

    try {
      await updateNewsletter(nid, {
        title: t,
        slug: s,
        body: normalizeQuillLists(body || ""),
        excerpt: cleanOptional(excerpt),
        status,
        publishedAt: status === "published" ? new Date().toISOString() : null,
        attachmentKey,
        attachmentName: attachmentKey ? nextAttachment.name || null : null,
        attachmentType: attachmentKey ? nextAttachment.type || null : null,
        attachmentSize: attachmentKey ? nextAttachment.size ?? null : null,
      });
    } catch (e) {
      await deleteStoredAttachment(uploaded?.key);
      throw e;
    }

    if (oldAttachmentKey && oldAttachmentKey !== attachmentKey) {
      await deleteStoredAttachment(oldAttachmentKey);
    }

    const newsletters = await getNewsletters();
    revalidatePath("/admin/newsletters");
    revalidatePath("/newsletters");
    revalidatePath(`/newsletters/${s}`);
    if (oldSlug && oldSlug !== s) {
      revalidatePath(`/newsletters/${oldSlug}`);
    }
    revalidatePath("/news");
    revalidatePath("/");
    return { success: true, message: `Newsletter "${t}" updated.`, newsletters };
  } catch (e) {
    console.error("updateNewsletterAction error:", e);
    return { success: false, message: "Failed to update newsletter." };
  }
}

export async function deleteNewsletterAction(
  _prevState: NewsletterActionState,
  formData: FormData,
): Promise<NewsletterActionState> {
  try {
    const session = await verifySession();
    if (session.role !== "admin" && session.role !== "content_editor") {
      return { success: false, message: "Unauthorized." };
    }

    const id = Number(formData.get("id"));
    if (!id) return { success: false, message: "Invalid newsletter ID." };

    const existing = await getNewsletterById(id);
    await deleteNewsletter(id);
    if (existing?.attachment_key) {
      await deleteStoredAttachment(existing.attachment_key);
    }

    const newsletters = await getNewsletters();
    revalidatePath("/admin/newsletters");
    revalidatePath("/newsletters");
    revalidatePath("/news");
    revalidatePath("/");
    return { success: true, message: "Newsletter deleted.", newsletters };
  } catch (e) {
    console.error("deleteNewsletterAction error:", e);
    return { success: false, message: "Failed to delete newsletter." };
  }
}

export async function sendNewsletterAction(
  id: number,
  tags: string[],
): Promise<{ success: boolean; message: string; count?: number }> {
  try {
    const session = await verifySession();
    if (session.role !== "admin") {
      return { success: false, message: "Only admins can send newsletters." };
    }

    const newsletter = await getNewsletterById(id);
    if (!newsletter) return { success: false, message: "Newsletter not found." };

    const attachment = await loadNewsletterAttachment(newsletter);
    if (newsletter.attachment_key && !attachment) {
      return { success: false, message: "Newsletter attachment is missing from storage." };
    }

    const recipients = await getConfirmedSubscribers(tags && tags.length ? tags : undefined);
    if (recipients.length === 0) {
      return { success: false, message: "No confirmed subscribers match the selected segment." };
    }

    const emails = recipients.map((r) => ({
      to: r.email,
      subject: newsletter.title,
      htmlBody: normalizeQuillLists(newsletter.body || ""),
      unsubscribeToken: r.unsubscribe_token,
      attachment: attachment ?? undefined,
    }));

    const { sentCount, errors } = await sendNewsletterIssuesBatch(emails);
    for (const err of errors) {
      console.error("Newsletter batch error:", err);
    }

    if (sentCount === 0) {
      return { success: false, message: "Failed to send newsletter: no emails were delivered." };
    }

    await markNewsletterSent(id, sentCount);
    // also publish if not published
    if (newsletter.status === "draft") {
      await publishNewsletter(id);
    }

    revalidatePath("/admin/newsletters");
    revalidatePath("/newsletters");
    revalidatePath("/news");
    revalidatePath("/");
    return { success: true, message: `Sent to ${sentCount} of ${recipients.length} subscriber(s).`, count: sentCount };
  } catch (e) {
    console.error("sendNewsletterAction error:", e);
    return { success: false, message: "Failed to send newsletter." };
  }
}

export async function sendTestNewsletterAction(
  formData: FormData,
): Promise<{ success: boolean; message: string }> {
  try {
    const session = await verifySession();
    if (session.role !== "admin" && session.role !== "content_editor") {
      return { success: false, message: "Unauthorized." };
    }
    const id = Number(formData.get("id"));
    const toEmail = toField(formData.get("toEmail")).trim();
    const body = toField(formData.get("body"));
    if (!id) return { success: false, message: "Invalid newsletter ID." };
    if (!toEmail) return { success: false, message: "Enter a test email address." };

    const newsletter = await getNewsletterById(id);
    if (!newsletter) return { success: false, message: "Newsletter not found." };

    let attachment: EmailAttachment | null;
    const attachmentFile = getFormFile(formData, "attachment");
    if (attachmentFile) {
      const attachmentError = validateAttachment(attachmentFile);
      if (attachmentError) return { success: false, message: attachmentError };
      attachment = {
        filename: attachmentDisplayName(attachmentFile.name),
        content: Buffer.from(await attachmentFile.arrayBuffer()).toString("base64"),
      };
    } else if (formData.get("remove_attachment") === "on") {
      attachment = null;
    } else {
      attachment = await loadNewsletterAttachment(newsletter);
      if (newsletter.attachment_key && !attachment) {
        return { success: false, message: "Newsletter attachment is missing from storage." };
      }
    }

    const htmlBody = body.trim() !== "" ? normalizeQuillLists(body) : normalizeQuillLists(newsletter.body || "");
    const fakeToken = crypto.randomUUID();
    await sendNewsletterIssue({
      to: toEmail,
      subject: `[TEST] ${newsletter.title}`,
      htmlBody,
      unsubscribeToken: fakeToken,
      attachment: attachment ?? undefined,
    });
    return { success: true, message: `Test sent to ${toEmail}.` };
  } catch (e) {
    console.error("sendTestNewsletterAction error:", e);
    return { success: false, message: "Failed to send test." };
  }
}

export async function uploadNewsletterImageAction(
  formData: FormData,
): Promise<{ success: boolean; url?: string; message?: string }> {
  try {
    const session = await verifySession();
    if (session.role !== "admin" && session.role !== "content_editor") {
      return { success: false, message: "Unauthorized." };
    }
    const file = formData.get("file") as File | null;
    if (!file) return { success: false, message: "No file provided." };

    const slugRaw = (formData.get("slug") as string | null) || "";
    const slug = slugRaw.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");

    const { env } = await getCloudflareContext({ async: true });
    const bucket = env.MEDIA_BUCKET;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const folder = slug ? `newsletters/${slug}` : "newsletters/drafts";
    const key = `${folder}/${crypto.randomUUID()}-${safeName}`;
    const arrayBuffer = await file.arrayBuffer();
    await bucket.put(key, arrayBuffer, {
      httpMetadata: { contentType: file.type || "application/octet-stream" },
    });
    return { success: true, url: `/newsletter-images/${key}` };
  } catch (e) {
    console.error("uploadNewsletterImageAction error:", e);
    return { success: false, message: "Failed to upload image." };
  }
}


export async function sendNewsletterToEmailsAction(
  id: number,
  emails: string[],
): Promise<{ success: boolean; message: string; count?: number }> {
  try {
    const session = await verifySession();
    if (session.role !== "admin") {
      return { success: false, message: "Only admins can send newsletters." };
    }

    const newsletter = await getNewsletterById(id);
    if (!newsletter) return { success: false, message: "Newsletter not found." };

    const attachment = await loadNewsletterAttachment(newsletter);
    if (newsletter.attachment_key && !attachment) {
      return { success: false, message: "Newsletter attachment is missing from storage." };
    }

    const normalizedEmails = emails.map((e) => e.trim().toLowerCase()).filter(Boolean);
    if (normalizedEmails.length === 0) {
      return { success: false, message: "No recipient emails provided." };
    }

    const recipients: { email: string; unsubscribe_token: string }[] = [];
    for (const email of normalizedEmails) {
      const sub = await getSubscriberByEmail(email);
      if (sub && sub.status === "confirmed") {
        recipients.push({ email: sub.email, unsubscribe_token: sub.unsubscribe_token });
      } else {
        console.warn("Skipping non-confirmed/unknown recipient:", email);
      }
    }

    if (recipients.length === 0) {
      return { success: false, message: "None of the provided emails are confirmed subscribers." };
    }

    const items = recipients.map((r) => ({
      to: r.email,
      subject: newsletter.title,
      htmlBody: normalizeQuillLists(newsletter.body || ""),
      unsubscribeToken: r.unsubscribe_token,
      attachment: attachment ?? undefined,
    }));

    const { sentCount, errors, failedEmails } = await sendNewsletterIssuesBatch(items);
    for (const err of errors) {
      console.error("Newsletter batch error:", err);
    }

    // Best-effort audit email
    try {
      const adminEmail = (await readEnvVar("ADMIN_EMAIL"))?.trim() || "info@purplefireflies.org";
      const failedList = failedEmails.length > 0 ? failedEmails.join("\n") : "(none)";
      await sendEmail({
        to: adminEmail,
        subject: `[Newsletter resend report] ${newsletter.title}`,
        text:
          `Newsletter resend outcome\n\n` +
          `Newsletter: ${newsletter.title} (id ${id})\n` +
          `Requested: ${normalizedEmails.length}\n` +
          `Sent: ${sentCount}\n` +
          `Failed: ${failedEmails.length}\n\n` +
          `Failed recipient emails:\n${failedList}\n\n` +
          (errors.length ? `Errors:\n${errors.join("\n")}\n` : ""),
      });
    } catch (reportErr) {
      console.error("Failed to send newsletter resend report email:", reportErr);
    }

    if (sentCount === 0) {
      return { success: false, message: "Failed to send: no emails were delivered." };
    }
    return {
      success: true,
      message: `Sent to ${sentCount} of ${recipients.length} recipient(s).`,
      count: sentCount,
    };
  } catch (e) {
    console.error("sendNewsletterToEmailsAction error:", e);
    return { success: false, message: "Failed to send newsletter." };
  }
}
