"use client";

import { useMemo, useState, useActionState, useTransition, useEffect } from "react";
import type { DriverVolunteerWithParticipant } from "@/app/lib/definitions";
import { createDriverVolunteerAction, updateDriverVolunteerAction, duplicateDriverVolunteerAction, updateDriverBagAction, updateDriverStatusAction, updateDriverParticipantInfoAction, getDriverWaiverSignatureAction, type AdminDriverVolunteerActionState } from "@/app/actions/admin-driver-volunteer";
import type { WaiverSignature } from "@/app/lib/db";
import { DataTable } from "./components/DataTable";
import { Modal } from "./components/Modal";
import { formatDate, formatPhone, formatDateTime, getSignalBadge, getDriverStatusBadge, getLiabilityBadge } from "./lib/utils";
import { createColumnHelper, type ColumnDef, filterFns } from "@tanstack/react-table";
import { DRIVER_DELIVERY_SLOTS, formatDriverSlot } from "@/app/lib/delivery-day";

const regions = [
  "North",
  "South",
  "East",
  "West",
  "The Plains",
  "Chauncey",
  "Glouster/Jacksonville/Trimble",
];

const STATE_OPTIONS = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"
];

interface GroupedVolunteer {
  participant_id: number;
  participant_name: string;
  participant_email: string;
  participant_phone: string;
  participant_driver_status: "active" | "inactive";
  participant_waiver_signed_at: string | null;
  days: DriverVolunteerWithParticipant[];
}

function groupVolunteers(volunteers: DriverVolunteerWithParticipant[]): GroupedVolunteer[] {
  const map = new Map<number, GroupedVolunteer>();
  for (const v of volunteers) {
    let group = map.get(v.participant_id);
    if (!group) {
      group = {
        participant_id: v.participant_id,
        participant_name: v.participant_name,
        participant_email: v.participant_email,
        participant_phone: v.participant_phone,
        participant_driver_status: v.participant_driver_status,
        participant_waiver_signed_at: v.participant_waiver_signed_at,
        days: [],
      };
      map.set(v.participant_id, group);
    }
    group.days.push(v);
  }
  for (const group of map.values()) {
    group.days.sort((a, b) => a.delivery_date.localeCompare(b.delivery_date));
  }
  return Array.from(map.values()).sort((a, b) =>
    a.participant_name.localeCompare(b.participant_name)
  );
}

function BagCell({ group, onChanged }: { group: GroupedVolunteer; onChanged: (participantId: number, updates: { bag_number?: string }) => void }) {
  const [isPending, startTransition] = useTransition();
  const currentValue = group.days[0]?.participant_bag_number ?? "";
  const [value, setValue] = useState(currentValue);

  useEffect(() => {
    setValue(currentValue);
  }, [currentValue]);

  function handleBlur() {
    if (value === currentValue) return;
    const formData = new FormData();
    formData.set("participantId", String(group.participant_id));
    formData.set("bagNumber", value);
    startTransition(async () => {
      await updateDriverBagAction(formData);
      onChanged(group.participant_id, { bag_number: value });
    });
  }

  return (
    <input
      type="text"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={handleBlur}
      disabled={isPending}
      placeholder="Bag #"
      className="w-full bg-transparent border-b border-transparent hover:border-primary/30 focus:border-primary text-sm text-foreground outline-none px-1 py-0.5 disabled:opacity-50"
    />
  );
}

function LiabilityCell({ group, onChanged }: { group: GroupedVolunteer; onChanged: (participantId: number, updates: { driver_liability?: number }) => void }) {
  const [isPending, startTransition] = useTransition();
  const currentValue = Boolean(group.days[0]?.participant_driver_liability);
  const [signed, setSigned] = useState(currentValue);
  const signedAt = group.days[0]?.participant_waiver_signed_at ?? null;

  useEffect(() => {
    setSigned(currentValue);
  }, [currentValue]);

  function toggle() {
    const next = !signed;
    setSigned(next);
    const formData = new FormData();
    formData.set("participantId", String(group.participant_id));
    formData.set("liability", next ? "on" : "");
    startTransition(async () => {
      await updateDriverStatusAction(formData);
      onChanged(group.participant_id, { driver_liability: next ? 1 : 0 });
    });
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={toggle}
        disabled={isPending}
        className="disabled:opacity-50"
        aria-label={`Toggle liability status`}
      >
        {getLiabilityBadge(signed ? 1 : 0)}
      </button>
      {signedAt && (
        <span className="text-xs text-text-secondary">Signed {formatDate(signedAt)}</span>
      )}
    </div>
  );
}

