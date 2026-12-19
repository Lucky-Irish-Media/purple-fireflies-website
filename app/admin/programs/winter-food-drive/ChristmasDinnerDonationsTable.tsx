"use client";

import { createColumnHelper, filterFns, type ColumnDef } from "@tanstack/react-table";
import type { ChristmasDinnerDonation } from "@/app/lib/definitions";
import { DataTable } from "@/app/admin/components/DataTable";
import { formatDateTime } from "@/app/admin/lib/utils";

const columnHelper = createColumnHelper<ChristmasDinnerDonation>();

const timingLabels: Record<string, string> = {
  event: "Coming to the event",
  before: "Want to drop off before",
};

export default function ChristmasDinnerDonationsTable({
  initialData,
}: {
  initialData: ChristmasDinnerDonation[];
}) {
  const comingCount = initialData.filter((donation) => donation.timing === "event").length;
  const dropoffCount = initialData.filter((donation) => donation.timing === "before").length;

  const columns = [
    columnHelper.accessor("email", {
      header: "Email",
      filterFn: filterFns.includesString,
      cell: (info) => <span className="text-text-secondary">{info.getValue()}</span>,
    }),
    columnHelper.accessor("timing", {
      header: "Donation Timing",
      filterFn: filterFns.equals,
      cell: (info) => <span className="text-foreground font-medium">{timingLabels[info.getValue()] ?? info.getValue()}</span>,
    }),
    columnHelper.accessor("created_at", {
      header: "Submitted",
      enableColumnFilter: false,
      cell: (info) => <span className="text-text-secondary">{formatDateTime(info.getValue())}</span>,
    }),
  ];

  const typedColumns = columns as unknown as ColumnDef<ChristmasDinnerDonation, unknown>[];

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">
        {initialData.length} donation response{initialData.length === 1 ? "" : "s"} · {comingCount} coming to the event ·{" "}
        {dropoffCount} drop off before
      </p>
      <DataTable
        data={initialData}
        columns={typedColumns}
        enableSorting
        enableFiltering
        enablePagination
        enableGlobalFilter
        enableColumnPinning
        enableColumnResizing
        enableFacetedFilters
        initialColumnPinning={{ left: ["email"] }}
        pageSize={15}
        storageKey="christmas-dinner-donations-column-visibility"
      />
    </div>
  );
}
