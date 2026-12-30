"use client";

import { useMemo, useState, useTransition, useActionState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { MealSignupWithAssignment } from "@/app/lib/definitions";
import type { DriverVolunteerWithParticipant } from "@/app/lib/definitions";
import { assignDriverAction } from "@/app/actions/assignments";
import { alwaysAvailableDriverOptionValue, type AlwaysAvailableDriverOption } from "@/app/lib/always-available-drivers";
import { updateMealSignupFieldAction } from "@/app/actions/admin-meal-signup";
import { createMealSignupAction, updateMealSignupAction, duplicateMealSignupAction, updateMealSignupStatusAction, deleteMealSignupAction, getMealSignupsByDateRangeAction, type AdminMealSignupActionState } from "@/app/actions/admin-meal-signup";
import { DataTable } from "./components/DataTable";
import { Modal } from "./components/Modal";
import { formatDate, formatPhone, formatDateTime, getContactMethodBadge, getDeliveryDayBadge, getDeliveryStatusBadge, getMealKindBadge, DeliveryDateFilter, deliveryDateFilterFn, requesterFilterFn, mealsFilterFn, todayLocal } from "./lib/utils";
import { getMealsCapForDate, driverSlotMatchesMealSignup, formatDriverSlotShort, formatFrozenWindow } from "@/app/lib/delivery-day";
import { createColumnHelper, type ColumnDef, filterFns } from "@tanstack/react-table";

const STATE_OPTIONS = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"
];

function ContactMethodFilter({ column }: { column: any }) {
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
      <option value="call">Call</option>
      <option value="text">Text</option>
      <option value="email">Email</option>
    </select>
  );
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

function StatusFilter({ column }: { column: any }) {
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
      <option value="active">Active</option>
      <option value="out_of_range">Out of Range</option>
    </select>
  );
}

function MealsFilter({ column }: { column: any }) {
  return (
    <select
      value={(column.getFilterValue() as string) || ""}
      onChange={(e) => {
        e.stopPropagation();
        column.setFilterValue(e.target.value || undefined);
      }}
      className="w-full rounded border border-primary/10 bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
    >
      <option value="">All</option>
      <option value="regular">Regular Only</option>
      <option value="vegan">Vegan Only</option>
      <option value="both">Both</option>
      <option value="frozen">Frozen</option>
    </select>
  );
}

const columnHelper = createColumnHelper<MealSignupWithAssignment>();

function DriverSelectCell({ row, drivers, alwaysAvailableDrivers, isPending, onAssign }: {
  row: { original: MealSignupWithAssignment };
  drivers: DriverVolunteerWithParticipant[];
  alwaysAvailableDrivers: AlwaysAvailableDriverOption[];
  isPending: boolean;
  onAssign: (mealSignupId: number, driverVolunteerId: string) => void;
}) {
  const signup = row.original;
  const alwaysAvailableEmails = useMemo(
    () => new Set(alwaysAvailableDrivers.map((d) => d.email.toLowerCase())),
    [alwaysAvailableDrivers]
  );
  const availableDrivers = useMemo(() => {
    const compatible = drivers.filter(
      (d) =>
        d.delivery_date === signup.delivery_date &&
        !alwaysAvailableEmails.has(d.participant_email.toLowerCase()) &&
        driverSlotMatchesMealSignup(d.delivery_slot, signup.meal_kind, signup.delivery_window)
    );
    if (
      signup.driver_id &&
      !(signup.driver_email && alwaysAvailableEmails.has(signup.driver_email.toLowerCase())) &&
      !compatible.some((d) => d.id === signup.driver_id)
    ) {
      const current = drivers.find((d) => d.id === signup.driver_id);
      if (current) return [current, ...compatible];
    }
    return compatible;
  }, [drivers, signup.delivery_date, signup.meal_kind, signup.delivery_window, signup.driver_id, signup.driver_email, alwaysAvailableEmails]);
  const selectedValue = signup.driver_id
    ? signup.driver_email && alwaysAvailableEmails.has(signup.driver_email.toLowerCase())
      ? alwaysAvailableDriverOptionValue(signup.driver_email)
      : String(signup.driver_id)
    : "0";

  return (
    <div>
      <select
        value={selectedValue}
        onChange={(e) => onAssign(signup.id, e.target.value)}
        disabled={isPending}
        className="text-sm border border-primary/20 rounded px-2 py-1 bg-background text-foreground max-w-[140px]"
      >
        <option value="0">—</option>
        {alwaysAvailableDrivers.map((d) => {
          const value = alwaysAvailableDriverOptionValue(d.email);
          return (
            <option key={value} value={value}>
              {d.name}
            </option>
          );
        })}
        {availableDrivers.map((d) => (
          <option key={d.id} value={d.id}>
            {d.participant_name}
            {d.delivery_slot !== "any" ? ` (${formatDriverSlotShort(d.delivery_slot)})` : ""}
          </option>
        ))}
      </select>
      {signup.driver_name && (
        <span className="ml-1 text-xs text-text-secondary block truncate max-w-[140px]">
          {formatPhone(signup.driver_phone || "")}
        </span>
      )}
    </div>
  );
}

