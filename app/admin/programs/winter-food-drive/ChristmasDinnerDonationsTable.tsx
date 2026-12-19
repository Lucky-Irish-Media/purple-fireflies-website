"use client";

import { createColumnHelper, filterFns, type ColumnDef } from "@tanstack/react-table";
import type { ChristmasDinnerDonation } from "@/app/lib/definitions";
import { DataTable } from "@/app/admin/components/DataTable";
import { formatDateTime, formatPhone } from "@/app/admin/lib/utils";

const columnHelper = createColumnHelper<ChristmasDinnerDonation>();

const methodLabels: Record<string, string> = {
  pickup: "Request pickup",
  meetup: "Want to meet up",
};

export default function ChristmasDinnerDonationsTable({
  initialData,
}: {
  initialData: ChristmasDinnerDonation[];
}) {
  const pickupCount = initialData.filter((donation) => donation.method === "pickup").length;
  const meetupCount = initialData.filter((donation) => donation.method === "meetup").length;

  const columns = [
    columnHelper.accessor("email", {
      header: "Email",
      filterFn: filterFns.includesString,
      cell: (info) => <span className="text-text-secondary">{info.getValue()}</span>,
    }),
    columnHelper.accessor("phone", {
      header: "Phone",
      enableColumnFilter: false,
      cell: (info) => <span className="text-text-secondary">{info.getValue() ? formatPhone(info.getValue()!) : "-"}</span>,
    }),
    columnHelper.accessor("method", {
      header: "Donation Method",
      filterFn: filterFns.equals,
      cell: (info) => <span className="text-foreground font-medium">{methodLabels[info.getValue()] ?? info.getValue()}</span>,
    }),
    columnHelper.accessor("address", {
      header: "Pickup Address",
      enableColumnFilter: false,
      cell: (info) => <span className="text-text-secondary">{info.getValue() || "-"}</span>,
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
        {initialData.length} donation response{initialData.length === 1 ? "" : "s"} · {pickupCount} request pickup ·{" "}
        {meetupCount} want to meet up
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
