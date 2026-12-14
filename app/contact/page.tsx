import { GeneralVolunteerInterestForm } from "@/components/GeneralVolunteerInterestForm";

export const metadata = {
  title: "Get Involved | Purple Fireflies",
  description:
    "Volunteer with Purple Fireflies: communication, collaboration outreach, tech support, pet program, fundraising, flyers and zines, and recruitment.",
};

const CONTACT_EMAIL = "info@purplefireflies.org";
const CONTACT_PHONE = "(740) 819-4003";
const CONTACT_PHONE_TEL = "tel:+17408194003";

export default function Contact() {
  return (
    <div className="flex flex-col flex-1 font-sans">
      <section style={{ background: "linear-gradient(160deg, #3b0764 0%, #5B21B6 45%, #7C3AED 100%)" }}>
        <div className="px-4 pt-16 pb-12 text-center">
          <div className="max-w-2xl mx-auto">
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white leading-tight mb-4">Get Involved</h1>
            <p className="text-lg leading-8" style={{ color: "rgba(255,255,255,0.75)", maxWidth: 560, margin: "0 auto" }}>
              Thank you for wanting to get involved! We are always in need of help in all forms.
              Please let us know what fits your interests and schedule.
            </p>
          </div>
        </div>
      </section>

      <section className="px-4 py-16 bg-white">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-bold text-foreground mb-3">Ways to Help</h2>
          <p className="text-lg text-text-secondary leading-relaxed mb-4" style={{ maxWidth: 640 }}>
            You do not have to choose one. Tap all the cards that interest you, then finish the short
            signup right here. We will read every note and chat with you about what fits best. If you
            want to help with the meal program please go to the{" "}
            <a href="/programs/meal-delivery" className="font-semibold underline transition-colors" style={{ color: "#7C3AED" }}>program page</a>{" "}
            to sign-up.
          </p>
          <GeneralVolunteerInterestForm />
        </div>
      </section>

      <section className="px-4 py-12">
        <div className="max-w-5xl mx-auto">
          <div className="rounded-xl p-6 sm:p-8 text-center" style={{ background: "rgba(124,58,237,0.06)", border: "1px solid rgba(124,58,237,0.12)" }}>
            <h2 className="text-2xl font-bold text-foreground mb-4">Contact Us Directly</h2>
            <p className="text-base text-text-secondary leading-relaxed mb-6" style={{ maxWidth: 640, margin: "0 auto" }}>Reach out by phone or email and we will get back to you.</p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
              <a href={CONTACT_PHONE_TEL} className="text-2xl font-bold transition-colors" style={{ color: "#7C3AED" }}>{CONTACT_PHONE}</a>
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-2xl font-bold transition-colors" style={{ color: "#7C3AED" }}>{CONTACT_EMAIL}</a>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}