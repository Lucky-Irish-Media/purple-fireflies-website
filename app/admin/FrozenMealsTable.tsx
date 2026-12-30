"use client";

import { useMemo, useState, useTransition, useActionState } from "react";
import { useRouter } from "next/navigation";
import { createColumnHelper, type ColumnDef, filterFns } from "@tanstack/react-table";
import type { FrozenServiceWeekWithCount, FrozenMealRequestWithDetails } from "@/app/lib/definitions";
import { DataTable } from "./components/DataTable";
import { Modal } from "./components/Modal";
import {
  formatDate,
  formatPhone,
  formatDateTime,
  getDeliveryDayBadge,
  getDeliveryDateStatusBadge,
  getFrozenRequestStatusBadge,
  requesterFilterFn,
} from "./lib/utils";
import { formatFrozenWindow } from "@/app/lib/delivery-day";
import {
  saveFrozenWeekAction,
  toggleFrozenWeekOpenAction,
  deleteFrozenWeekAction,
  createFrozenRequestAction,
  updateFrozenRequestAction,
  duplicateFrozenRequestAction,
  deleteFrozenRequestAction,
  assignFrozenMealRequestAction,
  cancelFrozenMealRequestAction,
  type FrozenMealActionState,
} from "@/app/actions/admin-frozen-meals";

const STATE_OPTIONS = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"
];

const inputClass = "w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary";

