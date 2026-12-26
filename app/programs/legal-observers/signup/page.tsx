import { LegalObserverSignupForm } from "@/components/LegalObserverSignupForm";
import ProgramEndedNotice from "@/components/ProgramEndedNotice";
import { getProgramStatus } from "@/app/lib/programs";

export const metadata = {
  title: "Legal Observer Signup | Purple Fireflies",
  description: "Sign up to become a trained Legal Observer and help document government conduct at protests.",
};

export default async function LegalObserverSignupPage() {
  const isActive = (await getProgramStatus("legal-observers")) === "active";

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      {isActive ? (
        <LegalObserverSignupForm />
      ) : (
        <>
          <h1 className="mb-6 text-4xl font-bold">Legal Observer Signup</h1>
          <ProgramEndedNotice />
        </>
      )}
    </main>
  );
}
