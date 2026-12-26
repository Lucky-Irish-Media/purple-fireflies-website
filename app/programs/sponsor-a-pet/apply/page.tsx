import { SponsorAPetSignupForm } from "@/components/SponsorAPetSignupForm";
import ProgramEndedNotice from "@/components/ProgramEndedNotice";
import { getProgramStatus } from "@/app/lib/programs";

export const metadata = {
  title: "Apply to Sponsor a Pet | Purple Fireflies",
  description: "Apply to have your pet considered for the Sponsor a Pet Program.",
};

export default async function SponsorAPetApplyPage() {
  const isActive = (await getProgramStatus("community-pets")) === "active";

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      {isActive ? (
        <SponsorAPetSignupForm />
      ) : (
        <>
          <h1 className="mb-6 text-4xl font-bold">Apply to Sponsor a Pet</h1>
          <ProgramEndedNotice />
        </>
      )}
    </main>
  );
}
