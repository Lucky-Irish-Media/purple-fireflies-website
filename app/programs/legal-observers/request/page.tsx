import { LegalObserverRequestForm } from "@/components/LegalObserverRequestForm";
import ProgramEndedNotice from "@/components/ProgramEndedNotice";
import { getProgramStatus } from "@/app/lib/programs";

export const metadata = {
  title: "Request Legal Observer Coverage | Purple Fireflies",
  description: "Request Legal Observer coverage for your protest, action, or community event.",
};

export default async function LegalObserverRequestPage() {
  const isActive = (await getProgramStatus("legal-observers")) === "active";

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      {isActive ? (
        <LegalObserverRequestForm />
      ) : (
        <>
          <h1 className="mb-6 text-4xl font-bold">Request Legal Observer Coverage</h1>
          <ProgramEndedNotice />
        </>
      )}
    </main>
  );
}
