export const INTEREST_VALUES = [
  "communication",
  "collaborations",
  "tech-support",
  "pet-program",
  "fundraising",
  "flyers-zines",
  "recruitment",
  "not-sure",
] as const;

export type InterestValue = (typeof INTEREST_VALUES)[number];

export const INTEREST_OPTIONS: { value: InterestValue; label: string; icon: string }[] = [
  { value: "communication", label: "Communication, newsletter, and social media", icon: "📣" },
  { value: "collaborations", label: "Reaching out to other organizations for collaborations", icon: "🤝" },
  { value: "tech-support", label: "Tech support", icon: "💻" },
  { value: "pet-program", label: "Pet program", icon: "🐾" },
  { value: "fundraising", label: "Fundraising", icon: "💛" },
  { value: "flyers-zines", label: "Flyers and zines", icon: "📄" },
  { value: "recruitment", label: "Recruitment", icon: "🌱" },
  { value: "not-sure", label: "Not sure yet, let's talk", icon: "💬" },
];

export const TIME_COMMITMENT_VALUES = [
  "once-in-a-while",
  "few-hours-month",
  "few-hours-week",
  "whatever-fits",
] as const;

export type TimeCommitmentValue = (typeof TIME_COMMITMENT_VALUES)[number];

export const TIME_COMMITMENT_OPTIONS: { value: TimeCommitmentValue; label: string }[] = [
  { value: "once-in-a-while", label: "Once in a while" },
  { value: "few-hours-month", label: "A few hours a month" },
  { value: "few-hours-week", label: "A few hours a week" },
  { value: "whatever-fits", label: "Whatever fits" },
];

export function interestLabel(value: InterestValue): string {
  return INTEREST_OPTIONS.find((option) => option.value === value)?.label ?? value;
}
