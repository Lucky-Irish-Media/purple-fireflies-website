"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createColumnHelper, filterFns, type ColumnDef } from "@tanstack/react-table";
import type { VolunteerInterest, VolunteerInterestStatus } from "@/app/lib/definitions";
import { INTEREST_OPTIONS, TIME_COMMITMENT_OPTIONS, interestLabel, type InterestValue } from "@/app/lib/volunteer-interests";
import { updateVolunteerInterestStatusAction } from "@/app/actions/admin-volunteer-interest";
import { DataTable } from "./components/DataTable";
import { formatDateTime, formatPhone, getVolunteerInterestStatusBadge } from "./lib/utils";

const columnHelper = createColumnHelper<VolunteerInterest>();

const STATUS_OPTIONS: { value: VolunteerInterestStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "matched", label: "Matched" },
];

function parseInterests(raw: string): InterestValue[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is InterestValue =>
      INTEREST_OPTIONS.some((option) => option.value === value)
    );
  } catch {
    return raw ? [raw as InterestValue] : [];
  }
}

function timeCommitmentLabel(value: string): string {
  return TIME_COMMITMENT_OPTIONS.find((option) => option.value === value)?.label ?? value;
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
      <option value="new">New</option>
      <option value="contacted">Contacted</option>
      <option value="matched">Matched</option>
    </select>
  );
}

export function VolunteerInterestsTable({ initialData }: { initialData: VolunteerInterest[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [actionMessage, setActionMessage] = useState("");

  function changeStatus(id: number, status: VolunteerInterestStatus) {
    startTransition(async () => {
      const result = await updateVolunteerInterestStatusAction(id, status);
      setActionMessage(result.message ?? "");
      if (result.success) router.refresh();
    });
  }

  const columns: ColumnDef<VolunteerInterest, any>[] = [
    columnHelper.accessor("name", {
      header: "Name",
      filterFn: filterFns.includesString,
      cell: (info) => <span className="font-medium text-foreground">{info.getValue()}</span>,
    }),
    columnHelper.accessor("email", {
      header: "Email",
      filterFn: filterFns.includesString,
      cell: (info) => <span className="text-text-secondary">{info.getValue()}</span>,
    }),
    columnHelper.accessor("phone", {
      header: "Phone",
      enableColumnFilter: false,
      cell: (info) => <span className="text-text-secondary">{formatPhone(info.getValue())}</span>,
    }),
    columnHelper.accessor("interests", {
      header: "Interests",
      filterFn: filterFns.includesString,
      cell: (info) => (
        <div className="flex flex-wrap gap-1">
          {parseInterests(info.getValue()).map((value) => (
            <span key={value} className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-foreground">
              {interestLabel(value)}
            </span>
          ))}
        </div>
      ),
    }),
    columnHelper.accessor("time_commitment", {
      header: "Time",
      enableColumnFilter: false,
      cell: (info) => <span className="text-text-secondary">{timeCommitmentLabel(info.getValue())}</span>,
    }),
    columnHelper.accessor("comments", {
      header: "Note",
      enableColumnFilter: false,
      cell: (info) => <span className="text-text-secondary">{info.getValue() || "-"}</span>,
    }),
    columnHelper.accessor("status", {
      header: "Status",
      filterFn: filterFns.equals,
      meta: { filterComponent: StatusFilter },
      cell: (info) => getVolunteerInterestStatusBadge(info.getValue()),
    }),
    columnHelper.accessor("created_at", {
      header: "Submitted",
      enableColumnFilter: false,
      cell: (info) => <span className="text-text-secondary">{formatDateTime(info.getValue())}</span>,
    }),
    columnHelper.display({
      id: "actions",
      header: "Actions",
      enableColumnFilter: false,
      cell: (info) => (
        <div className="flex flex-wrap gap-1">
          {STATUS_OPTIONS.filter((option) => option.value !== info.row.original.status).map((option) => (
            <button
              key={option.value}
              type="button"
              disabled={isPending}
              onClick={() => changeStatus(info.row.original.id, option.value)}
              className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors disabled:opacity-50"
            >
              {option.label}
            </button>
          ))}
        </div>
      ),
    }),
  ];

  return (
    <div className="space-y-4">
      {actionMessage && <p className="text-sm text-text-secondary" role="status">{actionMessage}</p>}
      <DataTable
        data={initialData}
        columns={columns}
        enableSorting
        enableFiltering
        enablePagination
        enableGlobalFilter
        enableColumnPinning
        enableColumnResizing
        enableFacetedFilters
        initialColumnPinning={{ left: ["name"], right: ["actions"] }}
        pageSize={15}
        storageKey="volunteer-interests-column-visibility"
      />
    </div>
  );
}
