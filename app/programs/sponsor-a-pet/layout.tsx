import ArchivedProgramBanner from "@/components/ArchivedProgramBanner";
import { getProgramWithStatus } from "@/app/lib/programs";

export default async function SponsorAPetProgramLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const program = await getProgramWithStatus("community-pets");
  return (
    <>
      {program.status === "archived" && (
        <ArchivedProgramBanner programName={program.publicLabel} />
      )}
      {children}
    </>
  );
}