function StatusCell({ group, onChanged }: { group: GroupedVolunteer; onChanged: (participantId: number, updates: { driver_status?: "active" | "inactive" }) => void }) {
  const [isPending, startTransition] = useTransition();
  const currentValue: "active" | "inactive" = group.days[0]?.participant_driver_status === "inactive" ? "inactive" : "active";
  const [value, setValue] = useState<"active" | "inactive">(currentValue);

  useEffect(() => {
    setValue(currentValue);
  }, [currentValue]);

  function handleToggle() {
    const next: "active" | "inactive" = value === "active" ? "inactive" : "active";
    setValue(next);
    const formData = new FormData();
    formData.set("participantId", String(group.participant_id));
    formData.set("status", next);
    startTransition(async () => {
      await updateDriverStatusAction(formData);
      onChanged(group.participant_id, { driver_status: next });
    });
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={handleToggle}
        disabled={isPending}
        className="disabled:opacity-50"
        aria-label={`Toggle active status`}
      >
        {getDriverStatusBadge(value)}
      </button>
    </div>
  );
}

function SignalRadio({ name, value, label, defaultChecked }: {
  name: string;
  value: string;
  label: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex items-center gap-2 cursor-pointer">
      <input
        type="radio"
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        className="h-4 w-4 text-primary border-input focus:ring-primary"
      />
      <span className="text-foreground">{label}</span>
    </label>
  );
}

function RegionCheckbox({ region, defaultChecked }: {
  region: string;
  defaultChecked: boolean;
}) {
  return (
    <label key={region} className="flex items-center gap-2 cursor-pointer block">
      <input
        type="checkbox"
        name="regions"
        value={region}
        defaultChecked={defaultChecked}
        className="h-4 w-4 text-primary border-input focus:ring-primary rounded"
      />
      <span className="text-foreground">{region}</span>
    </label>
  );
}

