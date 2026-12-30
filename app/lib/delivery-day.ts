export type DeliveryDay =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export const DELIVERY_DAYS: readonly DeliveryDay[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const DAY_FROM_INDEX: Record<number, DeliveryDay> = {
  0: "sunday",
  1: "monday",
  2: "tuesday",
  3: "wednesday",
  4: "thursday",
  5: "friday",
  6: "saturday",
};

export function getDeliveryDay(dateStr: string): DeliveryDay {
  const date = new Date(dateStr + "T00:00:00");
  return DAY_FROM_INDEX[date.getDay()] ?? "thursday";
}

export function formatDeliveryDay(day: DeliveryDay): string {
  return day.charAt(0).toUpperCase() + day.slice(1);
}

// Frozen service weeks are labeled by their Monday-Sunday date range rather
// than a custom name. `week_start` is the first day of the range.
export function formatFrozenWeekLabel(weekStart: string): string {
  const start = new Date(weekStart + "T00:00:00");
  if (isNaN(start.getTime())) return weekStart;
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const format = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${format(start)} - ${format(end)}`;
}

// The public hot-meal signup form only offers Wednesday/Thursday; admins can
// schedule any day, and frozen-meal driver availability can cover any day.
export function isStandardDeliveryDay(dateStr: string): boolean {
  const day = getDeliveryDay(dateStr);
  return day === "wednesday" || day === "thursday";
}

export type SelectableDriverSlot = "hot" | "frozen_morning" | "frozen_afternoon";
export type DriverDeliverySlot = "any" | SelectableDriverSlot;
export type FrozenDeliveryWindow = "morning" | "afternoon";

export const SELECTABLE_DRIVER_SLOTS: readonly SelectableDriverSlot[] = [
  "hot",
  "frozen_morning",
  "frozen_afternoon",
];

export const DRIVER_DELIVERY_SLOTS: readonly DriverDeliverySlot[] = [
  "any",
  ...SELECTABLE_DRIVER_SLOTS,
];

export const FROZEN_DELIVERY_WINDOWS: readonly FrozenDeliveryWindow[] = [
  "morning",
  "afternoon",
];

export function formatDriverSlot(slot: DriverDeliverySlot): string {
  switch (slot) {
    case "hot":
      return "Hot meal";
    case "frozen_morning":
      return "Frozen morning";
    case "frozen_afternoon":
      return "Frozen afternoon";
    case "any":
      return "Any time";
  }
}

export function formatDriverSlotShort(slot: DriverDeliverySlot): string {
  switch (slot) {
    case "hot":
      return "Hot";
    case "frozen_morning":
      return "Frozen AM";
    case "frozen_afternoon":
      return "Frozen PM";
    case "any":
      return "Any time";
  }
}

export function formatFrozenWindow(window: FrozenDeliveryWindow | null | undefined): string {
  if (window === "morning") return "Morning";
  if (window === "afternoon") return "Afternoon";
  return "Any time";
}

export function getFrozenSlotForWindow(window: FrozenDeliveryWindow): SelectableDriverSlot {
  return window === "morning" ? "frozen_morning" : "frozen_afternoon";
}

// Hot slots are only offered on Wednesday/Thursday. Frozen driver slots run
// Monday, Tuesday, Thursday, Friday, and Sunday (not Wednesday or Saturday).
// Admin/legacy 'any' rows still cover every day.
export function isFrozenDriverDayAllowed(dateStr: string): boolean {
  const day = getDeliveryDay(dateStr);
  return day !== "wednesday" && day !== "saturday";
}

export function isDriverSlotAllowedOnDate(dateStr: string, slot: DriverDeliverySlot): boolean {
  if (slot === "any") return true;
  if (slot === "hot") return isStandardDeliveryDay(dateStr);
  return isFrozenDriverDayAllowed(dateStr);
}

// Driver availability matches a meal signup when the driver signed up for the
// matching slot, the legacy/admin 'any' slot, or the signup has no window yet
// (older scheduled frozen requests) so either frozen slot is a candidate.
export function driverSlotMatchesMealSignup(
  slot: DriverDeliverySlot,
  mealKind: "hot" | "frozen",
  deliveryWindow: FrozenDeliveryWindow | null | undefined,
): boolean {
  if (slot === "any") return true;
  if (mealKind === "hot") return slot === "hot";
  if (deliveryWindow === "morning") return slot === "frozen_morning";
  if (deliveryWindow === "afternoon") return slot === "frozen_afternoon";
  return slot === "frozen_morning" || slot === "frozen_afternoon";
}

export function formatDriverAvailabilityLabel(dateStr: string, slot: DriverDeliverySlot): string {
  const date = new Date(dateStr + "T00:00:00");
  const dateLabel = isNaN(date.getTime())
    ? dateStr
    : date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  return `${dateLabel} (${formatDriverSlot(slot)})`;
}

export interface DeliveryDaySchedule {
  location: string | null;
  shortLocation: string | null;
  time: string | null;
}

const SCHEDULED_DAYS: Partial<Record<DeliveryDay, DeliveryDaySchedule>> = {
  wednesday: {
    location: "Episcopal Church of the Good Shepherd, 64 University Terrace, Athens, OH 45701",
    shortLocation: "Episcopal Church",
    time: "12:00pm",
  },
  thursday: {
    location: "United Campus Ministries, 18 N College St, Athens, OH 45701",
    shortLocation: "UCM",
    time: "5:00pm",
  },
};

// All Wednesdays except the first of the month use the UCM pickup location
// (same as Thursday) while keeping the Wednesday 12:00pm pickup time.
const OTHER_WEDNESDAY_SCHEDULE: DeliveryDaySchedule = {
  location: "United Campus Ministries, 18 N College St, Athens, OH 45701",
  shortLocation: "UCM",
  time: "12:00pm",
};

// The first weekday of a given type in a month always falls on a day between
// the 1st and the 7th, so a date with day-of-month <= 7 is the first one.
function isFirstWeekdayOfMonth(dateStr: string, day: DeliveryDay): boolean {
  const date = new Date(dateStr + "T00:00:00");
  return getDeliveryDay(dateStr) === day && date.getDate() <= 7;
}

// Wednesdays and Thursdays have a fixed pickup schedule. Other days have no
// published pickup info yet, so emails fall back to a generic message.
export function getDeliveryDaySchedule(day: DeliveryDay): DeliveryDaySchedule {
  return (
    SCHEDULED_DAYS[day] ?? { location: null, shortLocation: null, time: null }
  );
}

// Date-aware variant: Wednesday pickup location depends on the week of the
// month (first Wednesday keeps the Episcopal Church pickup; all other
// Wednesdays use the UCM pickup like Thursday).
export function getDeliveryDayScheduleForDate(dateStr: string): DeliveryDaySchedule {
  const day = getDeliveryDay(dateStr);
  if (day === "wednesday" && !isFirstWeekdayOfMonth(dateStr, "wednesday")) {
    return OTHER_WEDNESDAY_SCHEDULE;
  }
  return getDeliveryDaySchedule(day);
}

const CAP_BY_DAY: Record<DeliveryDay, number> = {
  monday: 40,
  friday: 40,
  tuesday: 15,
  wednesday: 15,
  thursday: 15,
  saturday: 15,
  sunday: 15,
};

export function getMealsCapForDay(day: DeliveryDay): number {
  return CAP_BY_DAY[day];
}

export function getMealsCapForDate(dateStr: string): number {
  return getMealsCapForDay(getDeliveryDay(dateStr));
}
