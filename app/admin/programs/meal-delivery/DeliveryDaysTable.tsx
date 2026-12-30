"use client";

import { useState, useTransition, useMemo, useCallback, useActionState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "../../components/DataTable";
import { formatDate, formatDateTime, getDeliveryDayBadge, getDeliveryDateStatusBadge, getBlackoutBadge } from "../../lib/utils";
import { createColumnHelper, type ColumnDef } from "@tanstack/react-table";
import { setDeliveryDateClosedAction } from "@/app/actions/admin-delivery-dates";
import { addBlackoutDateAction, removeBlackoutDateAction, type BlackoutActionState } from "@/app/actions/admin-blackout-dates";
import { getMealsCapForDay } from "@/app/lib/delivery-day";
import type { DeliveryDay } from "@/app/lib/delivery-day";
import type { BlackoutDeliveryDate } from "@/app/lib/definitions";


export interface DeliveryDayOverview {
  delivery_date: string;
  delivery_day: DeliveryDay;
  count: number;
  closed: boolean;
  blackout: boolean;
  blackout_reason: string | null;
}

const columnHelper = createColumnHelper<DeliveryDayOverview>();
const blackoutColumnHelper = createColumnHelper<BlackoutDeliveryDate>();

const inputClass = "w-full rounded-lg border border-primary/10 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary";

export function DeliveryDaysTable({
  initialData,
  blackoutDates = [],
}: {
  initialData: DeliveryDayOverview[];
  blackoutDates?: BlackoutDeliveryDate[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [newBlackoutDate, setNewBlackoutDate] = useState("");
  const [newBlackoutReason, setNewBlackoutReason] = useState("");
  const [blackoutMessage, setBlackoutMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const [blackoutState, blackoutAction, blackoutPending] = useActionState<BlackoutActionState, FormData>(
    async (prev, formData) => {
      const result = await addBlackoutDateAction(prev, formData);
      if (result?.success) {
        setNewBlackoutDate("");
        setNewBlackoutReason("");
        setBlackoutMessage({ text: result.message || "Blackout date added.", ok: true });
        router.refresh();
      } else if (result?.message) {
        setBlackoutMessage({ text: result.message, ok: false });
      }
      return result;
    },
    undefined,
  );

  const handleToggle = useCallback((day: DeliveryDayOverview) => {
    const formData = new FormData();
    formData.set("deliveryDate", day.delivery_date);
    formData.set("closed", String(!day.closed));
    startTransition(async () => {
      const result = await setDeliveryDateClosedAction(formData);
      setMessage(result.message);
      if (result.success) router.refresh();
    });
  }, [router]);

  const handleRemoveBlackout = useCallback((date: string) => {
    if (!confirm(`Remove blackout for ${formatDate(date)}? It will reappear on the public form if a delivery date is generated for it.`)) return;
    startTransition(async () => {
      const result = await removeBlackoutDateAction(date);
      setBlackoutMessage({ text: result.message, ok: result.success });
      if (result.success) router.refresh();
    });
  }, [router]);

  const columns = useMemo<ColumnDef<DeliveryDayOverview, any>[]>(() => [
    columnHelper.accessor("delivery_date", {
      header: "Date",
      cell: (info) => <span className="text-text-secondary">{formatDate(info.getValue())}</span>,
    }),
    columnHelper.accessor("delivery_day", {
      header: "Day",
      cell: (info) => getDeliveryDayBadge(info.getValue()),
    }),
    columnHelper.display({
      id: "meals",
      header: "Meals Signed Up",
      cell: (info) => {
        const row = info.row.original;
        return (
          <span className={`text-sm ${row.closed ? "text-text-secondary" : "text-foreground font-medium"}`}>
            {row.count} / {getMealsCapForDay(row.delivery_day)}
          </span>
        );
      },
    }),
    columnHelper.display({
      id: "status",
      header: "Status",
      cell: (info) => {
        const row = info.row.original;
        return (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1">
              {getDeliveryDateStatusBadge(row.closed)}
              {row.blackout && getBlackoutBadge()}
            </div>
            {row.blackout && row.blackout_reason && (
              <div className="text-xs text-text-secondary">{row.blackout_reason}</div>
            )}
          </div>
        );
      },
    }),
    columnHelper.display({
      id: "actions",
      header: "Actions",
      enableHiding: false,
      cell: (info) => {
        const row = info.row.original;
        return (
          <button
            onClick={() => handleToggle(row)}
            disabled={isPending}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
              row.closed
                ? "border-green-500/30 text-green-600 hover:bg-green-500/5"
                : "border-red-500/30 text-red-600 hover:bg-red-500/5"
            }`}
          >
            {row.closed ? "Reopen" : "Close Day"}
          </button>
        );
      },
    }),
  ], [isPending, handleToggle]);

  const blackoutColumns = useMemo<ColumnDef<BlackoutDeliveryDate, any>[]>(() => [
    blackoutColumnHelper.accessor("delivery_date", {
      header: "Date",
      cell: (info) => <span className="text-text-secondary">{formatDate(info.getValue())}</span>,
    }),
    blackoutColumnHelper.accessor("reason", {
      header: "Reason",
      cell: (info) => <span className="text-text-secondary">{info.getValue() || "—"}</span>,
    }),
    blackoutColumnHelper.accessor("created_at", {
      header: "Added",
      cell: (info) => <span className="text-text-secondary">{formatDateTime(info.getValue())}</span>,
    }),
    blackoutColumnHelper.display({
      id: "actions",
      header: "Actions",
      cell: (info) => (
        <button
          onClick={() => handleRemoveBlackout(info.row.original.delivery_date)}
          disabled={isPending}
          className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
        >
          Remove
        </button>
      ),
    }),
  ], [isPending, handleRemoveBlackout]);

  return (
    <section className="space-y-8">
      <div>
        <h2 className="text-xl font-bold text-foreground mb-4">Delivery Days</h2>
        {message && (
          <div className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-700" role="alert">
            {message}
          </div>
        )}
        <p className="mb-4 text-sm text-text-secondary">
          Closing a day routes new signups to the waitlist, even if the meal cap hasn&apos;t been reached yet. Meal counts include assigned frozen meal signups.
        </p>
        <DataTable
          columns={columns}
          data={initialData}
          enableFiltering={false}
          enablePagination={false}
          enableGlobalFilter={false}
          initialSorting={[{ id: "delivery_date", desc: false }]}
        />
      </div>

      <div className="space-y-4 border-t border-primary/10 pt-6">
        <div>
          <h3 className="text-lg font-semibold text-foreground">Blackout Dates</h3>
          <p className="text-sm text-text-secondary">
            Blackout dates are removed from the public meal and driver signup forms entirely, including the waitlist option, and rejected server-side. Admins can still create and edit hot signups on blackout dates.
          </p>
        </div>

        {blackoutMessage && (
          <div className={`rounded-lg p-3 text-sm ${blackoutMessage.ok ? "bg-blue-50 text-blue-700" : "bg-red-50 text-red-600"}`} role="alert">
            {blackoutMessage.text}
          </div>
        )}

        <form action={blackoutAction} className="flex flex-col sm:flex-row items-end gap-3">
          <div className="w-full sm:w-auto">
            <label htmlFor="blackout-date" className="block text-xs font-medium text-text-secondary mb-1">Blackout Date</label>
            <input
              id="blackout-date"
              name="deliveryDate"
              type="date"
              required
              value={newBlackoutDate}
              onChange={(e) => setNewBlackoutDate(e.target.value)}
              className={inputClass}
            />
            {blackoutState?.errors?.deliveryDate && (
              <p className="mt-1 text-sm text-red-500">{blackoutState.errors.deliveryDate[0]}</p>
            )}
          </div>
          <div className="w-full sm:flex-1">
            <label htmlFor="blackout-reason" className="block text-xs font-medium text-text-secondary mb-1">Reason (optional)</label>
            <input
              id="blackout-reason"
              name="reason"
              type="text"
              placeholder="e.g. Holiday break"
              value={newBlackoutReason}
              onChange={(e) => setNewBlackoutReason(e.target.value)}
              className={inputClass}
            />
            {blackoutState?.errors?.reason && (
              <p className="mt-1 text-sm text-red-500">{blackoutState.errors.reason[0]}</p>
            )}
          </div>
          <button
            type="submit"
            disabled={blackoutPending}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark disabled:opacity-50"
          >
            {blackoutPending ? "Adding..." : "Add Blackout Date"}
          </button>
        </form>
        {blackoutState?.message && !blackoutState?.success && (
          <p className="text-sm text-red-500" role="alert">{blackoutState.message}</p>
        )}

        <DataTable
          columns={blackoutColumns}
          data={blackoutDates}
          enableFiltering={false}
          enablePagination={false}
          enableGlobalFilter={false}
          enableColumnPinning
          initialColumnPinning={{ right: ["actions"] }}
          initialSorting={[{ id: "delivery_date", desc: false }]}
        />
      </div>
    </section>
  );
}