function VolunteerFormFields({ state, volunteer }: {
  state: AdminDriverVolunteerActionState;
  volunteer: DriverVolunteerWithParticipant | null;
}) {
  const currentRegions = volunteer?.regions
    ? volunteer.regions.split(", ").map((r) => r.trim()).filter(Boolean)
    : [];
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="dv-name" className="block text-sm font-medium text-foreground mb-1">Name</label>
          <input id="dv-name" name="name" type="text" required defaultValue={volunteer?.participant_name || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {state?.errors?.name && <p className="mt-1 text-sm text-red-500">{state.errors.name[0]}</p>}
        </div>
        <div>
          <label htmlFor="dv-email" className="block text-sm font-medium text-foreground mb-1">Email</label>
          <input id="dv-email" name="email" type="email" required defaultValue={volunteer?.participant_email || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {state?.errors?.email && <p className="mt-1 text-sm text-red-500">{state.errors.email[0]}</p>}
        </div>
        <div>
          <label htmlFor="dv-phone" className="block text-sm font-medium text-foreground mb-1">Phone</label>
          <input id="dv-phone" name="phone" type="text" required defaultValue={volunteer?.participant_phone || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {state?.errors?.phone && <p className="mt-1 text-sm text-red-500">{state.errors.phone[0]}</p>}
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">
          Are you on Signal? If not, would you be willing to join?
        </legend>
        <div className="flex gap-6">
          <SignalRadio name="onSignal" value="yes" label="Yes" defaultChecked={volunteer?.on_signal === "yes"} />
          <SignalRadio name="onSignal" value="willing" label="No, but willing to join" defaultChecked={volunteer?.on_signal === "willing"} />
          <SignalRadio name="onSignal" value="no" label="No" defaultChecked={volunteer?.on_signal === "no"} />
        </div>
        {state?.errors?.onSignal && <p className="text-sm text-red-500">{state.errors.onSignal[0]}</p>}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">Available Regions</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
          {regions.map((region) => (
            <RegionCheckbox key={region} region={region} defaultChecked={currentRegions.includes(region)} />
          ))}
        </div>
        {state?.errors?.regions && <p className="text-sm text-red-500">{state.errors.regions[0]}</p>}
      </fieldset>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="dv-deliveryDate" className="block text-sm font-medium text-foreground mb-1">Delivery Date</label>
          <input id="dv-deliveryDate" name="deliveryDate" type="date" required defaultValue={volunteer?.delivery_date || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {state?.errors?.deliveryDate && <p className="mt-1 text-sm text-red-500">{state.errors.deliveryDate[0]}</p>}
        </div>
        <div>
          <label htmlFor="dv-deliverySlot" className="block text-sm font-medium text-foreground mb-1">Delivery Time</label>
          <select id="dv-deliverySlot" name="deliverySlot" defaultValue={volunteer?.delivery_slot || "any"}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          >
            {DRIVER_DELIVERY_SLOTS.map((slot) => (
              <option key={slot} value={slot}>{formatDriverSlot(slot)}</option>
            ))}
          </select>
          {state?.errors?.deliverySlot && <p className="mt-1 text-sm text-red-500">{state.errors.deliverySlot[0]}</p>}
        </div>
      </div>

      {state?.message && !state?.errors && (
        <p className="text-sm text-green-600">{state.message}</p>
      )}
    </>
  );
}

const columnHelper = createColumnHelper<GroupedVolunteer>();
const dayColumnHelper = createColumnHelper<DriverVolunteerWithParticipant>();

export default function DriverVolunteersTable({
  initialData,
}: {
  initialData: DriverVolunteerWithParticipant[];
}) {
  const [volunteers, setVolunteers] = useState(initialData);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingVolunteer, setEditingVolunteer] = useState<DriverVolunteerWithParticipant | null>(null);

  const [createState, createAction, createPending] = useActionState<
    AdminDriverVolunteerActionState,
    FormData
  >(async (prev, formData) => {
    const result = await createDriverVolunteerAction(prev, formData);
    if (result?.volunteers) {
      setVolunteers(result.volunteers);
      setModalOpen(false);
    }
    return result;
  }, undefined);

  const [updateState, updateAction, updatePending] = useActionState<
    AdminDriverVolunteerActionState,
    FormData
  >(async (prev, formData) => {
    const result = await updateDriverVolunteerAction(prev, formData);
    if (result?.volunteers) {
      setVolunteers(result.volunteers);
      setModalOpen(false);
    }
    return result;
  }, undefined);

  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
  const [duplicatingVolunteer, setDuplicatingVolunteer] = useState<DriverVolunteerWithParticipant | null>(null);

  const [duplicateState, duplicateAction, duplicatePending] = useActionState<
    AdminDriverVolunteerActionState,
    FormData
  >(async (prev, formData) => {
    const result = await duplicateDriverVolunteerAction(prev, formData);
    if (result?.volunteers) {
      setVolunteers(result.volunteers);
      setDuplicateModalOpen(false);
      setDuplicatingVolunteer(null);
    }
    return result;
  }, undefined);

  const [infoState, infoAction, infoPending] = useActionState<
    AdminDriverVolunteerActionState,
    FormData
  >(async (prev, formData) => {
    const result = await updateDriverParticipantInfoAction(prev, formData);
    if (result?.volunteers) {
      setVolunteers(result.volunteers);
      setInfoModalOpen(false);
      setInfoGroup(null);
    }
    return result;
  }, undefined);

  const [dayModalOpen, setDayModalOpen] = useState(false);
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const [infoGroup, setInfoGroup] = useState<GroupedVolunteer | null>(null);
  const [waiverSig, setWaiverSig] = useState<WaiverSignature | null>(null);
  const [waiverLoading, setWaiverLoading] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<GroupedVolunteer | null>(null);

  const groups = useMemo(() => groupVolunteers(volunteers), [volunteers]);

  useEffect(() => {
    if (infoModalOpen && infoGroup) {
      setWaiverLoading(true);
      setWaiverSig(null);
      getDriverWaiverSignatureAction(infoGroup.participant_id)
        .then((sig) => setWaiverSig(sig))
        .catch(() => setWaiverSig(null))
        .finally(() => setWaiverLoading(false));
    } else {
      setWaiverSig(null);
    }
  }, [infoModalOpen, infoGroup]);

  function handleParticipantChange(
    participantId: number,
    updates: { driver_status?: "active" | "inactive"; driver_liability?: number; bag_number?: string },
  ) {
    const mapped: Partial<DriverVolunteerWithParticipant> = {};
    if (updates.driver_status !== undefined) mapped.participant_driver_status = updates.driver_status;
    if (updates.driver_liability !== undefined) mapped.participant_driver_liability = updates.driver_liability;
    if (updates.bag_number !== undefined) mapped.participant_bag_number = updates.bag_number;
    setVolunteers((prev) =>
      prev.map((v) => (v.participant_id === participantId ? { ...v, ...mapped } : v)),
    );
  }

  const columns = useMemo(() => [
    columnHelper.accessor((row) => row.participant_name, {
      id: "name",
      header: "Name",
      cell: (info) => <span className="text-foreground font-medium">{info.getValue()}</span>,
      filterFn: filterFns.includesString,
    }),
    columnHelper.accessor((row) => row.participant_email, {
      id: "email",
      header: "Email",
      cell: (info) => <span className="text-text-secondary">{info.getValue()}</span>,
      filterFn: filterFns.includesString,
    }),
    columnHelper.accessor((row) => row.participant_phone, {
      id: "phone",
      header: "Phone",
      cell: (info) => <span className="text-text-secondary">{formatPhone(info.getValue())}</span>,
      filterFn: filterFns.includesString,
    }),
    columnHelper.accessor((row) => row.days[0]?.on_signal ?? "", {
      id: "signal",
      header: "Signal",
      cell: (info) => getSignalBadge(info.getValue()),
      enableGlobalFilter: false,
    }),
    columnHelper.accessor((row) => row.participant_driver_status, {
      id: "status",
      header: "Status",
      cell: (info) => <StatusCell group={info.row.original} onChanged={handleParticipantChange} />,
      enableGlobalFilter: false,
      filterFn: filterFns.equals,
    }),
    columnHelper.accessor(
      (row) => (row.days[0]?.participant_driver_liability ? "Signed" : "Not Signed"),
      {
        id: "liability",
        header: "Liability",
        cell: (info) => <LiabilityCell group={info.row.original} onChanged={handleParticipantChange} />,
        enableGlobalFilter: false,
      },
    ),
    columnHelper.accessor((row) => new Set(row.days.map((d) => d.delivery_date)).size, {
      id: "day_count",
      header: "# of Days",
      cell: (info) => <span className="text-text-secondary">{info.getValue()}</span>,
      enableGlobalFilter: false,
    }),
    columnHelper.display({
      id: "bag",
      header: "Bag #",
      enableGlobalFilter: false,
      cell: (info) => <BagCell group={info.row.original} onChanged={handleParticipantChange} />,
    }),
    columnHelper.display({
      id: "actions",
      enableHiding: false,
      enableGlobalFilter: false,
      header: "",
      cell: (info) => (
        <div className="flex justify-end gap-2">
          <button
            onClick={() => {
              setInfoGroup(info.row.original);
              setInfoModalOpen(true);
            }}
            className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
          >
            Edit Info
          </button>
          <button
            onClick={() => {
              setSelectedGroup(info.row.original);
              setDayModalOpen(true);
            }}
            className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
          >
            View Days
          </button>
        </div>
      ),
    }),
  ] as const, []);

  const typedColumns = columns as unknown as ColumnDef<GroupedVolunteer, unknown>[];

  const dayColumns = useMemo(() => [
    dayColumnHelper.accessor((row) => row.delivery_date, {
      id: "delivery_date",
      header: "Delivery Date",
      cell: (info) => <span className="text-text-secondary">{formatDate(info.getValue())}</span>,
      enableGlobalFilter: false,
    }),
    dayColumnHelper.accessor((row) => row.delivery_slot, {
      id: "delivery_slot",
      header: "Delivery Time",
      cell: (info) => <span className="text-text-secondary">{formatDriverSlot(info.getValue())}</span>,
      enableGlobalFilter: false,
    }),
    dayColumnHelper.accessor((row) => row.on_signal, {
      id: "on_signal",
      header: "Signal",
      cell: (info) => getSignalBadge(info.getValue()),
      enableGlobalFilter: false,
    }),
    dayColumnHelper.accessor((row) => row.regions, {
      id: "regions",
      header: "Regions",
      cell: (info) => <span className="text-text-secondary">{info.getValue()}</span>,
      enableGlobalFilter: false,
    }),
    dayColumnHelper.accessor((row) => row.created_at, {
      id: "signed_up",
      header: "Signed Up",
      cell: (info) => <span className="text-text-secondary">{formatDateTime(info.getValue())}</span>,
      enableGlobalFilter: false,
    }),
    dayColumnHelper.display({
      id: "actions",
      enableHiding: false,
      enableGlobalFilter: false,
      header: "",
      cell: (info) => {
        const day = info.row.original;
        return (
          <div className="flex justify-end gap-2">
            <button
              onClick={() => {
                setEditingVolunteer(day);
                setModalOpen(true);
              }}
              className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
            >
              Edit
            </button>
            <button
              onClick={() => {
                setDuplicatingVolunteer(day);
                setDuplicateModalOpen(true);
              }}
              className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
            >
              Duplicate
            </button>
          </div>
        );
      },
    }),
  ] as const, [setEditingVolunteer, setDuplicateModalOpen, setModalOpen]);

  const typedDayColumns = dayColumns as unknown as ColumnDef<DriverVolunteerWithParticipant, unknown>[];

  const formState = editingVolunteer ? updateState : createState;
  const formPending = editingVolunteer ? updatePending : createPending;
  const formAction = editingVolunteer ? updateAction : createAction;

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-foreground">Driver Volunteers</h2>
        <button
          onClick={() => {
            setEditingVolunteer(null);
            setModalOpen(true);
          }}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark"
        >
          Add Volunteer
        </button>
      </div>

      <Modal
        open={infoModalOpen}
        onClose={() => {
          setInfoModalOpen(false);
          setInfoGroup(null);
        }}
        title={infoGroup ? `${infoGroup.participant_name} — Volunteer Info` : "Volunteer Info"}
      >
        {infoGroup && (
          <form action={infoAction} className="space-y-4">
            <input type="hidden" name="participantId" value={infoGroup.participant_id} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="vi-name" className="block text-sm font-medium text-foreground mb-1">Name</label>
                <input id="vi-name" name="name" type="text" required defaultValue={infoGroup.participant_name}
                  className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {infoState?.errors?.name && <p className="mt-1 text-sm text-red-500">{infoState.errors.name[0]}</p>}
              </div>
              <div>
                <label htmlFor="vi-email" className="block text-sm font-medium text-foreground mb-1">Email</label>
                <input id="vi-email" name="email" type="email" required defaultValue={infoGroup.participant_email}
                  className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {infoState?.errors?.email && <p className="mt-1 text-sm text-red-500">{infoState.errors.email[0]}</p>}
              </div>
              <div>
                <label htmlFor="vi-phone" className="block text-sm font-medium text-foreground mb-1">Phone</label>
                <input id="vi-phone" name="phone" type="text" required defaultValue={infoGroup.participant_phone}
                  className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {infoState?.errors?.phone && <p className="mt-1 text-sm text-red-500">{infoState.errors.phone[0]}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="vi-address1" className="block text-sm font-medium text-foreground mb-1">Address Line 1</label>
                <input id="vi-address1" name="address1" type="text" defaultValue={infoGroup.days[0]?.participant_address1 || ""}
                  className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label htmlFor="vi-address2" className="block text-sm font-medium text-foreground mb-1">Address Line 2</label>
                <input id="vi-address2" name="address2" type="text" defaultValue={infoGroup.days[0]?.participant_address2 || ""}
                  className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label htmlFor="vi-city" className="block text-sm font-medium text-foreground mb-1">City</label>
                <input id="vi-city" name="city" type="text" defaultValue={infoGroup.days[0]?.participant_city || ""}
                  className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label htmlFor="vi-state" className="block text-sm font-medium text-foreground mb-1">State</label>
                <select id="vi-state" name="state" defaultValue={infoGroup.days[0]?.participant_state || "OH"}
                  className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Select</option>
                  {STATE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="vi-zipCode" className="block text-sm font-medium text-foreground mb-1">ZIP Code</label>
                <input id="vi-zipCode" name="zipCode" type="text" defaultValue={infoGroup.days[0]?.participant_zip_code || ""}
                  className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label htmlFor="vi-contactMethod" className="block text-sm font-medium text-foreground mb-1">Contact Method</label>
                <select id="vi-contactMethod" name="contactMethod" defaultValue={infoGroup.days[0]?.participant_contact_method || "call"}
                  className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="call">Call</option>
                  <option value="text">Text</option>
                  <option value="email">Email</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="vi-internalNotes" className="block text-sm font-medium text-foreground mb-1">Internal Notes</label>
              <input id="vi-internalNotes" name="internalNotes" type="text" defaultValue={infoGroup.days[0]?.participant_internal_notes || ""}
                className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-primary/10 pt-4">
              <div>
                <label htmlFor="vi-bagNumber" className="block text-sm font-medium text-foreground mb-1">Bag #</label>
                <input id="vi-bagNumber" name="bagNumber" type="text" defaultValue={infoGroup.days[0]?.participant_bag_number || ""}
                  className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label htmlFor="vi-driverStatus" className="block text-sm font-medium text-foreground mb-1">Driver Status</label>
                <select id="vi-driverStatus" name="driverStatus" defaultValue={infoGroup.participant_driver_status}
                  className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
                  <input type="checkbox" name="driverLiability" value="on" defaultChecked={Boolean(infoGroup.days[0]?.participant_driver_liability)}
                    className="h-4 w-4 text-primary border-input focus:ring-primary"
                  />
                  Liability waiver signed
                </label>
              </div>
            </div>

            {infoGroup.days[0]?.participant_waiver_signed_at && (
              <div className="text-xs text-text-secondary">
                Waiver signed: {formatDate(infoGroup.days[0].participant_waiver_signed_at)}
              </div>
            )}

            <div className="rounded-lg border border-primary/10 p-3 space-y-1">
              <div className="text-sm font-medium text-foreground">Liability Waiver (signed record)</div>
              {waiverLoading && <div className="text-xs text-text-secondary">Loading...</div>}
              {!waiverLoading && !waiverSig && (
                <div className="text-xs text-text-secondary">No waiver signature on file.</div>
              )}
              {!waiverLoading && waiverSig && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-text-secondary">
                  <div><span className="font-medium text-foreground">Signer:</span> {waiverSig.signer_name}</div>
                  <div><span className="font-medium text-foreground">Email:</span> {waiverSig.email}</div>
                  <div><span className="font-medium text-foreground">Signed:</span> {formatDateTime(waiverSig.signed_at)}</div>
                  <div><span className="font-medium text-foreground">Version:</span> {waiverSig.waiver_version}</div>
                  <div><span className="font-medium text-foreground">Driver License #:</span> {waiverSig.driver_license_number || "—"}</div>
                  <div><span className="font-medium text-foreground">License State:</span> {waiverSig.license_state || "—"}</div>
                  <div><span className="font-medium text-foreground">Vehicle:</span> {waiverSig.vehicle || "—"}</div>
                  <div><span className="font-medium text-foreground">License Plate:</span> {waiverSig.license_plate || "—"}</div>
                  <div><span className="font-medium text-foreground">Emergency Contact:</span> {waiverSig.emergency_contact_name || "—"}</div>
                  <div><span className="font-medium text-foreground">Emergency Phone:</span> {waiverSig.emergency_contact_phone || "—"}</div>
                  {waiverSig.ip_address && <div><span className="font-medium text-foreground">IP:</span> {waiverSig.ip_address}</div>}
                </div>
              )}
            </div>
            {infoGroup.days[0]?.participant_created_at && (
              <div className="text-xs text-text-secondary">
                Created: {formatDateTime(infoGroup.days[0].participant_created_at)} · Updated: {formatDateTime(infoGroup.days[0].participant_updated_at)}
              </div>
            )}

            <div className="text-sm text-text-secondary">
              Signed up for {infoGroup.days.length} day{infoGroup.days.length !== 1 ? "s" : ""}.
            </div>

            {infoState?.message && !infoState?.errors && (
              <p className="text-sm text-green-600">{infoState.message}</p>
            )}
            {infoState?.message && infoState?.errors && (
              <p className="text-sm text-red-500">{infoState.message}</p>
            )}

            <button
              type="submit"
              disabled={infoPending}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
            >
              {infoPending ? "Saving..." : "Save Changes"}
            </button>
          </form>
        )}
      </Modal>

      <Modal
        open={dayModalOpen}
        onClose={() => {
          setDayModalOpen(false);
          setSelectedGroup(null);
        }}
        title={selectedGroup ? `${selectedGroup.participant_name} — Signed Up Days` : "Signed Up Days"}
      >
        {selectedGroup && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm text-text-secondary">
                {formatPhone(selectedGroup.participant_phone)}
              </div>
              <button
                onClick={() => {
                  setDuplicatingVolunteer(selectedGroup.days[0]);
                  setDuplicateModalOpen(true);
                }}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark"
              >
                Add Day
              </button>
            </div>

            <div className="rounded-lg border border-primary/10 p-2">
              <DataTable
                data={selectedGroup.days}
                columns={typedDayColumns}
                enableSorting
                enableColumnPinning
                initialColumnPinning={{ right: ["actions"] }}
                initialSorting={[{ id: "delivery_date", desc: true }]}
                pageSize={selectedGroup.days.length}
              />
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingVolunteer(null);
        }}
        title={editingVolunteer ? "Edit Driver Volunteer" : "New Driver Volunteer"}
      >
        <form action={formAction} className="space-y-4">
          {editingVolunteer && <input type="hidden" name="id" value={editingVolunteer.id} />}

          <VolunteerFormFields state={formState} volunteer={editingVolunteer} />

          <button
            type="submit"
            disabled={formPending}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
          >
            {formPending
              ? (editingVolunteer ? "Saving..." : "Adding...")
              : (editingVolunteer ? "Save Changes" : "Add Volunteer")}
          </button>
        </form>
      </Modal>

      <Modal
        open={duplicateModalOpen}
        onClose={() => {
          setDuplicateModalOpen(false);
          setDuplicatingVolunteer(null);
        }}
        title="Add Delivery Day"
      >
        <form action={duplicateAction} className="space-y-4">
          <input type="hidden" name="id" value={duplicatingVolunteer?.id || ""} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="dup-deliveryDate" className="block text-sm font-medium text-foreground mb-1">
                Delivery Date
              </label>
              <input id="dup-deliveryDate" name="deliveryDate" type="date" required
                className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
              {duplicateState?.errors?.deliveryDate && <p className="mt-1 text-sm text-red-500">{duplicateState.errors.deliveryDate[0]}</p>}
            </div>
            <div>
              <label htmlFor="dup-deliverySlot" className="block text-sm font-medium text-foreground mb-1">
                Delivery Time
              </label>
              <select id="dup-deliverySlot" name="deliverySlot" defaultValue={duplicatingVolunteer?.delivery_slot || "frozen_morning"}
                className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {DRIVER_DELIVERY_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>{formatDriverSlot(slot)}</option>
                ))}
              </select>
              {duplicateState?.errors?.deliverySlot && <p className="mt-1 text-sm text-red-500">{duplicateState.errors.deliverySlot[0]}</p>}
            </div>
          </div>
          {duplicateState?.message && !duplicateState?.errors && (
            <p className="text-sm text-red-500">{duplicateState.message}</p>
          )}
          <button
            type="submit"
            disabled={duplicatePending}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark"
          >
            {duplicatePending ? "Adding..." : "Add Day"}
          </button>
        </form>
      </Modal>

      <DataTable
        data={groups}
        columns={typedColumns}
        enableSorting
        enableFiltering
        enablePagination
        enableColumnVisibility
        enableGlobalFilter
        enableColumnPinning
        enableColumnResizing
        enableFacetedFilters
        initialVisibility={{}}
        initialColumnPinning={{ left: ["name"], right: ["actions"] }}
        initialColumnFilters={[{ id: "status", value: "active" }]}
        initialSorting={[{ id: "name", desc: false }]}
        pageSize={15}
        storageKey="driver-volunteers-column-visibility"
      />
    </section>
  );
}
