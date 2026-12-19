export const dynamic = "force-dynamic";

import Link from "next/link";
import AcceptableDonationsList from "@/components/AcceptableDonationsList";
import ChristmasDinnerRsvpForm from "@/components/ChristmasDinnerRsvpForm";
import ChristmasDinnerDonationForm from "@/components/ChristmasDinnerDonationForm";

export const metadata = {
  title: "Christmas Dinner RSVP | Purple Fireflies",
  description: "RSVP for the Winter Food Drive and Christmas Dinner on Christmas Day at The Plains United Methodist Church.",
};

export default function ChristmasDinnerRsvpPage() {
  return (
    <div className="max-w-5xl mx-auto p-6 space-y-8">
      <p>
        <Link href="/programs/winter-food-drive" className="text-sm font-medium text-primary hover:underline">
          ← Back to Winter Food Drive and Christmas Dinner
        </Link>
      </p>

      <div className="space-y-4">
        <h1 className="text-3xl font-bold text-foreground">Christmas Dinner</h1>
        <p className="text-lg text-text-secondary leading-relaxed">
          Join us for a Christmas dinner on Christmas Day. We will be serving a free dinner, with gifts for the children and winter items for the adults. Time: TBA.
        </p>
        <p className="text-lg text-text-secondary leading-relaxed">
          The Plains United Methodist Church
          <br />
          3 N Plains Rd, The Plains, OH 45780
        </p>
      </div>

      <AcceptableDonationsList />

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-primary/10 bg-white p-6 shadow-sm">
          <ChristmasDinnerRsvpForm />
        </section>
        <section className="rounded-xl border border-primary/10 bg-white p-6 shadow-sm">
          <ChristmasDinnerDonationForm />
        </section>
      </div>
    </div>
  );
}