function InlineEditCell({ row, field, placeholder, onReload }: {
  row: { original: MealSignupWithAssignment };
  field: "bag_number";
  placeholder: string;
  onReload?: () => Promise<void> | void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const currentValue = row.original[field] ?? "";
  const [value, setValue] = useState(currentValue);

  useEffect(() => {
    setValue(currentValue);
  }, [currentValue]);

  function handleBlur() {
    if (value === currentValue) return;
    const formData = new FormData();
    formData.set("id", String(row.original.id));
    formData.set("field", field);
    formData.set("value", value);
    startTransition(async () => {
      await updateMealSignupFieldAction(formData);
      if (onReload) await onReload();
      else router.refresh();
    });
  }

  return (
    <input
      type="text"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={handleBlur}
      disabled={isPending}
      placeholder={placeholder}
      className="w-full bg-transparent border-b border-transparent hover:border-primary/30 focus:border-primary text-sm text-foreground outline-none px-1 py-0.5 disabled:opacity-50"
    />
  );
}

function SignupFormFields({ state, signup, formPending, editing }: {
  state: AdminMealSignupActionState;
  signup: MealSignupWithAssignment | null;
  formPending: boolean;
  editing: boolean;
}) {
  const [regularQty, setRegularQty] = useState(signup?.regular_quantity ?? 1);
  const [veganQty, setVeganQty] = useState(signup?.vegan_quantity ?? 0);
  const totalMeals = regularQty + veganQty;
  const totalInvalid = totalMeals < 1;

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="ms-name" className="block text-sm font-medium text-foreground mb-1">Name</label>
          <input id="ms-name" name="name" type="text" required defaultValue={signup?.participant_name || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {state?.errors?.name && <p className="mt-1 text-sm text-red-500">{state.errors.name[0]}</p>}
        </div>
        <div>
          <label htmlFor="ms-email" className="block text-sm font-medium text-foreground mb-1">Email</label>
          <input id="ms-email" name="email" type="email" required defaultValue={signup?.participant_email || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {state?.errors?.email && <p className="mt-1 text-sm text-red-500">{state.errors.email[0]}</p>}
        </div>
        <div>
          <label htmlFor="ms-phone" className="block text-sm font-medium text-foreground mb-1">Phone</label>
          <input id="ms-phone" name="phone" type="text" required defaultValue={signup?.participant_phone || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {state?.errors?.phone && <p className="mt-1 text-sm text-red-500">{state.errors.phone[0]}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="ms-address1" className="block text-sm font-medium text-foreground mb-1">Address Line 1</label>
          <input id="ms-address1" name="address1" type="text" required defaultValue={signup?.participant_address1 || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {state?.errors?.address1 && <p className="mt-1 text-sm text-red-500">{state.errors.address1[0]}</p>}
        </div>
        <div>
          <label htmlFor="ms-address2" className="block text-sm font-medium text-foreground mb-1">Address Line 2</label>
          <input id="ms-address2" name="address2" type="text" defaultValue={signup?.participant_address2 || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {state?.errors?.address2 && <p className="mt-1 text-sm text-red-500">{state.errors.address2[0]}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div>
          <label htmlFor="ms-city" className="block text-sm font-medium text-foreground mb-1">City</label>
          <input id="ms-city" name="city" type="text" required defaultValue={signup?.participant_city || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {state?.errors?.city && <p className="mt-1 text-sm text-red-500">{state.errors.city[0]}</p>}
        </div>
        <div>
          <label htmlFor="ms-state" className="block text-sm font-medium text-foreground mb-1">State</label>
          <select id="ms-state" name="state" required defaultValue={signup?.participant_state || "OH"}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="">Select</option>
            {STATE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          {state?.errors?.state && <p className="mt-1 text-sm text-red-500">{state.errors.state[0]}</p>}
        </div>
        <div>
          <label htmlFor="ms-zipCode" className="block text-sm font-medium text-foreground mb-1">ZIP Code</label>
          <input id="ms-zipCode" name="zipCode" type="text" required defaultValue={signup?.participant_zip_code || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {state?.errors?.zipCode && <p className="mt-1 text-sm text-red-500">{state.errors.zipCode[0]}</p>}
        </div>
        <div>
          <label htmlFor="ms-deliveryDate" className="block text-sm font-medium text-foreground mb-1">Delivery Date</label>
          <input id="ms-deliveryDate" name="deliveryDate" type="date" required defaultValue={signup?.delivery_date || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {state?.errors?.deliveryDate && <p className="mt-1 text-sm text-red-500">{state.errors.deliveryDate[0]}</p>}
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="block text-sm font-medium text-foreground mb-1">Meals Requested</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="ms-regularQty" className="block text-sm text-text-secondary mb-2">Regular meals:</label>
            <input
              id="ms-regularQty"
              name="regularQuantity"
              type="number"
              min={0}
              max={10}
              required
              value={regularQty}
              onChange={(e) => setRegularQty(Math.max(0, Math.min(10, Number(e.target.value))))}
              className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="ms-veganQty" className="block text-sm text-text-secondary mb-2">Vegan / GF meals:</label>
            <input
              id="ms-veganQty"
              name="veganQuantity"
              type="number"
              min={0}
              max={10}
              required
              value={veganQty}
              onChange={(e) => setVeganQty(Math.max(0, Math.min(10, Number(e.target.value))))}
              className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>
        {totalInvalid && (
          <p className="text-sm text-red-500" role="alert">
            Total meals must be at least 1.
          </p>
        )}
        {state?.errors?.regularQuantity && (
          <p className="text-sm text-red-500" role="alert">
            {state.errors.regularQuantity[0]}
          </p>
        )}
        {state?.errors?.veganQuantity && (
          <p className="text-sm text-red-500" role="alert">
            {state.errors.veganQuantity[0]}
          </p>
        )}
      </fieldset>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div>
          <label htmlFor="ms-contactMethod" className="block text-sm font-medium text-foreground mb-1">Contact Method</label>
          <select id="ms-contactMethod" name="contactMethod" required defaultValue={signup?.participant_contact_method || "call"}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="call">Call</option>
            <option value="text">Text</option>
            <option value="email">Email</option>
          </select>
          {state?.errors?.contactMethod && <p className="mt-1 text-sm text-red-500">{state.errors.contactMethod[0]}</p>}
        </div>
        <div>
          <label htmlFor="ms-comments" className="block text-sm font-medium text-foreground mb-1">Comments</label>
          <textarea id="ms-comments" name="comments" rows={1} defaultValue={signup?.comments || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {state?.errors?.comments && <p className="mt-1 text-sm text-red-500">{state.errors.comments[0]}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-primary/10">
        <div>
          <label htmlFor="ms-bagNumber" className="block text-sm font-medium text-foreground mb-1">Bag #</label>
          <input id="ms-bagNumber" name="bagNumber" type="text" defaultValue={signup?.bag_number || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div>
          <label htmlFor="ms-internalNotes" className="block text-sm font-medium text-foreground mb-1">Internal Notes</label>
          <input id="ms-internalNotes" name="internalNotes" type="text" defaultValue={signup?.participant_internal_notes || ""}
            className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </div>

      {state?.message && !state?.errors && (
        <p className="text-sm text-green-600">{state.message}</p>
      )}

      <button
        type="submit"
        disabled={formPending || totalInvalid}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
      >
        {formPending
          ? (editing ? "Saving..." : "Adding...")
          : (editing ? "Save Changes" : "Add Signup")}
      </button>
    </>
  );
}

export default function MealSignupsTable({
  initialData,
  drivers,
  alwaysAvailableDrivers,
}: {
  initialData: MealSignupWithAssignment[];
  drivers: DriverVolunteerWithParticipant[];
  alwaysAvailableDrivers: AlwaysAvailableDriverOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [signups, setSignups] = useState(initialData);
  const prevInitialData = useRef(initialData);

  const defaultFrom = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 90);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);
  const [rangeFrom, setRangeFrom] = useState(defaultFrom);
  const [rangeTo, setRangeTo] = useState("");
  const [loadedFrom, setLoadedFrom] = useState(defaultFrom);
  const [loadedTo, setLoadedTo] = useState("");
  const [loadingRange, setLoadingRange] = useState(false);
  const [rangeError, setRangeError] = useState<string | null>(null);

  const loadRange = useCallback(async (from: string, to: string) => {
    setLoadingRange(true);
    setRangeError(null);
    try {
      const data = await getMealSignupsByDateRangeAction(from, to);
      setSignups(data);
      setLoadedFrom(from || defaultFrom);
      setLoadedTo(to);
    } catch (e) {
      setRangeError("Failed to load range. Please try again.");
    } finally {
      setLoadingRange(false);
    }
  }, [defaultFrom]);

  const reloadLoadedRange = useCallback(() => loadRange(loadedFrom, loadedTo), [loadRange, loadedFrom, loadedTo]);
  useEffect(() => {
    if (prevInitialData.current !== initialData) {
      setSignups(initialData);
      prevInitialData.current = initialData;
    }
  }, [initialData]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSignup, setEditingSignup] = useState<MealSignupWithAssignment | null>(null);
  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
  const [duplicatingSignup, setDuplicatingSignup] = useState<MealSignupWithAssignment | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [capacityWarning, setCapacityWarning] = useState<{
    open: boolean;
    message: string;
    currentCount: number;
    pendingFormData: FormData | null;
    actionType: "create" | "duplicate";
  }>({ open: false, message: "", currentCount: 0, pendingFormData: null, actionType: "create" });

  const [createState, createAction, createPending] = useActionState<
    AdminMealSignupActionState,
    FormData
  >(async (prev, formData) => {
    const result = await createMealSignupAction(prev, formData);
    if (result?.capacityWarning && result.currentCount !== undefined) {
      const deliveryDate = formData.get("deliveryDate") as string;
      const cap = getMealsCapForDate(deliveryDate);
      setCapacityWarning({
        open: true,
        message: `This date is at capacity (${result.currentCount}/${cap} meals). Adding this signup will exceed the limit.`,
        currentCount: result.currentCount,
        pendingFormData: formData,
        actionType: "create",
      });
      return prev;
    }
    if (result?.signups) {
      await reloadLoadedRange();
      setModalOpen(false);
    }
    return result;
  }, undefined);

  const [updateState, updateAction, updatePending] = useActionState<
    AdminMealSignupActionState,
    FormData
  >(async (prev, formData) => {
    const result = await updateMealSignupAction(prev, formData);
    if (result?.signups) {
      await reloadLoadedRange();
      setModalOpen(false);
    }
    return result;
  }, undefined);

  const [duplicateState, duplicateAction, duplicatePending] = useActionState<
    AdminMealSignupActionState,
    FormData
  >(async (prev, formData) => {
    const result = await duplicateMealSignupAction(prev, formData);
    if (result?.capacityWarning && result.currentCount !== undefined) {
      const deliveryDate = formData.get("deliveryDate") as string;
      const cap = getMealsCapForDate(deliveryDate);
      setCapacityWarning({
        open: true,
        message: `This date is at capacity (${result.currentCount}/${cap} meals). Adding this signup will exceed the limit.`,
        currentCount: result.currentCount,
        pendingFormData: formData,
        actionType: "duplicate",
      });
      return prev;
    }
    if (result?.signups) {
      await reloadLoadedRange();
      setDuplicateModalOpen(false);
      setDuplicatingSignup(null);
    }
    return result;
  }, undefined);

  const [statusState, statusAction, statusPending] = useActionState<
    AdminMealSignupActionState,
    FormData
  >(async (prev, formData) => {
    const result = await updateMealSignupStatusAction(prev, formData);
    if (result?.signups) {
      await reloadLoadedRange();
    }
    return result;
  }, undefined);

  function handleStatusChange(mealSignupId: number, status: "active" | "out_of_range") {
    const formData = new FormData();
    formData.set("id", String(mealSignupId));
    formData.set("status", status);
    startTransition(async () => {
      await statusAction(formData);
    });
  }

  function handleCapacityOverrideConfirm() {
    if (!capacityWarning.pendingFormData) return;
    const formData = capacityWarning.pendingFormData;
    formData.set("overrideCapacity", "true");
    setCapacityWarning((prev) => ({ ...prev, open: false }));
    if (capacityWarning.actionType === "create") {
      createAction(formData);
    } else {
      duplicateAction(formData);
    }
  }

  function handleDelete(signup: MealSignupWithAssignment) {
    const label = signup.meal_kind === "frozen"
      ? `Delete the frozen meal signup for ${signup.participant_name} on ${formatDate(signup.delivery_date)}? This will mark the linked frozen request cancelled.`
      : `Delete the meal signup for ${signup.participant_name} on ${formatDate(signup.delivery_date)}?`;
    if (!confirm(label)) return;
    startTransition(async () => {
      const result = await deleteMealSignupAction(signup.id);
      setActionMessage(result.message);
      if (result.success) {
        await reloadLoadedRange();
      }
    });
  }

  function handleAssignment(mealSignupId: number, driverVolunteerId: string) {
    const formData = new FormData();
    formData.set("mealSignupId", String(mealSignupId));
    formData.set("driverVolunteerId", driverVolunteerId);
    startTransition(async () => {
      const result = await assignDriverAction(formData);
      if (result.success) {
        setSignups((prev) =>
          prev.map((s) => {
            if (s.id !== mealSignupId) return s;
            if (driverVolunteerId === "0") {
              return {
                ...s,
                driver_id: null,
                driver_email: null,
                driver_name: null,
                driver_phone: null,
                assignment_id: null,
              };
            }
            if (result.driver) {
              return {
                ...s,
                driver_id: result.driver.id,
                driver_email: result.driver.email,
                driver_name: result.driver.name,
                driver_phone: result.driver.phone,
                assignment_id: s.assignment_id ?? 0,
              };
            }
            const driverId = Number(driverVolunteerId);
            const driver = Number.isFinite(driverId) ? drivers.find((d) => d.id === driverId) : null;
            return {
              ...s,
              driver_id: Number.isFinite(driverId) ? driverId : s.driver_id,
              driver_email: driver?.participant_email ?? s.driver_email,
              driver_name: driver?.participant_name ?? s.driver_name,
              driver_phone: driver?.participant_phone ?? s.driver_phone,
              assignment_id: s.assignment_id ?? 0,
            };
          })
        );
      }
      await reloadLoadedRange();
    });
  }

  const columns = useMemo(() => [
    columnHelper.display({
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
    columnHelper.display({
      id: "meals",
      header: "Meals",
      filterFn: mealsFilterFn,
      meta: { filterComponent: MealsFilter },
      cell: (info) => {
        const r = info.row.original;
        if (r.meal_kind === "frozen") {
          return (
            <div className="flex items-center gap-2">
              {getMealKindBadge(r.meal_kind)}
              <span className="text-foreground font-medium">{r.regular_quantity} frozen plates</span>
            </div>
          );
        }
        const parts: string[] = [];
        if (r.regular_quantity > 0) parts.push(`${r.regular_quantity} Regular`);
        if (r.vegan_quantity > 0) parts.push(`${r.vegan_quantity} Vegan`);
        return (
          <span className="text-foreground font-medium">{parts.join(" / ") || "—"}</span>
        );
      },
    }),
    columnHelper.accessor((row) => row.participant_contact_method, {
      id: "contact_method",
      header: "Contact Method",
      cell: (info) => getContactMethodBadge(info.getValue()),
      filterFn: filterFns.equals,
      meta: { filterComponent: ContactMethodFilter },
    }),
    columnHelper.accessor((row) => row.delivery_date, {
      id: "delivery",
      header: "Delivery",
      filterFn: deliveryDateFilterFn,
      meta: { filterComponent: DeliveryDateFilter },
      cell: (info) => {
        const r = info.row.original;
        return (
          <div className="space-y-0.5">
            <div className="text-text-secondary text-sm">{formatDate(r.delivery_date)}</div>
            <div className="text-xs">
              {getDeliveryDayBadge(r.delivery_day)}
              {r.meal_kind === "frozen" && r.delivery_window && (
                <span className="ml-1 text-text-secondary">{formatFrozenWindow(r.delivery_window)}</span>
              )}
            </div>
          </div>
        );
      },
    }),
    columnHelper.accessor((row) => row.status, {
      id: "status",
      header: "Status",
      filterFn: filterFns.equals,
      meta: { filterComponent: StatusFilter },
      cell: (info) => getDeliveryStatusBadge(info.getValue()),
    }),
    columnHelper.display({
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
    columnHelper.display({
      id: "assigned_driver",
      header: "Assigned Driver",
      cell: (info) => (
        <DriverSelectCell
          row={info.row}
          drivers={drivers}
          alwaysAvailableDrivers={alwaysAvailableDrivers}
          isPending={isPending}
          onAssign={handleAssignment}
        />
      ),
    }),
    columnHelper.display({
      id: "bag_number",
      header: "Bag #",
      enableColumnFilter: false,
      cell: (info) => (
        <InlineEditCell
          row={info.row}
          field="bag_number"
          placeholder="Bag #"
          onReload={reloadLoadedRange}
        />
      ),
    }),
    columnHelper.display({
      id: "internal_notes",
      header: "Internal Notes",
      enableColumnFilter: false,
      cell: (info) => {
        const value = info.row.original.participant_internal_notes;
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
    columnHelper.accessor((row) => row.created_at, {
      id: "created_at",
      header: "Submitted",
      cell: (info) => (
        <span className="text-text-secondary">{formatDateTime(info.getValue())}</span>
      ),
      filterFn: filterFns.includesString,
    }),
    columnHelper.display({
      id: "actions",
      enableHiding: false,
      header: "Actions",
      cell: (info) => {
        const signup = info.row.original;
        const isOutOfRange = signup.status === "out_of_range";
        return (
          <div className="flex gap-2">
            <button
              onClick={() => {
                setEditingSignup(signup);
                setModalOpen(true);
              }}
              className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
            >
              Edit
            </button>
            <button
              onClick={() => {
                setDuplicatingSignup(signup);
                setDuplicateModalOpen(true);
              }}
              className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
            >
              Duplicate
            </button>
            <button
              onClick={() => handleStatusChange(signup.id, isOutOfRange ? "active" : "out_of_range")}
              disabled={statusPending}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                isOutOfRange
                  ? "border-green-500/30 text-green-600 hover:bg-green-500/5"
                  : "border-red-500/30 text-red-600 hover:bg-red-500/5"
              } disabled:opacity-50`}
            >
              {isOutOfRange ? "Restore" : "Flag OoR"}
            </button>
            <button
              onClick={() => handleDelete(signup)}
              disabled={isPending}
              className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
            >
              Delete
            </button>
          </div>
        );
      },
    }),
  ] as const, [drivers, alwaysAvailableDrivers, isPending, handleAssignment, duplicateAction, statusPending, handleStatusChange, reloadLoadedRange, handleDelete]);

  const typedColumns = columns as unknown as ColumnDef<MealSignupWithAssignment, unknown>[];

  const formState = editingSignup ? updateState : createState;
  const formPending = editingSignup ? updatePending : createPending;
  const formAction = editingSignup ? updateAction : createAction;

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-foreground">Meal Signups</h2>
        <button
          onClick={() => {
            setEditingSignup(null);
            setModalOpen(true);
          }}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark"
        >
          Add Signup
        </button>
      </div>

      {actionMessage && (
        <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-700" role="alert">
          {actionMessage}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingSignup(null);
        }}
        title={editingSignup ? "Edit Meal Signup" : "New Meal Signup"}
      >
        <form action={formAction} className="space-y-4">
          {editingSignup && <input type="hidden" name="id" value={editingSignup.id} />}

          <SignupFormFields state={formState} signup={editingSignup} formPending={formPending} editing={!!editingSignup} />
        </form>
      </Modal>

      <Modal
        open={duplicateModalOpen}
        onClose={() => {
          setDuplicateModalOpen(false);
          setDuplicatingSignup(null);
        }}
        title="Duplicate Meal Signup"
      >
        <form action={duplicateAction} className="space-y-4">
          <input type="hidden" name="id" value={duplicatingSignup?.id || ""} />
          <div>
            <label htmlFor="dup-deliveryDate" className="block text-sm font-medium text-foreground mb-1">New Delivery Date</label>
            <input id="dup-deliveryDate" name="deliveryDate" type="date" required
              className="w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {duplicateState?.errors?.deliveryDate && <p className="mt-1 text-sm text-red-500">{duplicateState.errors.deliveryDate[0]}</p>}
          </div>
          {duplicateState?.message && !duplicateState?.errors && (
            <p className="text-sm text-red-500">{duplicateState.message}</p>
          )}
          <button
            type="submit"
            disabled={duplicatePending}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
          >
            {duplicatePending ? "Duplicating..." : "Duplicate Signup"}
          </button>
        </form>
      </Modal>

      <Modal
        open={capacityWarning.open}
        onClose={() => setCapacityWarning((prev) => ({ ...prev, open: false }))}
        title="Capacity Warning"
      >
        <div className="space-y-4">
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-4">
            <div className="flex items-start gap-3">
              <svg className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              <div>
                <p className="text-sm font-medium text-amber-800">{capacityWarning.message}</p>
                <p className="mt-1 text-sm text-amber-700">
                  Only proceed if you have approval to exceed the meal limit for this date.
                </p>
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setCapacityWarning((prev) => ({ ...prev, open: false }))}
              className="rounded-lg border border-primary/10 px-4 py-2 text-sm font-medium text-foreground hover:bg-primary/5 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleCapacityOverrideConfirm}
              className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-amber-700"
            >
              Yes, Add Anyway
            </button>
          </div>
        </div>
      </Modal>

      <div className="rounded-lg border border-primary/10 bg-card p-3 space-y-2">
        <p className="text-xs text-text-secondary">
          Default view shows the last 90 days. Load a specific date range to find older records without fetching all history.
        </p>
        <div className="flex flex-col sm:flex-row items-end gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="range-from" className="text-xs font-medium text-text-secondary">From</label>
            <input
              id="range-from"
              type="date"
              value={rangeFrom}
              onChange={(e) => setRangeFrom(e.target.value)}
              className="rounded border border-primary/10 bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="range-to" className="text-xs font-medium text-text-secondary">To (optional)</label>
            <input
              id="range-to"
              type="date"
              value={rangeTo}
              onChange={(e) => setRangeTo(e.target.value)}
              className="rounded border border-primary/10 bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <button
            type="button"
            onClick={() => loadRange(rangeFrom, rangeTo)}
            disabled={loadingRange}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loadingRange ? "Loading..." : "Load range"}
          </button>
          <button
            type="button"
            onClick={() => {
              setRangeFrom(defaultFrom);
              setRangeTo("");
              loadRange(defaultFrom, "");
            }}
            disabled={loadingRange}
            className="rounded-lg border border-primary/10 bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Reset to recent
          </button>
        </div>
        {rangeError && <p className="text-sm text-red-500" role="alert">{rangeError}</p>}
        {loadingRange === false && signups.length === 0 && (
          <p className="text-xs text-text-secondary">No records in the selected range.</p>
        )}
      </div>

      <DataTable
        data={signups}
        columns={typedColumns}
        enableSorting
        enableFiltering
        enablePagination
        enableExpanding
        enableColumnVisibility
        enableGlobalFilter
        enableColumnPinning
        enableColumnResizing
        enableFacetedFilters
        initialVisibility={{ created_at: false, contact_method: false }}
        initialColumnPinning={{ left: ["requester"], right: ["actions"] }}
        initialSorting={[{ id: "delivery", desc: true }]}
        pageSize={15}
        storageKey="meal-signups-column-visibility"
      />
    </section>
  );
}
