"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { createColumnHelper, type ColumnDef } from "@tanstack/react-table";
import type { ProgramStatus, ProgramWithStatus } from "@/app/lib/programs";
import {
  updateProgramStatusAction,
  type ProgramsActionState,
} from "@/app/actions/admin-programs";
import { DataTable } from "./components/DataTable";
import { Modal } from "./components/Modal";
import { formatDateOnly, getProgramStatusBadge } from "./lib/utils";

const columnHelper = createColumnHelper<ProgramWithStatus>();

export default function ProgramsTable({
  initialPrograms,
  canManage,
}: {
  initialPrograms: ProgramWithStatus[];
  canManage: boolean;
}) {
  const [programs, setPrograms] = useState(initialPrograms);
  const [confirm, setConfirm] = useState<{
    program: ProgramWithStatus;
    nextStatus: ProgramStatus;
  } | null>(null);
  const [actionMessage, setActionMessage] = useState<{
    text: string;
    success: boolean;
  } | null>(null);

  const [, formAction, pending] = useActionState<ProgramsActionState, FormData>(
    async (_prev, formData) => {
      const result = await updateProgramStatusAction(_prev, formData);
      if (result?.programs) {
        setPrograms(result.programs);
        setConfirm(null);
      }
      if (result?.message) {
        setActionMessage({
          text: result.message,
          success: Boolean(result.success),
        });
      }
      return result;
    },
    undefined,
  );

  const activePrograms = programs.filter((program) => program.status === "active");
  const archivedPrograms = programs.filter((program) => program.status === "archived");

  const columns = useMemo(() => [
    columnHelper.accessor((row) => row.adminLabel, {
      id: "name",
      header: "Name",
      cell: (info) => (
        <span className="text-foreground font-medium">{info.getValue()}</span>
      ),
    }),
    columnHelper.accessor((row) => row.publicLabel, {
      id: "public_label",
      header: "Public Name",
      cell: (info) => (
        <span className="text-text-secondary">{info.getValue()}</span>
      ),
    }),
    columnHelper.accessor((row) => row.typeLabel, {
      id: "type",
      header: "Type",
      cell: (info) => (
        <span className="text-text-secondary">{info.getValue()}</span>
      ),
    }),
    columnHelper.accessor((row) => row.status, {
      id: "status",
      header: "Status",
      cell: (info) => getProgramStatusBadge(info.getValue()),
    }),
    columnHelper.accessor((row) => row.archivedAt, {
      id: "archived_at",
      header: "Archived",
      cell: (info) => (
        <span className="text-text-secondary">
          {info.getValue() ? formatDateOnly(info.getValue()!) : "—"}
        </span>
      ),
    }),
    columnHelper.display({
      id: "actions",
      header: "Actions",
      cell: (info) => {
        const program = info.row.original;
        return (
          <div className="flex items-center gap-2">
            <Link
              href={program.adminHref}
              className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
            >
              Open
            </Link>
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setActionMessage(null);
                  setConfirm({
                    program,
                    nextStatus: program.status === "active" ? "archived" : "active",
                  });
                }}
                className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/5 transition-colors"
              >
                {program.status === "active" ? "Archive" : "Reactivate"}
              </button>
            )}
          </div>
        );
      },
    }),
  ] as const, [canManage]);

  const typedColumns = columns as unknown as ColumnDef<ProgramWithStatus, unknown>[];
  const tableProps = {
    columns: typedColumns,
    enableSorting: true,
    enableFiltering: false,
    enablePagination: false,
    enableGlobalFilter: false,
    enableColumnPinning: true,
    initialColumnPinning: { left: ["name"], right: ["actions"] },
  };

  return (
    <div className="space-y-8">
      {actionMessage && (
        <p
          className={`text-sm ${
            actionMessage.success ? "text-green-600" : "text-red-500"
          }`}
          role={actionMessage.success ? "status" : "alert"}
        >
          {actionMessage.text}
        </p>
      )}

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-foreground">Active Programs</h2>
        <DataTable data={activePrograms} {...tableProps} />
      </section>

      <section id="archived" className="space-y-4 scroll-mt-20">
        <h2 className="text-xl font-bold text-foreground">Archived Programs</h2>
        <p className="text-sm text-text-secondary">
          Archived programs stay available in admin with all of their data. Their
          public pages remain online with an ended banner and are listed under
          Past Programs on the public programs page.
        </p>
        {archivedPrograms.length === 0 ? (
          <p className="text-sm text-text-secondary">No archived programs.</p>
        ) : (
          <DataTable data={archivedPrograms} {...tableProps} />
        )}
      </section>

      <Modal
        open={confirm !== null}
        onClose={() => {
          if (!pending) setConfirm(null);
        }}
        title={
          confirm?.nextStatus === "archived"
            ? `Archive ${confirm.program.adminLabel}?`
            : `Reactivate ${confirm?.program.adminLabel}?`
        }
      >
        {confirm && (
          <form action={formAction} className="space-y-4">
            <input type="hidden" name="slug" value={confirm.program.slug} />
            <input type="hidden" name="status" value={confirm.nextStatus} />
            <p className="text-sm leading-relaxed text-text-secondary">
              {confirm.nextStatus === "archived"
                ? `${confirm.program.publicLabel} will be removed from the active public program lists and moved to Past Programs. Its page will stay online with an ended banner, and public forms will stop accepting submissions. Admin access and all data stay unchanged.`
                : `${confirm.program.publicLabel} will return to the active public program lists and its public forms will accept submissions again.`}
            </p>
            {actionMessage && !actionMessage.success && (
              <p className="text-sm text-red-500" role="alert">
                {actionMessage.text}
              </p>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirm(null)}
                disabled={pending}
                className="rounded-lg border border-primary/10 px-4 py-2 text-sm font-medium text-foreground hover:bg-primary/5 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending}
                className={`rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-50 ${
                  confirm.nextStatus === "archived"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-primary hover:bg-primary-dark"
                }`}
              >
                {pending
                  ? "Saving..."
                  : confirm.nextStatus === "archived"
                  ? "Archive Program"
                  : "Reactivate Program"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