function getUpcomingMonday(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = day === 1 ? 7 : (8 - day) % 7;
  d.setDate(d.getDate() + diff);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function RequesterFilter({ column }: { column: any }) {
  return (
    <input
      type="text"
      placeholder="Filter name, email..."
      value={(column.getFilterValue() as string) || ""}
      onChange={(e) => {
        e.stopPropagation();
        column.setFilterValue(e.target.value);
      }}
      onClick={(e) => e.stopPropagation()}
      className="w-full rounded border border-primary/10 bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
    />
  );
}

function RequestStatusFilter({ column }: { column: any }) {
  const value = column.getFilterValue() as string | undefined;
  return (
    <select
      value={value || ""}
      onChange={(e) => {
        e.stopPropagation();
        column.setFilterValue(e.target.value || undefined);
      }}
      className="w-full rounded border border-primary/10 bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
    >
      <option value="">All</option>
      <option value="pending">Pending</option>
      <option value="scheduled">Scheduled</option>
      <option value="cancelled">Cancelled</option>
    </select>
  );
}

function FrozenWeekFormModal({
  week,
  onClose,
  onSaved,
}: {
  week: FrozenServiceWeekWithCount | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [state, action, pending] = useActionState<FrozenMealActionState, FormData>(
    async (prev, formData) => {
      const result = await saveFrozenWeekAction(prev, formData);
      if (result?.success) onSaved(result.message || "Saved.");
      return result;
    },
    undefined,
  );

  return (
    <form action={action} className="space-y-4">
      {week && <input type="hidden" name="id" value={week.id} />}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="fw-weekStart" className="block text-sm font-medium text-foreground mb-1">Week Start (Monday)</label>
          <input
            id="fw-weekStart"
            name="weekStart"
            type="date"
            required
            defaultValue={week?.week_start || getUpcomingMonday()}
            className={inputClass}
          />
          <p className="mt-1 text-xs text-text-secondary">Shown as the Monday-Sunday date range.</p>
          {state?.errors?.weekStart && <p className="mt-1 text-sm text-red-500">{state.errors.weekStart[0]}</p>}
        </div>
        <div>
          <label htmlFor="fw-capacity" className="block text-sm font-medium text-foreground mb-1">Capacity (plates)</label>
          <input
            id="fw-capacity"
            name="capacity"
            type="number"
            min={1}
            required
            defaultValue={week?.capacity ?? 100}
            className={inputClass}
          />
          {state?.errors?.capacity && <p className="mt-1 text-sm text-red-500">{state.errors.capacity[0]}</p>}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
        <input
          type="checkbox"
          name="isOpen"
          value="true"
          defaultChecked={week ? week.is_open === 1 : true}
          className="h-4 w-4 rounded border-primary/30 text-primary focus:ring-primary"
        />
        Open for public frozen meal requests
      </label>
      {state?.message && !state?.success && (
        <p className="text-sm text-red-500" role="alert">{state.message}</p>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-primary/10 px-4 py-2 text-sm text-foreground hover:bg-primary/5"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
        >
          {pending ? "Saving..." : week ? "Save Changes" : "Add Week"}
        </button>
      </div>
    </form>
  );
}

function ParticipantFields({ state }: { state: FrozenMealActionState }) {
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="fr-name" className="block text-sm font-medium text-foreground mb-1">Name</label>
          <input id="fr-name" name="name" type="text" required className={inputClass} />
          {state?.errors?.name && <p className="mt-1 text-sm text-red-500">{state.errors.name[0]}</p>}
        </div>
        <div>
          <label htmlFor="fr-email" className="block text-sm font-medium text-foreground mb-1">Email</label>
          <input id="fr-email" name="email" type="email" required className={inputClass} />
          {state?.errors?.email && <p className="mt-1 text-sm text-red-500">{state.errors.email[0]}</p>}
        </div>
        <div>
          <label htmlFor="fr-phone" className="block text-sm font-medium text-foreground mb-1">Phone</label>
          <input id="fr-phone" name="phone" type="text" required className={inputClass} />
          {state?.errors?.phone && <p className="mt-1 text-sm text-red-500">{state.errors.phone[0]}</p>}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="fr-address1" className="block text-sm font-medium text-foreground mb-1">Address Line 1</label>
          <input id="fr-address1" name="address1" type="text" required className={inputClass} />
          {state?.errors?.address1 && <p className="mt-1 text-sm text-red-500">{state.errors.address1[0]}</p>}
        </div>
        <div>
          <label htmlFor="fr-address2" className="block text-sm font-medium text-foreground mb-1">Address Line 2</label>
          <input id="fr-address2" name="address2" type="text" className={inputClass} />
          {state?.errors?.address2 && <p className="mt-1 text-sm text-red-500">{state.errors.address2[0]}</p>}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div>
          <label htmlFor="fr-city" className="block text-sm font-medium text-foreground mb-1">City</label>
          <input id="fr-city" name="city" type="text" required className={inputClass} />
          {state?.errors?.city && <p className="mt-1 text-sm text-red-500">{state.errors.city[0]}</p>}
        </div>
        <div>
          <label htmlFor="fr-state" className="block text-sm font-medium text-foreground mb-1">State</label>
          <select id="fr-state" name="state" required defaultValue="OH" className={inputClass}>
            <option value="">Select</option>
            {STATE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          {state?.errors?.state && <p className="mt-1 text-sm text-red-500">{state.errors.state[0]}</p>}
        </div>
        <div>
          <label htmlFor="fr-zipCode" className="block text-sm font-medium text-foreground mb-1">ZIP Code</label>
          <input id="fr-zipCode" name="zipCode" type="text" required className={inputClass} />
          {state?.errors?.zipCode && <p className="mt-1 text-sm text-red-500">{state.errors.zipCode[0]}</p>}
        </div>
        <div>
          <label htmlFor="fr-contactMethod" className="block text-sm font-medium text-foreground mb-1">Contact Method</label>
          <select id="fr-contactMethod" name="contactMethod" required defaultValue="call" className={inputClass}>
            <option value="call">Call</option>
            <option value="text">Text</option>
            <option value="email">Email</option>
          </select>
          {state?.errors?.contactMethod && <p className="mt-1 text-sm text-red-500">{state.errors.contactMethod[0]}</p>}
        </div>
      </div>
      <div>
        <label htmlFor="fr-internalNotes" className="block text-sm font-medium text-foreground mb-1">Internal Notes</label>
        <input id="fr-internalNotes" name="internalNotes" type="text" className={inputClass} />
      </div>
    </>
  );
}

function AddRequestFormModal({
  weeks,
  onClose,
  onSaved,
}: {
  weeks: FrozenServiceWeekWithCount[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [state, action, pending] = useActionState<FrozenMealActionState, FormData>(
    async (prev, formData) => {
      const result = await createFrozenRequestAction(prev, formData);
      if (result?.success) onSaved(result.message || "Added.");
      return result;
    },
    undefined,
  );
  const defaultWeekId = weeks.find((w) => w.is_open === 1)?.id ?? weeks[0]?.id;

  return (
    <form action={action} className="space-y-4">
      <ParticipantFields state={state} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="fr-weekId" className="block text-sm font-medium text-foreground mb-1">Frozen Week</label>
          <select id="fr-weekId" name="weekId" required defaultValue={defaultWeekId} className={inputClass}>
            {weeks.map((week) => (
              <option key={week.id} value={week.id}>
                {week.label}
              </option>
            ))}
          </select>
          {state?.errors?.weekId && <p className="mt-1 text-sm text-red-500">{state.errors.weekId[0]}</p>}
        </div>
        <div>
          <label htmlFor="fr-plateQuantity" className="block text-sm font-medium text-foreground mb-1">Plates (1-10)</label>
          <input
            id="fr-plateQuantity"
            name="plateQuantity"
            type="number"
            min={1}
            max={10}
            required
            defaultValue={1}
            className={inputClass}
          />
          {state?.errors?.plateQuantity && <p className="mt-1 text-sm text-red-500">{state.errors.plateQuantity[0]}</p>}
        </div>
      </div>
      <div>
        <label htmlFor="fr-comments" className="block text-sm font-medium text-foreground mb-1">Comments</label>
        <textarea id="fr-comments" name="comments" rows={2} className={inputClass} />
        {state?.errors?.comments && <p className="mt-1 text-sm text-red-500">{state.errors.comments[0]}</p>}
      </div>
      {state?.message && !state?.success && (
        <p className="text-sm text-red-500" role="alert">{state.message}</p>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-primary/10 px-4 py-2 text-sm text-foreground hover:bg-primary/5"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending || weeks.length === 0}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
        >
          {pending ? "Adding..." : "Add Request"}
        </button>
      </div>
    </form>
  );
}

function EditRequestFormModal({
  request,
  weeks,
  onClose,
  onSaved,
}: {
  request: FrozenMealRequestWithDetails;
  weeks: FrozenServiceWeekWithCount[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [state, action, pending] = useActionState<FrozenMealActionState, FormData>(
    async (prev, formData) => {
      const result = await updateFrozenRequestAction(prev, formData);
      if (result?.success) onSaved(result.message || "Updated.");
      return result;
    },
    undefined,
  );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={request.id} />
      <p className="text-sm text-text-secondary">
        Editing frozen request for <strong className="text-foreground">{request.participant_name}</strong>
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="fr-edit-weekId" className="block text-sm font-medium text-foreground mb-1">Frozen Week</label>
          <select id="fr-edit-weekId" name="weekId" required defaultValue={request.week_id} className={inputClass}>
            {weeks.map((week) => (
              <option key={week.id} value={week.id}>
                {week.label}
              </option>
            ))}
          </select>
          {state?.errors?.weekId && <p className="mt-1 text-sm text-red-500">{state.errors.weekId[0]}</p>}
        </div>
        <div>
          <label htmlFor="fr-edit-plateQuantity" className="block text-sm font-medium text-foreground mb-1">Plates (1-10)</label>
          <input
            id="fr-edit-plateQuantity"
            name="plateQuantity"
            type="number"
            min={1}
            max={10}
            required
            defaultValue={request.plate_quantity}
            className={inputClass}
          />
          {state?.errors?.plateQuantity && <p className="mt-1 text-sm text-red-500">{state.errors.plateQuantity[0]}</p>}
        </div>
      </div>
      <div>
        <label htmlFor="fr-edit-comments" className="block text-sm font-medium text-foreground mb-1">Comments</label>
        <textarea id="fr-edit-comments" name="comments" rows={2} defaultValue={request.comments || ""} className={inputClass} />
        {state?.errors?.comments && <p className="mt-1 text-sm text-red-500">{state.errors.comments[0]}</p>}
      </div>
      {state?.message && !state?.success && (
        <p className="text-sm text-red-500" role="alert">{state.message}</p>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-primary/10 px-4 py-2 text-sm text-foreground hover:bg-primary/5"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
        >
          {pending ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </form>
  );
}

function DuplicateRequestFormModal({
  request,
  weeks,
  onClose,
  onSaved,
}: {
  request: FrozenMealRequestWithDetails;
  weeks: FrozenServiceWeekWithCount[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [state, action, pending] = useActionState<FrozenMealActionState, FormData>(
    async (prev, formData) => {
      const result = await duplicateFrozenRequestAction(prev, formData);
      if (result?.success) onSaved(result.message || "Duplicated.");
      return result;
    },
    undefined,
  );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={request.id} />
      <p className="text-sm text-text-secondary">
        Duplicate the frozen request for <strong className="text-foreground">{request.participant_name}</strong> ({request.plate_quantity} plate{request.plate_quantity === 1 ? "" : "s"}) to a new week.
      </p>
      <div>
        <label htmlFor="fr-dup-weekId" className="block text-sm font-medium text-foreground mb-1">New Frozen Week</label>
        <select id="fr-dup-weekId" name="weekId" required defaultValue="" className={inputClass}>
          <option value="" disabled>Select a week</option>
          {weeks.map((week) => (
            <option key={week.id} value={week.id}>
              {week.label}
            </option>
          ))}
        </select>
        {state?.errors?.weekId && <p className="mt-1 text-sm text-red-500">{state.errors.weekId[0]}</p>}
      </div>
      {state?.message && !state?.success && (
        <p className="text-sm text-red-500" role="alert">{state.message}</p>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-primary/10 px-4 py-2 text-sm text-foreground hover:bg-primary/5"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending || weeks.length === 0}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
        >
          {pending ? "Duplicating..." : "Duplicate Request"}
        </button>
      </div>
    </form>
  );
}

function AssignDateModal({
  request,
  onClose,
  onSaved,
}: {
  request: FrozenMealRequestWithDetails;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [state, action, pending] = useActionState<FrozenMealActionState, FormData>(
    async (prev, formData) => {
      const result = await assignFrozenMealRequestAction(prev, formData);
      if (result?.success) onSaved(result.message || "Assigned.");
      return result;
    },
    undefined,
  );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={request.id} />
      <p className="text-sm text-text-secondary">
        Assign a delivery date for <strong className="text-foreground">{request.participant_name}</strong> ({request.plate_quantity} frozen plate{request.plate_quantity === 1 ? "" : "s"}, {request.week_label}). Assigning creates a frozen meal signup and sends the confirmation email.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="fr-deliveryDate" className="block text-sm font-medium text-foreground mb-1">Delivery Date</label>
          <input id="fr-deliveryDate" name="deliveryDate" type="date" required className={inputClass} />
          {state?.errors?.deliveryDate && <p className="mt-1 text-sm text-red-500">{state.errors.deliveryDate[0]}</p>}
        </div>
        <div>
          <label htmlFor="fr-deliveryWindow" className="block text-sm font-medium text-foreground mb-1">Delivery Window</label>
          <select id="fr-deliveryWindow" name="deliveryWindow" required defaultValue="" className={inputClass}>
            <option value="" disabled>Select a window</option>
            <option value="morning">Morning</option>
            <option value="afternoon">Afternoon</option>
          </select>
          {state?.errors?.deliveryWindow && <p className="mt-1 text-sm text-red-500">{state.errors.deliveryWindow[0]}</p>}
        </div>
      </div>
      {state?.message && !state?.success && (
        <p className="text-sm text-red-500" role="alert">{state.message}</p>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-primary/10 px-4 py-2 text-sm text-foreground hover:bg-primary/5"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
        >
          {pending ? "Assigning..." : "Assign Delivery Date"}
        </button>
      </div>
    </form>
  );
}

const weekColumnHelper = createColumnHelper<FrozenServiceWeekWithCount>();
const requestColumnHelper = createColumnHelper<FrozenMealRequestWithDetails>();

export default function FrozenMealsTable({
  initialWeeks,
  initialRequests,
}: {
  initialWeeks: FrozenServiceWeekWithCount[];
  initialRequests: FrozenMealRequestWithDetails[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [actionMessage, setActionMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [weekModalOpen, setWeekModalOpen] = useState(false);
  const [editingWeek, setEditingWeek] = useState<FrozenServiceWeekWithCount | null>(null);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState<FrozenMealRequestWithDetails | null>(null);
  const [duplicatingRequest, setDuplicatingRequest] = useState<FrozenMealRequestWithDetails | null>(null);
  const [assigningRequest, setAssigningRequest] = useState<FrozenMealRequestWithDetails | null>(null);

  function handleToggleWeek(week: FrozenServiceWeekWithCount) {
    startTransition(async () => {
      const result = await toggleFrozenWeekOpenAction(week.id, week.is_open !== 1);
      setActionMessage({ text: result.message, ok: result.success });
      if (result.success) router.refresh();
    });
  }

  function handleDeleteWeek(week: FrozenServiceWeekWithCount) {
    if (!confirm(`Delete frozen meal week "${week.label}"?`)) return;
    startTransition(async () => {
      const result = await deleteFrozenWeekAction(week.id);
      setActionMessage({ text: result.message, ok: result.success });
      if (result.success) router.refresh();
    });
  }

  function handleDeleteRequest(request: FrozenMealRequestWithDetails) {
    if (!confirm(`Delete the pending frozen meal request for ${request.participant_name}?`)) return;
    startTransition(async () => {
      const result = await deleteFrozenRequestAction(request.id);
      setActionMessage({ text: result.message, ok: result.success });
      if (result.success) router.refresh();
    });
  }

  function handleCancelRequest(request: FrozenMealRequestWithDetails) {
    if (!confirm(`Cancel the scheduled frozen meal request for ${request.participant_name}? This will delete the linked meal signup.`)) return;
    startTransition(async () => {
      const result = await cancelFrozenMealRequestAction(request.id);
      setActionMessage({ text: result.message, ok: result.success });
      if (result.success) router.refresh();
    });
  }

  const weekColumns = useMemo<ColumnDef<FrozenServiceWeekWithCount, unknown>[]>(() => [
    weekColumnHelper.accessor("label", {
      header: "Week",
      cell: (info) => <span className="text-foreground font-medium">{info.getValue()}</span>,
    }),
    weekColumnHelper.display({
      id: "plates",
      header: "Plates",
      cell: (info) => {
        const week = info.row.original;
        const over = week.plates_requested > week.capacity;
        return (
          <span className={`text-sm font-medium ${over ? "text-red-600" : "text-foreground"}`}>
            {week.plates_requested} / {week.capacity}
          </span>
        );
      },
    }),
    weekColumnHelper.display({
      id: "partner",
      header: "Partner",
      cell: (info) => (
        <span className="text-text-secondary text-sm">{info.row.original.partner_plates}</span>
      ),
    }),
    weekColumnHelper.display({
      id: "status",
      header: "Status",
      cell: (info) => getDeliveryDateStatusBadge(info.row.original.is_open !== 1),
    }),
    weekColumnHelper.display({
      id: "actions",
      header: "Actions",
      enableHiding: false,
      enableColumnFilter: false,
      cell: (info) => {
        const week = info.row.original;
        return (
          <div className="flex gap-2">
            <button
              onClick={() => {
                setEditingWeek(week);
                setWeekModalOpen(true);
              }}
              className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
            >
              Edit
            </button>
            <button
              onClick={() => handleToggleWeek(week)}
              disabled={isPending}
              className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors disabled:opacity-50"
            >
              {week.is_open === 1 ? "Close" : "Open"}
            </button>
            <button
              onClick={() => handleDeleteWeek(week)}
              disabled={isPending}
              className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
            >
              Delete
            </button>
          </div>
        );
      },
    }),
  ] as ColumnDef<FrozenServiceWeekWithCount, unknown>[], [isPending]);

  const requestColumns = useMemo<ColumnDef<FrozenMealRequestWithDetails, unknown>[]>(() => [
    requestColumnHelper.display({
      id: "requester",
      header: "Requester",
      filterFn: requesterFilterFn,
      meta: { filterComponent: RequesterFilter },
      cell: (info) => {
        const r = info.row.original;
        return (
          <div className="space-y-0.5 max-w-[220px]">
            <div className="text-foreground font-medium text-sm">{r.participant_name}</div>
            <div className="text-text-secondary text-xs truncate">{r.participant_email}</div>
            <div className="text-text-secondary text-xs">{formatPhone(r.participant_phone)}</div>
            <div className="text-text-secondary text-xs truncate">
              {r.participant_address1}
              {r.participant_address2 && `, ${r.participant_address2}`}
              {`, ${r.participant_city}, ${r.participant_state} ${r.participant_zip_code}`}
            </div>
          </div>
        );
      },
    }),
    requestColumnHelper.accessor((row) => row.week_label, {
      id: "week",
      header: "Week",
      filterFn: filterFns.equals,
      cell: (info) => (
        <div className="space-y-0.5">
          <div className="text-foreground font-medium text-sm">{info.getValue()}</div>
          <div className="text-text-secondary text-xs">Week of {formatDate(info.row.original.week_start)}</div>
        </div>
      ),
    }),
    requestColumnHelper.display({
      id: "plates",
      header: "Plates",
      enableColumnFilter: false,
      cell: (info) => {
        const qty = info.row.original.plate_quantity;
        return <span className="text-foreground font-medium">{qty} plate{qty === 1 ? "" : "s"}</span>;
      },
    }),
    requestColumnHelper.accessor((row) => row.status, {
      id: "status",
      header: "Status",
      filterFn: filterFns.equals,
      meta: { filterComponent: RequestStatusFilter },
      cell: (info) => getFrozenRequestStatusBadge(info.getValue()),
    }),
    requestColumnHelper.display({
      id: "assigned",
      header: "Assigned Delivery",
      enableColumnFilter: false,
      cell: (info) => {
        const request = info.row.original;
        if (request.status === "scheduled" && request.delivery_date) {
          return (
            <div className="space-y-0.5">
              <div className="text-text-secondary text-sm">{formatDate(request.delivery_date)}</div>
              <div className="text-xs">
                {request.delivery_day && getDeliveryDayBadge(request.delivery_day)}
                {request.delivery_window && (
                  <span className="ml-1 text-text-secondary">{formatFrozenWindow(request.delivery_window)}</span>
                )}
              </div>
            </div>
          );
        }
        if (request.status === "pending") {
          return <span className="text-text-secondary text-sm">Pending</span>;
        }
        return <span className="text-text-secondary">—</span>;
      },
    }),
    requestColumnHelper.display({
      id: "comments",
      header: "Comments",
      enableColumnFilter: false,
      cell: (info) => {
        const value = info.row.original.comments;
        if (!value) return <span className="text-text-secondary">—</span>;
        return (
          <button
            onClick={(e) => {
              e.stopPropagation();
              info.row.toggleExpanded();
            }}
            className="text-left w-full cursor-pointer"
          >
            {info.row.getIsExpanded() ? (
              <span className="text-text-secondary whitespace-pre-wrap max-w-md">{value}</span>
            ) : (
              <span className="text-text-secondary max-w-xs truncate block">{value} <span className="text-xs text-text-secondary/50">▶</span></span>
            )}
          </button>
        );
      },
    }),
    requestColumnHelper.accessor((row) => row.created_at, {
      id: "created_at",
      header: "Created",
      cell: (info) => <span className="text-text-secondary">{formatDateTime(info.getValue())}</span>,
    }),
    requestColumnHelper.display({
      id: "actions",
      header: "Actions",
      enableHiding: false,
      enableColumnFilter: false,
      cell: (info) => {
        const request = info.row.original;
        const duplicateButton = (
          <button
            onClick={() => setDuplicatingRequest(request)}
            className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
          >
            Duplicate
          </button>
        );
        if (request.status === "pending") {
          return (
            <div className="flex gap-2">
              <button
                onClick={() => setEditingRequest(request)}
                className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
              >
                Edit
              </button>
              {duplicateButton}
              <button
                onClick={() => setAssigningRequest(request)}
                className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
              >
                Assign Date
              </button>
              <button
                onClick={() => handleDeleteRequest(request)}
                disabled={isPending}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          );
        }
        if (request.status === "scheduled") {
          return (
            <div className="flex gap-2">
              {duplicateButton}
              <button
                onClick={() => handleCancelRequest(request)}
                disabled={isPending}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          );
        }
        return duplicateButton;
      },
    }),
  ] as ColumnDef<FrozenMealRequestWithDetails, unknown>[], [isPending]);

  return (
    <section className="space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Frozen Meals</h2>
          <p className="text-sm text-text-secondary mt-1">
            Holiday frozen meal requests stay pending until an admin assigns a delivery date. Public requests stop at each week&apos;s capacity; admin-created requests can exceed it.
          </p>
        </div>
        <button
          onClick={() => setRequestModalOpen(true)}
          disabled={initialWeeks.length === 0}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
        >
          Add Frozen Request
        </button>
      </div>

      {actionMessage && (
        <div className={`rounded-lg p-3 text-sm ${actionMessage.ok ? "bg-blue-50 text-blue-700" : "bg-red-50 text-red-600"}`} role="alert">
          {actionMessage.text}
        </div>
      )}

      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Frozen Service Weeks</h3>
            <p className="text-sm text-text-secondary">Closed weeks are hidden from the public signup form. Weeks with existing requests cannot be deleted; close them instead.</p>
          </div>
          <button
            onClick={() => {
              setEditingWeek(null);
              setWeekModalOpen(true);
            }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark"
          >
            Add Week
          </button>
        </div>
        <DataTable
          columns={weekColumns}
          data={initialWeeks}
          enableFiltering={false}
          enablePagination={false}
          enableGlobalFilter={false}
          enableColumnPinning
          initialColumnPinning={{ left: ["label"], right: ["actions"] }}
          initialSorting={[{ id: "label", desc: false }]}
        />
      </div>

      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-foreground">Frozen Meal Requests</h3>
          <p className="text-sm text-text-secondary">Assigning a date creates a frozen meal signup and sends the confirmation email. Choose the morning or afternoon window so the matching drivers appear in Meal Signups.</p>
        </div>
        <DataTable
          columns={requestColumns}
          data={initialRequests}
          enableSorting
          enableFiltering
          enablePagination
          enableExpanding
          enableColumnVisibility
          enableGlobalFilter
          enableColumnPinning
          enableColumnResizing
          enableFacetedFilters
          initialColumnPinning={{ left: ["requester"], right: ["actions"] }}
          initialSorting={[{ id: "created_at", desc: true }]}
          pageSize={15}
          storageKey="frozen-meals-column-visibility"
        />
      </div>

      {weekModalOpen && (
        <Modal
          open={true}
          onClose={() => {
            setWeekModalOpen(false);
            setEditingWeek(null);
          }}
          title={editingWeek ? "Edit Frozen Meal Week" : "Add Frozen Meal Week"}
        >
          <FrozenWeekFormModal
            key={editingWeek?.id ?? "new"}
            week={editingWeek}
            onClose={() => {
              setWeekModalOpen(false);
              setEditingWeek(null);
            }}
            onSaved={(message) => {
              setWeekModalOpen(false);
              setEditingWeek(null);
              setActionMessage({ text: message, ok: true });
              router.refresh();
            }}
          />
        </Modal>
      )}

      {requestModalOpen && (
        <Modal open={true} onClose={() => setRequestModalOpen(false)} title="Add Frozen Meal Request">
          <AddRequestFormModal
            weeks={initialWeeks}
            onClose={() => setRequestModalOpen(false)}
            onSaved={(message) => {
              setRequestModalOpen(false);
              setActionMessage({ text: message, ok: true });
              router.refresh();
            }}
          />
        </Modal>
      )}

      {editingRequest && (
        <Modal open={true} onClose={() => setEditingRequest(null)} title="Edit Frozen Meal Request">
          <EditRequestFormModal
            key={editingRequest.id}
            request={editingRequest}
            weeks={initialWeeks}
            onClose={() => setEditingRequest(null)}
            onSaved={(message) => {
              setEditingRequest(null);
              setActionMessage({ text: message, ok: true });
              router.refresh();
            }}
          />
        </Modal>
      )}

      {duplicatingRequest && (
        <Modal open={true} onClose={() => setDuplicatingRequest(null)} title="Duplicate Frozen Meal Request">
          <DuplicateRequestFormModal
            key={duplicatingRequest.id}
            request={duplicatingRequest}
            weeks={initialWeeks}
            onClose={() => setDuplicatingRequest(null)}
            onSaved={(message) => {
              setDuplicatingRequest(null);
              setActionMessage({ text: message, ok: true });
              router.refresh();
            }}
          />
        </Modal>
      )}

      {assigningRequest && (
        <Modal open={true} onClose={() => setAssigningRequest(null)} title="Assign Delivery Date">
          <AssignDateModal
            key={assigningRequest.id}
            request={assigningRequest}
            onClose={() => setAssigningRequest(null)}
            onSaved={(message) => {
              setAssigningRequest(null);
              setActionMessage({ text: message, ok: true });
              router.refresh();
            }}
          />
        </Modal>
      )}
    </section>
  );
}
