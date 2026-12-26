import { verifySession } from "@/app/lib/dal";
import { getProgramsWithStatus } from "@/app/lib/programs";
import ProgramsTable from "@/app/admin/ProgramsTable";

export const dynamic = "force-dynamic";

export default async function AdminProgramsPage() {
  const session = await verifySession();
  const programs = await getProgramsWithStatus();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Programs</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Active programs appear on the public site. Archived programs stay
          online with an ended banner and are listed under Past Programs.
        </p>
      </div>
      <ProgramsTable
        initialPrograms={programs}
        canManage={session.role === "admin"}
      />
    </div>
  );
}
