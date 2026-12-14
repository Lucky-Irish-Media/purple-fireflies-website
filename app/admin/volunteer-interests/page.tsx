import { redirect } from "next/navigation";
import { verifySession } from "@/app/lib/dal";
import { getVolunteerInterestSignups } from "@/app/lib/db";
import { VolunteerInterestsTable } from "@/app/admin/VolunteerInterestsTable";

export const metadata = {
  title: "Volunteer Interests | Purple Fireflies Admin",
};

export default async function VolunteerInterestsPage() {
  const session = await verifySession();
  if (session.role !== "admin") {
    redirect("/admin");
  }

  const submissions = await getVolunteerInterestSignups();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Volunteer Interests</h1>
        <p className="mt-2 text-sm text-text-secondary">
          General interest submissions from the Get Involved page. Mark each one as contacted or matched as you follow up.
        </p>
      </div>
      <VolunteerInterestsTable initialData={submissions} />
    </div>
  );
}
