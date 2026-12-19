"use client";

import { createColumnHelper, filterFns, type ColumnDef } from "@tanstack/react-table";
import type { ChristmasDinnerRsvp } from "@/app/lib/definitions";
import { DataTable } from "@/app/admin/components/DataTable";
import { formatDateTime } from "@/app/admin/lib/utils";

const columnHelper = createColumnHelper<ChristmasDinnerRsvp>();

export default function ChristmasDinnerRsvpsTable({
  initialData,
}: {
  initialData: ChristmasDinnerRsvp[];
}) {
  const totalAdults = initialData.reduce((sum, rsvp) => sum + rsvp.adults, 0);
  const totalChildren = initialData.reduce((sum, rsvp) => sum + rsvp.children, 0);
  const donationCount = initialData.filter((rsvp) => rsvp.bringing_donations).length;

  const columns = [
    columnHelper.accessor("email", {
      header: "Email",
      filterFn: filterFns.includesString,
      cell: (info) => <span className="text-text-secondary">{info.getValue()}</span>,
    }),
    columnHelper.accessor("adults", {
      header: "Adults",
      enableColumnFilter: false,
      cell: (info) => <span className="text-foreground">{info.getValue()}</span>,
    }),
    columnHelper.accessor("children", {
      header: "Children",
      enableColumnFilter: false,
      cell: (info) => <span className="text-foreground">{info.getValue()}</span>,
    }),
    columnHelper.accessor("bringing_donations", {
      header: "Bringing Donations",
      enableColumnFilter: false,
      cell: (info) => (
        <span className={info.getValue() ? "text-green-700 font-medium" : "text-text-secondary"}>
          {info.getValue() ? "Yes" : "No"}
        </span>
      ),
    }),
    columnHelper.accessor("created_at", {
      header: "Submitted",
      enableColumnFilter: false,
      cell: (info) => <span className="text-text-secondary">{formatDateTime(info.getValue())}</span>,
    }),
  ];

  const typedColumns = columns as unknown as ColumnDef<ChristmasDinnerRsvp, unknown>[];

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">
        {initialData.length} RSVP{initialData.length === 1 ? "" : "s"} · {totalAdults} adult{totalAdults === 1 ? "" : "s"} ·{" "}
        {totalChildren} child{totalChildren === 1 ? "" : "ren"} · {donationCount} bringing donations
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
        storageKey="christmas-dinner-rsvps-column-visibility"
      />
    </div>
  );
}
