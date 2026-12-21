"use client";

import { useState, useActionState, useMemo, useRef, useEffect } from "react";
import type { Newsletter } from "@/app/lib/definitions";
import {
  createNewsletterAction,
  updateNewsletterAction,
  deleteNewsletterAction,
  sendNewsletterAction,
  sendNewsletterToEmailsAction,
  sendTestNewsletterAction,
  type NewsletterActionState,
} from "@/app/actions/newsletter";
import { DataTable } from "./components/DataTable";
import { Modal } from "./components/Modal";
import { formatDate } from "./lib/utils";
import QuillEditor from "./components/QuillEditor";
import { normalizeQuillLists } from "@/app/lib/html";
import { createColumnHelper, type ColumnDef } from "@tanstack/react-table";

const columnHelper = createColumnHelper<Newsletter>();

export default function NewslettersTable({
  initialNewsletters,
  canSend,
  canEdit,
  confirmedSubscriberCount,
}: {
  initialNewsletters: Newsletter[];
  canSend: boolean;
  canEdit: boolean;
  confirmedSubscriberCount?: number;
}) {
  const [newsletters, setNewsletters] = useState(initialNewsletters);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Newsletter | null>(null);
  const [actionMessage, setActionMessage] = useState<{ text: string; success: boolean } | null>(null);
  const [sendPending, setSendPending] = useState(false);
  const [sendDialogOpen, setSendDialogOpen] = useState(false);
  const [sendTarget, setSendTarget] = useState<{ id: number; alreadySent: boolean } | null>(null);
  const [sendSegments, setSendSegments] = useState({ all: true, recipient: false, volunteer: false });
  const [resendDialogOpen, setResendDialogOpen] = useState(false);
  const [resendTarget, setResendTarget] = useState<number | null>(null);
  const [resendText, setResendText] = useState("");
  const [resendPending, setResendPending] = useState(false);
  const testEmailRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const hiddenBodyRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const removeAttachmentRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const html = normalizeQuillLists(editing?.body || "");
    if (hiddenBodyRef.current) hiddenBodyRef.current.value = html;
  }, [editing, modalOpen]);

  function syncBody() {
    // No-op: the hidden field is kept in sync by QuillEditor's onChange.
  }



  const [createState, createAction, createPending] = useActionState<NewsletterActionState, FormData>(
    async (prev, formData) => {
      const result = await createNewsletterAction(prev, formData);
      if (result?.newsletters) {
        setNewsletters(result.newsletters);
        setModalOpen(false);
        setActionMessage({ text: result.message || "", success: true });
      }
      return result;
    },
    undefined,
  );

  const [updateState, updateAction, updatePending] = useActionState<NewsletterActionState, FormData>(
    async (prev, formData) => {
      const result = await updateNewsletterAction(prev, formData);
      if (result?.newsletters) {
        setNewsletters(result.newsletters);
        setModalOpen(false);
        setActionMessage({ text: result.message || "", success: true });
      }
      return result;
    },
    undefined,
  );

  const [, deleteAction, deletePending] = useActionState<NewsletterActionState, FormData>(
    async (prev, formData) => {
      const result = await deleteNewsletterAction(prev, formData);
      if (result?.newsletters) {
        setNewsletters(result.newsletters);
        setActionMessage({ text: result.message || "", success: true });
      } else if (result?.message) {
        setActionMessage({ text: result.message, success: false });
      }
      return result;
    },
    undefined,
  );

  const formState = editing ? updateState : createState;
  const formPending = editing ? updatePending : createPending;
  const formAction = editing ? updateAction : createAction;

  function openSendDialog(id: number, alreadySent: boolean) {
    setSendTarget({ id, alreadySent });
    setSendSegments({ all: true, recipient: false, volunteer: false });
    setSendDialogOpen(true);
  }

  function closeSendDialog() {
    setSendDialogOpen(false);
    setSendTarget(null);
  }

  function toggleSendSegment(key: "all" | "recipient" | "volunteer") {
    setSendSegments((prev) => {
      if (key === "all") {
        const nextAll = !prev.all;
        return { all: nextAll, recipient: nextAll ? false : prev.recipient, volunteer: nextAll ? false : prev.volunteer };
      }
      const next = { ...prev, [key]: !prev[key] };
      if (next.recipient || next.volunteer) next.all = false;
      if (!next.recipient && !next.volunteer && !next.all) next.all = true;
      return next;
    });
  }

  function sendSegmentLabel(segs: typeof sendSegments): string {
    if (segs.all) return "all confirmed subscribers";
    const parts: string[] = [];
    if (segs.recipient) parts.push("recipients");
    if (segs.volunteer) parts.push("volunteers");
    return parts.join(" and ") || "all confirmed subscribers";
  }

  async function confirmSend() {
    if (!sendTarget) return;
    const tags = sendSegments.all
      ? []
      : (["recipient", "volunteer"] as const).filter((k) => sendSegments[k]);
    const label = sendSegmentLabel(sendSegments);
    const confirmMsg = sendTarget.alreadySent
      ? `This newsletter was already marked as sent. Send it again to ${label}?`
      : `Send this newsletter to ${label}?`;
    if (!confirm(confirmMsg)) return;
    setSendDialogOpen(false);
    setSendPending(true);
    const result = await sendNewsletterAction(sendTarget.id, [...tags]);
    setActionMessage({ text: result.message, success: result.success });
    setSendPending(false);
    setSendTarget(null);
    // refresh list
    window.location.reload();
  }

  async function confirmResend() {
    if (resendTarget === null) return;
    const emails = resendText.split(/[\\n,;]+/).map((e) => e.trim()).filter(Boolean);
    if (emails.length === 0) {
      setActionMessage({ text: "Paste at least one email address.", success: false });
      return;
    }
    if (!confirm(`Send this newsletter to ${emails.length} specific recipient(s)?`)) return;
    setResendDialogOpen(false);
    setResendPending(true);
    const result = await sendNewsletterToEmailsAction(resendTarget, emails);
    setActionMessage({ text: result.message, success: result.success });
    setResendPending(false);
    setResendTarget(null);
    setResendText("");
    window.location.reload();
  }

  async function handleTest(id: number, email: string, body?: string) {
    const formData = new FormData();
    formData.append("id", String(id));
    formData.append("toEmail", email);
    formData.append("body", body ?? "");
    const file = attachmentInputRef.current?.files?.[0];
    if (file) formData.append("attachment", file);
    if (removeAttachmentRef.current?.checked) formData.append("remove_attachment", "on");
    const result = await sendTestNewsletterAction(formData);
    setActionMessage({ text: result.message, success: result.success });
  }


  const columns = useMemo(() => [
    columnHelper.accessor((row) => row.title, {
      id: "title",
      header: "Title",
      cell: (info) => <span className="text-foreground font-medium">{info.getValue()}</span>,
    }),
    columnHelper.accessor((row) => row.slug, {
      id: "slug",
      header: "Slug",
      cell: (info) => <span className="text-text-secondary">{info.getValue()}</span>,
    }),
    columnHelper.accessor((row) => row.status, {
      id: "status",
      header: "Status",
      cell: (info) => <span className="text-text-secondary capitalize">{info.getValue()}</span>,
    }),
    columnHelper.accessor((row) => row.published_at, {
      id: "published_at",
      header: "Published",
      cell: (info) => <span className="text-text-secondary">{info.getValue() ? formatDate(info.getValue()!) : "—"}</span>,
    }),
    columnHelper.accessor((row) => row.recipient_count, {
      id: "recipient_count",
      header: "Recipients",
      cell: (info) => <span className="text-text-secondary">{info.getValue()}</span>,
    }),
    columnHelper.display({
      id: "actions",
      header: "Actions",
      cell: (info) => {
        const nl = info.row.original;
        return (
          <div className="flex items-center gap-2 flex-wrap">
            {canEdit && (
              <button
                onClick={() => {
                  setEditing(nl);
                  setModalOpen(true);
                }}
                className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
              >
                Edit
              </button>
            )}
            {canSend && (
              <>
                <button
                  onClick={() => openSendDialog(nl.id, nl.status === "sent")}
                  disabled={sendPending}
                  className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-dark transition-colors disabled:opacity-50"
                >
                  {nl.status === "sent" ? "Resend" : "Send"}
                </button>
                <button
                  onClick={() => { setResendTarget(nl.id); setResendText(""); setResendDialogOpen(true); }}
                  disabled={resendPending}
                  className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors disabled:opacity-50"
                >
                  Resend to list
                </button>
              </>
            )}
            {null}
            {canEdit && (
              <form
                action={deleteAction}
                className="inline"
                onSubmit={(e) => {
                  if (!confirm(`Delete newsletter "${nl.title}"?`)) e.preventDefault();
                }}
              >
                <input type="hidden" name="id" value={nl.id} />
                <button
                  type="submit"
                  disabled={deletePending}
                  className="rounded-lg bg-red-100 px-3 py-1.5 text-xs font-medium text-red-800 transition-all hover:bg-red-200 disabled:opacity-50"
                >
                  Delete
                </button>
              </form>
            )}
          </div>
        );
      },
    }),
  ] as const, [deletePending, deleteAction, canEdit, canSend, sendPending]);

  const typedColumns = columns as unknown as ColumnDef<Newsletter, unknown>[];

  function handleCreate() {
    setEditing(null);
    setModalOpen(true);
  }

  function handleModalClose() {
    setModalOpen(false);
    setEditing(null);
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-foreground">Newsletters</h2>
        {canEdit && (
          <button
            onClick={handleCreate}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark"
          >
            New Newsletter
          </button>
        )}
      </div>

      <p className="text-text-secondary">Total: {newsletters.length}</p>

      <Modal open={modalOpen} onClose={handleModalClose} title={editing ? "Edit Newsletter" : "New Newsletter"}>
        <form action={formAction} className="space-y-4" onSubmit={() => syncBody()}>
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Title</label>
              <input
                name="title"
                type="text"
                required
                defaultValue={editing?.title || ""}
                className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
              {formState?.errors?.title && <p className="mt-1 text-sm text-red-500">{formState.errors.title[0]}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Slug</label>
              <input
                name="slug"
                type="text"
                defaultValue={editing?.slug || ""}
                placeholder="auto-generated from title"
                className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
              {formState?.errors?.slug && <p className="mt-1 text-sm text-red-500">{formState.errors.slug[0]}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Excerpt</label>
              <textarea
                name="excerpt"
                rows={2}
                defaultValue={editing?.excerpt || ""}
                className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Body (rich text)</label>
              <p className="mb-2 text-xs text-text-secondary">Use the toolbar to format text. Use the image button to upload an image to R2.</p>
              <QuillEditor
                key={editing?.id ?? "new"}
                defaultValue={editing?.body || ""}
                slug={editing?.slug || ""}
                onChange={(html) => {
                  if (hiddenBodyRef.current) hiddenBodyRef.current.value = html;
                }}
              />
              <input type="hidden" name="body" ref={hiddenBodyRef} defaultValue={editing?.body || ""} />
            </div>

            <div>
              <label htmlFor="attachment" className="block text-sm font-medium text-foreground mb-1">Attachment</label>
              <p className="mb-2 text-xs text-text-secondary">
                Optional file (PDF, document, etc.) up to 10 MB. It is attached to newsletter emails and offered as a download on the public issue page.
              </p>
              {editing?.attachment_key && (
                <div className="mb-2 flex items-center justify-between gap-3 rounded-lg border border-primary/10 px-3 py-2 text-xs">
                  <a
                    href={`/newsletter-images/${editing.attachment_key.split("/").map(encodeURIComponent).join("/")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate font-medium text-primary hover:underline"
                  >
                    {editing.attachment_name || "Current attachment"}
                  </a>
                  <label className="flex items-center gap-1.5 whitespace-nowrap text-text-secondary">
                    <input ref={removeAttachmentRef} type="checkbox" name="remove_attachment" className="h-4 w-4 rounded border-input" />
                    Remove
                  </label>
                </div>
              )}
              <input
                ref={attachmentInputRef}
                id="attachment"
                name="attachment"
                type="file"
                className="block w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-xs text-foreground file:mr-3 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-foreground"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Status</label>
              <select
                name="status"
                defaultValue={editing?.status || "draft"}
                className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </div>

          {formState?.message && !formState.success && (
            <p className="text-sm text-red-500">{formState.message}</p>
          )}

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {editing && canEdit && (
                <>
                  <input
                    type="email"
                    placeholder="test email"
                    ref={(el) => {
                      if (el) testEmailRefs.current[editing.id] = el;
                    }}
                    className="rounded border border-primary/10 px-2 py-1 text-xs w-40"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const email = testEmailRefs.current[editing.id]?.value?.trim() || "";
                      if (!email) return;
                      const body = hiddenBodyRef.current?.value || "";
                      handleTest(editing.id, email, body);
                    }}
                    className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
                  >
                    Test
                  </button>
                </>
              )}
            </div>
            <button
              type="submit"
              disabled={formPending}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
            >
              {formPending ? "Saving..." : editing ? "Save Changes" : "Create Newsletter"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={sendDialogOpen} onClose={closeSendDialog} title="Send Newsletter">
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">Choose the audience segment to send to:</p>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={sendSegments.all}
                onChange={() => toggleSendSegment("all")}
                className="rounded border-primary/20"
              />
              All confirmed subscribers (Subscribers){confirmedSubscriberCount !== undefined ? ` (${confirmedSubscriberCount})` : ""}
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={sendSegments.recipient}
                onChange={() => toggleSendSegment("recipient")}
                className="rounded border-primary/20"
              />
              Recipients
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={sendSegments.volunteer}
                onChange={() => toggleSendSegment("volunteer")}
                className="rounded border-primary/20"
              />
              Volunteers
            </label>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeSendDialog}
              className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmSend}
              disabled={sendPending}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-dark transition-colors disabled:opacity-50"
            >
              {sendPending ? "Sending..." : "Send"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={resendDialogOpen} onClose={() => setResendDialogOpen(false)} title="Resend to specific recipients">
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">
            Paste the email addresses to resend to (one per line, or comma/semicolon separated). Only confirmed subscribers will be sent.
          </p>
          <textarea
            value={resendText}
            onChange={(e) => setResendText(e.target.value)}
            rows={8}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            placeholder="email1@example.com\nemail2@example.com"
          />
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setResendDialogOpen(false)}
              className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmResend}
              disabled={resendPending}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-dark transition-colors disabled:opacity-50"
            >
              {resendPending ? "Sending..." : "Send"}
            </button>
          </div>
        </div>
      </Modal>

      {actionMessage && (
        <p className={`text-sm ${actionMessage.success ? "text-green-600" : "text-red-500"}`}>
          {actionMessage.text}
        </p>
      )}

      <DataTable
        data={newsletters}
        columns={typedColumns}
        enableSorting
        enableFiltering
        enablePagination
        enableGlobalFilter
        enableColumnPinning
        enableColumnResizing
        enableFacetedFilters
        initialColumnPinning={{ left: ["title"], right: ["actions"] }}
        pageSize={15}
      />
    </section>
  );
}