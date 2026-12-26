import ArchivedProgramBanner from "@/components/ArchivedProgramBanner";
import { getProgramWithStatus } from "@/app/lib/programs";

export default async function WinterFoodDriveProgramLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const program = await getProgramWithStatus("winter-food-drive");
  return (
    <>
      {program.status === "archived" && (
        <ArchivedProgramBanner programName={program.publicLabel} />
      )}
      {children}
    </>
  );
}
