const DONATION_GROUPS = [
  {
    heading: "Toiletries",
    items: [
      "Toothpaste",
      "Toothbrush",
      "Deodorant",
      "Feminine hygiene",
      "Shampoo",
      "Conditioner",
    ],
  },
  {
    heading: "Clothing and supplies",
    items: [
      "Socks",
      "Blankets",
      "Sleeping bags",
      "Backpacks",
      "Hand warmers",
      "Jackets",
      "Gloves",
      "Beanies",
    ],
  },
];

export default function AcceptableDonationsList({
  headingLevel = "h2",
}: {
  headingLevel?: "h2" | "h3";
}) {
  const Heading = headingLevel;
  const SubHeading = headingLevel === "h3" ? "h4" : "h3";
  return (
    <section className="space-y-4">
      <Heading className="text-xl font-bold text-foreground">Acceptable Donations</Heading>
      <p className="text-lg text-text-secondary leading-relaxed">
        All donations will be given to Love Light to be available at their Chauncey location, the Light House.
      </p>
      <p className="rounded-lg border border-blue-200 border-l-4 border-l-blue-500 bg-blue-50 p-3 text-sm font-bold text-black">
        All clothes should be in good condition and gently used.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {DONATION_GROUPS.map((group) => (
          <div key={group.heading} className="rounded-lg border border-primary/10 p-4">
            <SubHeading className="mb-2 text-base font-semibold text-foreground">{group.heading}</SubHeading>
            <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
              {group.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
