import MealDeliveryTabs from "./MealDeliveryTabs";
import {
  getMealSignupsWithAssignments,
  getDriverVolunteers,
  getAlwaysAvailableDriverOptions,
  getDeliverySignups,
  getWaitlistEntries,
  getMealSignupCountsByDate,
  getClosedDeliveryDates,
  getParticipantChangeLogs,
  getFrozenServiceWeeks,
  getFrozenMealRequests,
  getBlackoutDeliveryDates,
  getPartnerLocations,
  getPartnerDropoffs,
} from "@/app/lib/db";
import { getDeliveryDay } from "@/app/lib/delivery-day";
import type { DeliveryDayOverview } from "./DeliveryDaysTable";

function getUpcomingDeliveryDays(weeksAhead = 4): Omit<DeliveryDayOverview, "count" | "closed" | "blackout" | "blackout_reason">[] {
  const days: Omit<DeliveryDayOverview, "count" | "closed" | "blackout" | "blackout_reason">[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const max = new Date(today);
  max.setDate(today.getDate() + weeksAhead * 7);
  for (let d = new Date(today); d <= max; d.setDate(d.getDate() + 1)) {
    const deliveryDate = d.toISOString().split("T")[0];
    days.push({
      delivery_date: deliveryDate,
      delivery_day: getDeliveryDay(deliveryDate),
    });
  }
  return days;
}

export default async function AdminMealDeliveryPage() {
  const [
    mealSignups,
    driverVolunteers,
    alwaysAvailableDrivers,
    deliverySignups,
    waitlistEntries,
    dateCounts,
    closedDates,
    changeLogs,
    frozenWeeks,
    frozenRequests,
    blackoutDates,
    partnerLocations,
    partnerDropoffs,
  ] = await Promise.all([
    getMealSignupsWithAssignments(),
    getDriverVolunteers(),
    getAlwaysAvailableDriverOptions(),
    getDeliverySignups(),
    getWaitlistEntries(),
    getMealSignupCountsByDate(),
    getClosedDeliveryDates(),
    getParticipantChangeLogs(),
    getFrozenServiceWeeks(),
    getFrozenMealRequests(),
    getBlackoutDeliveryDates(),
    getPartnerLocations(),
    getPartnerDropoffs(),
  ]);

  const blackoutMap = new Map(blackoutDates.map((b) => [b.delivery_date, b.reason]));
  const deliveryDays: DeliveryDayOverview[] = getUpcomingDeliveryDays().map((d) => ({
    ...d,
    count: dateCounts[d.delivery_date] ?? 0,
    closed: closedDates.includes(d.delivery_date),
    blackout: blackoutMap.has(d.delivery_date),
    blackout_reason: blackoutMap.get(d.delivery_date) ?? null,
  }));

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-foreground">
        Meal Delivery
      </h1>
      <MealDeliveryTabs
        mealSignups={mealSignups}
        driverVolunteers={driverVolunteers}
        alwaysAvailableDrivers={alwaysAvailableDrivers}
        deliverySignups={deliverySignups}
        waitlistEntries={waitlistEntries}
        deliveryDays={deliveryDays}
        changeLogs={changeLogs}
        frozenWeeks={frozenWeeks}
        frozenRequests={frozenRequests}
        blackoutDates={blackoutDates}
        partnerLocations={partnerLocations}
        partnerDropoffs={partnerDropoffs}
      />
    </div>
  );
}
