import ArchivedProgramBanner from "@/components/ArchivedProgramBanner";
import { getProgramWithStatus } from "@/app/lib/programs";

export default async function LegalObserversProgramLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const program = await getProgramWithStatus("legal-observers");
  return (
    <>
      {program.status === "archived" && (
        <ArchivedProgramBanner programName={program.publicLabel} />
      )}
      {children}
    </>
  );
}
