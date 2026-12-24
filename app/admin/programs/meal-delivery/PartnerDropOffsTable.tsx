"use client";

import { useMemo, useState, useTransition, useActionState } from "react";
import { useRouter } from "next/navigation";
import { createColumnHelper, type ColumnDef } from "@tanstack/react-table";
import type {
  FrozenServiceWeekWithCount,
  PartnerLocation,
  PartnerDropoffWithDetails,
} from "@/app/lib/definitions";
import { DataTable } from "../../components/DataTable";
import { Modal } from "../../components/Modal";
import { formatDate, formatPhone } from "../../lib/utils";
import {
  savePartnerLocationAction,
  deletePartnerLocationAction,
  savePartnerDropoffAction,
  deletePartnerDropoffAction,
  duplicatePartnerDropoffAction,
  type PartnerDropOffActionState,
} from "@/app/actions/admin-partner-drop-offs";

const STATE_OPTIONS = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"
];

const inputClass = "w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary";

function addDaysIso(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function FieldError({ message }: { message?: string[] }) {
  if (!message?.[0]) return null;
  return <p className="mt-1 text-sm text-red-500">{message[0]}</p>;
}

function CapacityWarningModal({
  open,
  message,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  message: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} title="Capacity Warning">
      <div className="space-y-4">
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-4">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <div>
              <p className="text-sm font-medium text-amber-800">{message}</p>
              <p className="mt-1 text-sm text-amber-700">
                Only proceed if you have approval to exceed the frozen week capacity.
              </p>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-primary/10 px-4 py-2 text-sm font-medium text-foreground hover:bg-primary/5 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-amber-700"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function LocationFormModal({
  location,
  onClose,
  onSaved,
}: {
  location: PartnerLocation | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [state, action, pending] = useActionState<PartnerDropOffActionState, FormData>(
    async (prev, formData) => {
      const result = await savePartnerLocationAction(prev, formData);
      if (result?.success) onSaved(result.message || "Saved.");
      return result;
    },
    undefined,
  );

  return (
    <form action={action} className="space-y-4">
      {location && <input type="hidden" name="id" value={location.id} />}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="pl-name" className="block text-sm font-medium text-foreground mb-1">Name</label>
          <input id="pl-name" name="name" type="text" required defaultValue={location?.name || ""} className={inputClass} />
          <FieldError message={state?.errors?.name} />
        </div>
        <div>
          <label htmlFor="pl-address1" className="block text-sm font-medium text-foreground mb-1">Address Line 1</label>
          <input id="pl-address1" name="address1" type="text" required defaultValue={location?.address1 || ""} className={inputClass} />
          <FieldError message={state?.errors?.address1} />
        </div>
      </div>
      <div>
        <label htmlFor="pl-address2" className="block text-sm font-medium text-foreground mb-1">Address Line 2</label>
        <input id="pl-address2" name="address2" type="text" defaultValue={location?.address2 || ""} className={inputClass} />
        <FieldError message={state?.errors?.address2} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div>
          <label htmlFor="pl-city" className="block text-sm font-medium text-foreground mb-1">City</label>
          <input id="pl-city" name="city" type="text" required defaultValue={location?.city || ""} className={inputClass} />
          <FieldError message={state?.errors?.city} />
        </div>
        <div>
          <label htmlFor="pl-state" className="block text-sm font-medium text-foreground mb-1">State</label>
          <select id="pl-state" name="state" required defaultValue={location?.state || "OH"} className={inputClass}>
            <option value="">Select</option>
            {STATE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <FieldError message={state?.errors?.state} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="pl-zipCode" className="block text-sm font-medium text-foreground mb-1">ZIP Code</label>
          <input id="pl-zipCode" name="zipCode" type="text" required defaultValue={location?.zip_code || ""} className={inputClass} />
          <FieldError message={state?.errors?.zipCode} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="pl-contactName" className="block text-sm font-medium text-foreground mb-1">Contact Name</label>
          <input id="pl-contactName" name="contactName" type="text" defaultValue={location?.contact_name || ""} className={inputClass} />
          <FieldError message={state?.errors?.contactName} />
        </div>
        <div>
          <label htmlFor="pl-contactPhone" className="block text-sm font-medium text-foreground mb-1">Contact Phone</label>
          <input id="pl-contactPhone" name="contactPhone" type="tel" defaultValue={location?.contact_phone || ""} className={inputClass} />
          <FieldError message={state?.errors?.contactPhone} />
        </div>
        <div>
          <label htmlFor="pl-contactEmail" className="block text-sm font-medium text-foreground mb-1">Contact Email</label>
          <input id="pl-contactEmail" name="contactEmail" type="email" defaultValue={location?.contact_email || ""} className={inputClass} />
          <FieldError message={state?.errors?.contactEmail} />
        </div>
      </div>
      <div>
        <label htmlFor="pl-notes" className="block text-sm font-medium text-foreground mb-1">Notes</label>
        <textarea id="pl-notes" name="notes" rows={2} defaultValue={location?.notes || ""} className={inputClass} />
        <FieldError message={state?.errors?.notes} />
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
          {pending ? "Saving..." : location ? "Save Changes" : "Add Location"}
        </button>
      </div>
    </form>
  );
}

function DropoffFormModal({
  dropoff,
  locations,
  weeks,
  onClose,
  onSaved,
}: {
  dropoff: PartnerDropoffWithDetails | null;
  locations: PartnerLocation[];
  weeks: FrozenServiceWeekWithCount[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const initialWeekId = String(dropoff?.frozen_week_id ?? weeks[0]?.id ?? "");
  const [selectedWeekId, setSelectedWeekId] = useState(initialWeekId);
  const [dropoffDate, setDropoffDate] = useState(dropoff?.dropoff_date ?? weeks[0]?.week_start ?? "");
  const [warning, setWarning] = useState<{
    open: boolean;
    message: string;
    formData: FormData | null;
  }>({ open: false, message: "", formData: null });

  const [state, action, pending] = useActionState<PartnerDropOffActionState, FormData>(
    async (prev, formData) => {
      const result = await savePartnerDropoffAction(prev, formData);
      if (result?.capacityWarning) {
        setWarning({
          open: true,
          message: `Saving this drop-off would put ${result.weekLabel} at ${result.projectedTotal}/${result.weekCapacity} plates, over its capacity.`,
          formData,
        });
        return prev;
      }
      if (result?.success) onSaved(result.message || "Saved.");
      return result;
    },
    undefined,
  );

  const selectedWeek = weeks.find((w) => String(w.id) === selectedWeekId);

  function handleWeekChange(value: string) {
    setSelectedWeekId(value);
    const nextWeek = weeks.find((w) => String(w.id) === value);
    if (!nextWeek) return;
    const min = nextWeek.week_start;
    const max = addDaysIso(nextWeek.week_start, 6);
    if (!dropoffDate || dropoffDate < min || dropoffDate > max) {
      setDropoffDate(min);
    }
  }

  function handleWarningConfirm() {
    const formData = warning.formData;
    if (!formData) return;
    formData.set("overrideCapacity", "true");
    setWarning((prev) => ({ ...prev, open: false }));
    action(formData);
  }

  return (
    <>
      <form action={action} className="space-y-4">
        {dropoff && <input type="hidden" name="id" value={dropoff.id} />}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pd-location" className="block text-sm font-medium text-foreground mb-1">Partner Location</label>
            <select
              id="pd-location"
              name="partnerLocationId"
              required
              defaultValue={dropoff?.partner_location_id ?? locations[0]?.id ?? ""}
              className={inputClass}
            >
              {locations.map((location) => (
                <option key={location.id} value={location.id}>{location.name}</option>
              ))}
            </select>
            <FieldError message={state?.errors?.partnerLocationId} />
          </div>
          <div>
            <label htmlFor="pd-week" className="block text-sm font-medium text-foreground mb-1">Frozen Week</label>
            <select
              id="pd-week"
              name="frozenWeekId"
              required
              value={selectedWeekId}
              onChange={(e) => handleWeekChange(e.target.value)}
              className={inputClass}
            >
              {weeks.map((week) => (
                <option key={week.id} value={week.id}>{week.label}</option>
              ))}
            </select>
            <FieldError message={state?.errors?.frozenWeekId} />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pd-dropoffDate" className="block text-sm font-medium text-foreground mb-1">Drop-off Date</label>
            <input
              id="pd-dropoffDate"
              name="dropoffDate"
              type="date"
              required
              min={selectedWeek?.week_start}
              max={selectedWeek ? addDaysIso(selectedWeek.week_start, 6) : undefined}
              value={dropoffDate}
              onChange={(e) => setDropoffDate(e.target.value)}
              className={inputClass}
            />
            {selectedWeek && (
              <p className="mt-1 text-xs text-text-secondary">
                Must fall within {selectedWeek.label}. Week capacity: {selectedWeek.plates_requested}/{selectedWeek.capacity} plates.
              </p>
            )}
            <FieldError message={state?.errors?.dropoffDate} />
          </div>
          <div>
            <label htmlFor="pd-plateQuantity" className="block text-sm font-medium text-foreground mb-1">Plates</label>
            <input
              id="pd-plateQuantity"
              name="plateQuantity"
              type="number"
              min={1}
              required
              defaultValue={dropoff?.plate_quantity ?? 1}
              className={inputClass}
            />
            <FieldError message={state?.errors?.plateQuantity} />
          </div>
        </div>
        <div>
          <label htmlFor="pd-comments" className="block text-sm font-medium text-foreground mb-1">Comments</label>
          <textarea id="pd-comments" name="comments" rows={2} defaultValue={dropoff?.comments || ""} className={inputClass} />
          <FieldError message={state?.errors?.comments} />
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
            disabled={pending || locations.length === 0 || weeks.length === 0}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
          >
            {pending ? "Saving..." : dropoff ? "Save Changes" : "Add Drop-off"}
          </button>
        </div>
      </form>
      <CapacityWarningModal
        open={warning.open}
        message={warning.message}
        confirmLabel="Yes, Save Anyway"
        onCancel={() => setWarning({ open: false, message: "", formData: null })}
        onConfirm={handleWarningConfirm}
      />
    </>
  );
}

function DuplicateDropoffModal({
  dropoff,
  weeks,
  onClose,
  onSaved,
}: {
  dropoff: PartnerDropoffWithDetails;
  weeks: FrozenServiceWeekWithCount[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const targetWeeks = weeks.filter((w) => w.id !== dropoff.frozen_week_id);
  const [warning, setWarning] = useState<{
    open: boolean;
    message: string;
    formData: FormData | null;
  }>({ open: false, message: "", formData: null });

  const [state, action, pending] = useActionState<PartnerDropOffActionState, FormData>(
    async (prev, formData) => {
      const result = await duplicatePartnerDropoffAction(prev, formData);
      if (result?.capacityWarning) {
        setWarning({
          open: true,
          message: `Duplicating this drop-off would put ${result.weekLabel} at ${result.projectedTotal}/${result.weekCapacity} plates, over its capacity.`,
          formData,
        });
        return prev;
      }
      if (result?.success) onSaved(result.message || "Duplicated.");
      return result;
    },
    undefined,
  );

  function handleWarningConfirm() {
    const formData = warning.formData;
    if (!formData) return;
    formData.set("overrideCapacity", "true");
    setWarning((prev) => ({ ...prev, open: false }));
    action(formData);
  }

  return (
    <>
      <form action={action} className="space-y-4">
        <input type="hidden" name="id" value={dropoff.id} />
        <p className="text-sm text-text-secondary">
          Duplicate the {dropoff.plate_quantity}-plate drop-off for{" "}
          <strong className="text-foreground">{dropoff.location_name}</strong> ({formatDate(dropoff.dropoff_date)}) into another frozen week. The drop-off date shifts to the same weekday in the target week.
        </p>
        <div>
          <label htmlFor="pd-dup-week" className="block text-sm font-medium text-foreground mb-1">New Frozen Week</label>
          <select id="pd-dup-week" name="weekId" required defaultValue="" className={inputClass}>
            <option value="" disabled>Select a week</option>
            {targetWeeks.map((week) => (
              <option key={week.id} value={week.id}>{week.label}</option>
            ))}
          </select>
          <FieldError message={state?.errors?.weekId} />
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
            disabled={pending || targetWeeks.length === 0}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
          >
            {pending ? "Duplicating..." : "Duplicate Drop-off"}
          </button>
        </div>
      </form>
      <CapacityWarningModal
        open={warning.open}
        message={warning.message}
        confirmLabel="Yes, Duplicate Anyway"
        onCancel={() => setWarning({ open: false, message: "", formData: null })}
        onConfirm={handleWarningConfirm}
      />
    </>
  );
}

const locationColumnHelper = createColumnHelper<PartnerLocation>();
const dropoffColumnHelper = createColumnHelper<PartnerDropoffWithDetails>();

export default function PartnerDropOffsTable({
  initialLocations,
  initialDropoffs,
  weeks,
}: {
  initialLocations: PartnerLocation[];
  initialDropoffs: PartnerDropoffWithDetails[];
  weeks: FrozenServiceWeekWithCount[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [actionMessage, setActionMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<PartnerLocation | null>(null);
  const [dropoffModalOpen, setDropoffModalOpen] = useState(false);
  const [editingDropoff, setEditingDropoff] = useState<PartnerDropoffWithDetails | null>(null);
  const [duplicatingDropoff, setDuplicatingDropoff] = useState<PartnerDropoffWithDetails | null>(null);

  function handleDeleteLocation(location: PartnerLocation) {
    if (!confirm(`Delete partner location "${location.name}"?`)) return;
    startTransition(async () => {
      const result = await deletePartnerLocationAction(location.id);
      setActionMessage({ text: result.message, ok: result.success });
      if (result.success) router.refresh();
    });
  }

  function handleDeleteDropoff(dropoff: PartnerDropoffWithDetails) {
    if (!confirm(`Delete the ${dropoff.plate_quantity}-plate drop-off for ${dropoff.location_name} on ${formatDate(dropoff.dropoff_date)}?`)) return;
    startTransition(async () => {
      const result = await deletePartnerDropoffAction(dropoff.id);
      setActionMessage({ text: result.message, ok: result.success });
      if (result.success) router.refresh();
    });
  }

  const locationColumns = useMemo<ColumnDef<PartnerLocation, unknown>[]>(() => [
    locationColumnHelper.accessor("name", {
      header: "Name",
      cell: (info) => <span className="text-foreground font-medium">{info.getValue()}</span>,
    }),
    locationColumnHelper.accessor("address1", {
      header: "Address",
      cell: (info) => {
        const l = info.row.original;
        return (
          <span className="text-text-secondary">
            {l.address1}
            {l.address2 ? `, ${l.address2}` : ""}, {l.city}, {l.state} {l.zip_code}
          </span>
        );
      },
    }),
    locationColumnHelper.display({
      id: "contact",
      header: "Contact",
      cell: (info) => {
        const l = info.row.original;
        if (!l.contact_name && !l.contact_phone && !l.contact_email) {
          return <span className="text-text-secondary">-</span>;
        }
        return (
          <div className="space-y-0.5">
            {l.contact_name && <div className="text-foreground text-sm font-medium">{l.contact_name}</div>}
            {l.contact_phone && <div className="text-text-secondary text-xs">{formatPhone(l.contact_phone)}</div>}
            {l.contact_email && <div className="text-text-secondary text-xs">{l.contact_email}</div>}
          </div>
        );
      },
    }),
    locationColumnHelper.accessor("notes", {
      header: "Notes",
      cell: (info) => {
        const value = info.getValue();
        if (!value) return <span className="text-text-secondary">-</span>;
        return <span className="text-text-secondary line-clamp-2 max-w-xs">{value}</span>;
      },
    }),
    locationColumnHelper.display({
      id: "actions",
      header: "Actions",
      enableHiding: false,
      enableColumnFilter: false,
      cell: (info) => {
        const location = info.row.original;
        return (
          <div className="flex gap-2">
            <button
              onClick={() => {
                setEditingLocation(location);
                setLocationModalOpen(true);
              }}
              className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
            >
              Edit
            </button>
            <button
              onClick={() => handleDeleteLocation(location)}
              disabled={isPending}
              className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
            >
              Delete
            </button>
          </div>
        );
      },
    }),
  ] as ColumnDef<PartnerLocation, unknown>[], [isPending]);

  const dropoffColumns = useMemo<ColumnDef<PartnerDropoffWithDetails, unknown>[]>(() => [
    dropoffColumnHelper.display({
      id: "location",
      header: "Location",
      cell: (info) => {
        const d = info.row.original;
        return (
          <div className="space-y-0.5 max-w-[220px]">
            <div className="text-foreground font-medium text-sm">{d.location_name}</div>
            <div className="text-text-secondary text-xs truncate">
              {d.location_address1}, {d.location_city}, {d.location_state} {d.location_zip_code}
            </div>
          </div>
        );
      },
    }),
    dropoffColumnHelper.accessor("week_label", {
      header: "Frozen Week",
      cell: (info) => {
        const d = info.row.original;
        return (
          <div className="space-y-0.5">
            <div className="text-foreground font-medium text-sm">{info.getValue()}</div>
            <div className="text-text-secondary text-xs">Week of {formatDate(d.week_start)}</div>
          </div>
        );
      },
    }),
    dropoffColumnHelper.accessor("dropoff_date", {
      header: "Drop-off Date",
      cell: (info) => <span className="text-text-secondary">{formatDate(info.getValue())}</span>,
    }),
    dropoffColumnHelper.accessor("plate_quantity", {
      header: "Plates",
      cell: (info) => {
        const qty = info.getValue();
        return <span className="text-foreground font-medium">{qty} plate{qty === 1 ? "" : "s"}</span>;
      },
    }),
    dropoffColumnHelper.accessor("comments", {
      header: "Comments",
      cell: (info) => {
        const value = info.getValue();
        if (!value) return <span className="text-text-secondary">-</span>;
        return <span className="text-text-secondary line-clamp-2 max-w-xs">{value}</span>;
      },
    }),
    dropoffColumnHelper.display({
      id: "actions",
      header: "Actions",
      enableHiding: false,
      enableColumnFilter: false,
      cell: (info) => {
        const dropoff = info.row.original;
        return (
          <div className="flex gap-2">
            <button
              onClick={() => setEditingDropoff(dropoff)}
              className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
            >
              Edit
            </button>
            <button
              onClick={() => setDuplicatingDropoff(dropoff)}
              className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
            >
              Duplicate
            </button>
            <button
              onClick={() => handleDeleteDropoff(dropoff)}
              disabled={isPending}
              className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
            >
              Delete
            </button>
          </div>
        );
      },
    }),
  ] as ColumnDef<PartnerDropoffWithDetails, unknown>[], [isPending]);

  return (
    <section className="space-y-8">
      <div>
        <h2 className="text-xl font-bold text-foreground">Partner Drop-offs</h2>
        <p className="text-sm text-text-secondary mt-1">
          Bulk frozen meal drop-offs at fixed partner locations. Partner plates count against each frozen service week&apos;s capacity and public remaining plates.
        </p>
      </div>

      {actionMessage && (
        <div className={`rounded-lg p-3 text-sm ${actionMessage.ok ? "bg-blue-50 text-blue-700" : "bg-red-50 text-red-600"}`} role="alert">
          {actionMessage.text}
        </div>
      )}

      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Partner Locations</h3>
            <p className="text-sm text-text-secondary">Locations cannot be deleted while drop-offs reference them.</p>
          </div>
          <button
            onClick={() => {
              setEditingLocation(null);
              setLocationModalOpen(true);
            }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark"
          >
            Add Location
          </button>
        </div>
        <DataTable
          columns={locationColumns}
          data={initialLocations}
          enableSorting
          enableFiltering
          enablePagination
          enableGlobalFilter
          enableColumnPinning
          initialColumnPinning={{ left: ["name"], right: ["actions"] }}
          initialSorting={[{ id: "name", desc: false }]}
          pageSize={10}
        />
      </div>

      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Frozen Meal Drop-offs</h3>
            <p className="text-sm text-text-secondary">Each drop-off belongs to one partner location and one frozen service week. Over-capacity entries require confirmation.</p>
          </div>
          <button
            onClick={() => {
              setEditingDropoff(null);
              setDropoffModalOpen(true);
            }}
            disabled={initialLocations.length === 0 || weeks.length === 0}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
          >
            Add Drop-off
          </button>
        </div>
        <DataTable
          columns={dropoffColumns}
          data={initialDropoffs}
          enableSorting
          enableFiltering
          enablePagination
          enableGlobalFilter
          enableColumnPinning
          initialColumnPinning={{ left: ["location"], right: ["actions"] }}
          initialSorting={[{ id: "dropoff_date", desc: true }]}
          pageSize={10}
        />
      </div>

      {locationModalOpen && (
        <Modal
          open={true}
          onClose={() => {
            setLocationModalOpen(false);
            setEditingLocation(null);
          }}
          title={editingLocation ? "Edit Partner Location" : "Add Partner Location"}
        >
          <LocationFormModal
            key={editingLocation?.id ?? "new"}
            location={editingLocation}
            onClose={() => {
              setLocationModalOpen(false);
              setEditingLocation(null);
            }}
            onSaved={(message) => {
              setLocationModalOpen(false);
              setEditingLocation(null);
              setActionMessage({ text: message, ok: true });
              router.refresh();
            }}
          />
        </Modal>
      )}

      {dropoffModalOpen && (
        <Modal
          open={true}
          onClose={() => {
            setDropoffModalOpen(false);
            setEditingDropoff(null);
          }}
          title="Add Partner Drop-off"
        >
          <DropoffFormModal
            key="new"
            dropoff={null}
            locations={initialLocations}
            weeks={weeks}
            onClose={() => {
              setDropoffModalOpen(false);
              setEditingDropoff(null);
            }}
            onSaved={(message) => {
              setDropoffModalOpen(false);
              setEditingDropoff(null);
              setActionMessage({ text: message, ok: true });
              router.refresh();
            }}
          />
        </Modal>
      )}

      {editingDropoff && (
        <Modal open={true} onClose={() => setEditingDropoff(null)} title="Edit Partner Drop-off">
          <DropoffFormModal
            key={editingDropoff.id}
            dropoff={editingDropoff}
            locations={initialLocations}
            weeks={weeks}
            onClose={() => setEditingDropoff(null)}
            onSaved={(message) => {
              setEditingDropoff(null);
              setActionMessage({ text: message, ok: true });
              router.refresh();
            }}
          />
        </Modal>
      )}

      {duplicatingDropoff && (
        <Modal open={true} onClose={() => setDuplicatingDropoff(null)} title="Duplicate Partner Drop-off">
          <DuplicateDropoffModal
            key={duplicatingDropoff.id}
            dropoff={duplicatingDropoff}
            weeks={weeks}
            onClose={() => setDuplicatingDropoff(null)}
            onSaved={(message) => {
              setDuplicatingDropoff(null);
              setActionMessage({ text: message, ok: true });
              router.refresh();
            }}
          />
        </Modal>
      )}
    </section>
  );
}
