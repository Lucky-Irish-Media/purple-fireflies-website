export const dynamic = "force-dynamic";

import Link from "next/link";
import AcceptableDonationsList from "@/components/AcceptableDonationsList";
import ChristmasDinnerRsvpForm from "@/components/ChristmasDinnerRsvpForm";
import ChristmasDinnerDonationForm from "@/components/ChristmasDinnerDonationForm";
import ProgramEndedNotice from "@/components/ProgramEndedNotice";
import { getProgramStatus } from "@/app/lib/programs";

export const metadata = {
  title: "Christmas Dinner RSVP | Purple Fireflies",
  description: "RSVP for the Winter Food Drive and Christmas Dinner on Christmas Day at The Plains United Methodist Church.",
};

export default async function ChristmasDinnerRsvpPage() {
  const isActive = (await getProgramStatus("winter-food-drive")) === "active";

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
          Join us for a Christmas meal on Christmas Day to build community through food!
        </p>
        <p className="text-lg text-text-secondary leading-relaxed">
          There will be good food, toys, and jackets available from the Love Light Movement, donated by the community. Purple Fireflies will bring cookies.
        </p>
        <p className="text-lg text-text-secondary leading-relaxed">
          Do you want to help people in your community by donating items? Bring it with you and put it under the tree! Stay and have a meal with some amazing people.
        </p>
        <p className="text-lg text-text-secondary leading-relaxed">
          Want to volunteer to help setup and prepare the meal? Sign up{" "}
          <a href="https://purplefireflies.org/programs/winter-food-drive/volunteer" className="font-medium text-primary hover:underline">
            here
          </a>
        </p>
        <p className="text-lg text-text-secondary leading-relaxed">
          If you can&apos;t make the dinner but want to donate items for the event, Purple Fireflies can arrange a pickup time on the 23rd or 24th.
        </p>
        <h2 className="text-xl font-bold text-foreground">Details</h2>
        <p className="text-lg text-text-secondary leading-relaxed">
          The Plains United Methodist Church
          <br />
          3 N Plains Rd, The Plains, OH 45780
          <br />
          5:00pm - 7:00pm
        </p>
      </div>

      <AcceptableDonationsList />

      {isActive ? (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-primary/10 bg-white p-6 shadow-sm">
            <ChristmasDinnerRsvpForm />
          </section>
          <section className="rounded-xl border border-primary/10 bg-white p-6 shadow-sm">
            <ChristmasDinnerDonationForm />
          </section>
        </div>
      ) : (
        <ProgramEndedNotice />
      )}
    </div>
  );
}
