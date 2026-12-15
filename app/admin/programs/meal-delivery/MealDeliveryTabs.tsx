"use client";

import { useState } from "react";
import type {
  MealSignupWithAssignment,
  DriverVolunteerWithParticipant,
  WaitlistEntryWithParticipant,
  DeliverySignupOverview,
  ParticipantChangeLog,
  FrozenServiceWeekWithCount,
  FrozenMealRequestWithDetails,
  BlackoutDeliveryDate,
} from "@/app/lib/definitions";
import type { AlwaysAvailableDriverOption } from "@/app/lib/always-available-drivers";
import MealSignupsTable from "../../MealSignupsTable";
import DriverVolunteersTable from "../../DriverVolunteersTable";
import { WaitlistTable } from "../../WaitlistTable";
import DeliverySignupsTable from "../../DeliverySignupsTable";
import FrozenMealsTable from "../../FrozenMealsTable";
import { DeliveryDaysTable, type DeliveryDayOverview } from "./DeliveryDaysTable";
import ChangeHistoryTable from "./ChangeHistoryTable";

type TabKey = "signups" | "volunteers" | "delivery-signups" | "waitlist" | "frozen-meals" | "delivery-days" | "change-history";

interface Tab {
  key: TabKey;
  label: string;
}

const tabs: Tab[] = [
  { key: "signups", label: "Meal Signups" },
  { key: "volunteers", label: "Driver Volunteers" },
  { key: "delivery-signups", label: "Delivery Signups" },
  { key: "waitlist", label: "Waitlist" },
  { key: "frozen-meals", label: "Frozen Meals" },
  { key: "delivery-days", label: "Delivery Days" },
  { key: "change-history", label: "Info Changes" },
];

interface Props {
  mealSignups: MealSignupWithAssignment[];
  driverVolunteers: DriverVolunteerWithParticipant[];
  alwaysAvailableDrivers: AlwaysAvailableDriverOption[];
  deliverySignups: DeliverySignupOverview[];
  waitlistEntries: WaitlistEntryWithParticipant[];
  deliveryDays: DeliveryDayOverview[];
  changeLogs: ParticipantChangeLog[];
  frozenWeeks: FrozenServiceWeekWithCount[];
  frozenRequests: FrozenMealRequestWithDetails[];
  blackoutDates: BlackoutDeliveryDate[];
}

export default function MealDeliveryTabs({
  mealSignups,
  driverVolunteers,
  alwaysAvailableDrivers,
  deliverySignups,
  waitlistEntries,
  deliveryDays,
  changeLogs,
  frozenWeeks,
  frozenRequests,
  blackoutDates,
}: Props) {
  const [activeTab, setActiveTab] = useState<TabKey>("signups");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? "bg-primary text-white"
                : "bg-card border border-primary/10 text-text-secondary hover:bg-primary/5 hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "signups" && (
        <section>
          <MealSignupsTable initialData={mealSignups} drivers={driverVolunteers} alwaysAvailableDrivers={alwaysAvailableDrivers} />
        </section>
      )}

      {activeTab === "volunteers" && (
        <section>
          <DriverVolunteersTable initialData={driverVolunteers} />
        </section>
      )}

      {activeTab === "waitlist" && (
        <section>
          <WaitlistTable initialData={waitlistEntries} frozenWeeks={frozenWeeks} />
        </section>
      )}

      {activeTab === "delivery-signups" && (
        <section>
          <DeliverySignupsTable initialData={deliverySignups} />
        </section>
      )}

      {activeTab === "frozen-meals" && (
        <section>
          <FrozenMealsTable initialWeeks={frozenWeeks} initialRequests={frozenRequests} />
        </section>
      )}

      {activeTab === "delivery-days" && (
        <section>
          <DeliveryDaysTable initialData={deliveryDays} blackoutDates={blackoutDates} />
        </section>
      )}

      {activeTab === "change-history" && (
        <section>
          <ChangeHistoryTable initialData={changeLogs} />
        </section>
      )}
    </div>
  );
}
