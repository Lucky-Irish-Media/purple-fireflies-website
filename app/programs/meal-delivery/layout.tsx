import ArchivedProgramBanner from "@/components/ArchivedProgramBanner";
import { getProgramWithStatus } from "@/app/lib/programs";

export default async function MealDeliveryProgramLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const program = await getProgramWithStatus("meal-delivery");
  return (
    <>
      {program.status === "archived" && (
        <ArchivedProgramBanner programName={program.publicLabel} />
      )}
      {children}
    </>
  );
}
