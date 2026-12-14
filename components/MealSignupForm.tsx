"use client";

import { useActionState, useMemo, useState } from "react";
import { submitMealSignup } from "@/app/actions/meal-signup";
import type { MealSignupFormState, FrozenServiceWeekWithCount } from "@/app/lib/definitions";
import { LookupModal } from "@/components/LookupModal";
import { getMealsCapForDate, isHolidayClosure } from "@/app/lib/delivery-day";

const stateOptions = [
  { value: "AL", label: "AL" }, { value: "AK", label: "AK" }, { value: "AZ", label: "AZ" }, { value: "AR", label: "AR" },
  { value: "CA", label: "CA" }, { value: "CO", label: "CO" }, { value: "CT", label: "CT" }, { value: "DE", label: "DE" },
  { value: "FL", label: "FL" }, { value: "GA", label: "GA" }, { value: "HI", label: "HI" }, { value: "ID", label: "ID" },
  { value: "IL", label: "IL" }, { value: "IN", label: "IN" }, { value: "IA", label: "IA" }, { value: "KS", label: "KS" },
  { value: "KY", label: "KY" }, { value: "LA", label: "LA" }, { value: "ME", label: "ME" }, { value: "MD", label: "MD" },
  { value: "MA", label: "MA" }, { value: "MI", label: "MI" }, { value: "MN", label: "MN" }, { value: "MS", label: "MS" },
  { value: "MO", label: "MO" }, { value: "MT", label: "MT" }, { value: "NE", label: "NE" }, { value: "NV", label: "NV" },
  { value: "NH", label: "NH" }, { value: "NJ", label: "NJ" }, { value: "NM", label: "NM" }, { value: "NY", label: "NY" },
  { value: "NC", label: "NC" }, { value: "ND", label: "ND" }, { value: "OH", label: "OH" }, { value: "OK", label: "OK" },
  { value: "OR", label: "OR" }, { value: "PA", label: "PA" }, { value: "RI", label: "RI" }, { value: "SC", label: "SC" },
  { value: "SD", label: "SD" }, { value: "TN", label: "TN" }, { value: "TX", label: "TX" }, { value: "UT", label: "UT" },
  { value: "VT", label: "VT" }, { value: "VA", label: "VA" }, { value: "WA", label: "WA" }, { value: "WV", label: "WV" },
  { value: "WI", label: "WI" }, { value: "WY", label: "WY" },
];

function generateDeliveryDateOptions(blackoutDates: Set<string>) {
  const options: { value: string; label: string }[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const minDate = new Date(today);
  minDate.setDate(today.getDate() + 7);

  const maxDate = new Date(today);
  maxDate.setDate(today.getDate() + 14);

  for (let d = new Date(minDate); d <= maxDate; d.setDate(d.getDate() + 1)) {
    const dayOfWeek = d.getDay();
    const dateStr = d.toISOString().split("T")[0];
    if (isHolidayClosure(dateStr)) continue;
    if (blackoutDates.has(dateStr)) continue;
    if (dayOfWeek === 3) {
      options.push({
        value: dateStr,
        label: `Wednesday, ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })} at 12:00 PM`,
      });
    } else if (dayOfWeek === 4) {
      options.push({
        value: dateStr,
        label: `Thursday, ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })} at 5:00 PM`,
      });
    }
  }

  return options;
}

function isFirstWednesday(dateStr: string): boolean {
  const date = new Date(dateStr + "T00:00:00");
  return date.getDay() === 3 && date.getDate() <= 7;
}


export function MealSignupForm({
  dateCounts = {},
  closedDates = [],
  frozenWeeks = [],
  blackoutDates = [],
}: {
  dateCounts?: Record<string, number>;
  closedDates?: string[];
  frozenWeeks?: FrozenServiceWeekWithCount[];
  blackoutDates?: string[];
}) {
  const [state, formAction, isPending] = useActionState(submitMealSignup, undefined as MealSignupFormState);
  const [showLookup, setShowLookup] = useState(false);
  const [regularQty, setRegularQty] = useState(1);
  const [veganQty, setVeganQty] = useState(0);
  const [frozenPlateQty, setFrozenPlateQty] = useState(1);

  const totalMeals = regularQty + veganQty;
  const totalInvalid = totalMeals > 2;

  const deliveryDateOptions = useMemo(
    () => generateDeliveryDateOptions(new Set(blackoutDates)),
    [blackoutDates],
  );
  const hasHotDates = deliveryDateOptions.length > 0;

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="mb-6 text-3xl font-bold text-foreground">Meal Delivery Signup</h2>
      <p className="mb-8 text-lg text-text-secondary">
        Select your preferred delivery window for the next weekly meal service. Signup for the meals open 7 days
        before the day of service. Signup is limited to 2 meals per household.
      </p>
      <p className="mb-8 text-lg text-text-secondary">
        If you are more than 20 minutes from the meal pickup location, we may contact you to let you know we do not
        have a driver available that can accommodate the request.
      </p>
      <p className="mb-8 text-lg text-text-secondary">
        During holiday weeks when hot meal delivery pauses, you can request frozen meal plates below. Frozen meal
        delivery dates are assigned later by our coordinators.
      </p>

      <p className="mb-8">
        <button type="button" onClick={() => setShowLookup(true)} className="text-sm font-medium text-primary hover:underline">
          Look up my existing signups →
        </button>
      </p>

      <form action={formAction} className="space-y-6" noValidate>
        <div className="space-y-2">
          <label htmlFor="name" className="block text-sm font-medium text-foreground">
            Full Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            id="name"
            name="name"
            required
            className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
              state?.errors?.name ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
            }`}
            aria-invalid={state?.errors?.name ? "true" : "false"}
            aria-describedby={state?.errors?.name ? "name-error" : undefined}
          />
          {state?.errors?.name && (
            <p id="name-error" className="text-sm text-red-500" role="alert">
              {state.errors.name[0]}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="email" className="block text-sm font-medium text-foreground">
            Email Address <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            id="email"
            name="email"
            required
            className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
              state?.errors?.email ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
            }`}
            aria-invalid={state?.errors?.email ? "true" : "false"}
            aria-describedby={state?.errors?.email ? "email-error" : undefined}
          />
          {state?.errors?.email && (
            <p id="email-error" className="text-sm text-red-500" role="alert">
              {state.errors.email[0]}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="phone" className="block text-sm font-medium text-foreground">
            Phone Number <span className="text-red-500">*</span>
          </label>
          <input
            type="tel"
            id="phone"
            name="phone"
            required
            placeholder="(555) 123-4567"
            className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
              state?.errors?.phone ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
            }`}
            aria-invalid={state?.errors?.phone ? "true" : "false"}
            aria-describedby={state?.errors?.phone ? "phone-error" : undefined}
          />
          {state?.errors?.phone && (
            <p id="phone-error" className="text-sm text-red-500" role="alert">
              {state.errors.phone[0]}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="contactMethod" className="block text-sm font-medium text-foreground">
            What is the best way to contact you? <span className="text-red-500">*</span>
          </label>
          <select
            id="contactMethod"
            name="contactMethod"
            required
            defaultValue="call"
            className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground ${
              state?.errors?.contactMethod ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
            }`}
            aria-invalid={state?.errors?.contactMethod ? "true" : "false"}
            aria-describedby={state?.errors?.contactMethod ? "contactMethod-error" : undefined}
          >
            <option value="call">Call</option>
            <option value="text">Text</option>
            <option value="email">Email</option>
          </select>
          {state?.errors?.contactMethod && (
            <p id="contactMethod-error" className="text-sm text-red-500" role="alert">
              {state.errors.contactMethod[0]}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="address1" className="block text-sm font-medium text-foreground">
            Address Line 1 <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            id="address1"
            name="address1"
            required
            placeholder="123 Main Street"
            className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
              state?.errors?.address1 ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
            }`}
            aria-invalid={state?.errors?.address1 ? "true" : "false"}
            aria-describedby={state?.errors?.address1 ? "address1-error" : undefined}
          />
          {state?.errors?.address1 && (
            <p id="address1-error" className="text-sm text-red-500" role="alert">
              {state.errors.address1[0]}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="address2" className="block text-sm font-medium text-foreground">
            Address Line 2 (Optional)
          </label>
          <input
            type="text"
            id="address2"
            name="address2"
            placeholder="Apartment, suite, unit, etc."
            className="w-full rounded-lg border border-input bg-background px-4 py-3 text-foreground placeholder:text-text-secondary focus:border-primary focus:ring-primary"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <label htmlFor="city" className="block text-sm font-medium text-foreground">
              City <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="city"
              name="city"
              required
              placeholder="City"
              className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
                state?.errors?.city ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
              }`}
              aria-invalid={state?.errors?.city ? "true" : "false"}
              aria-describedby={state?.errors?.city ? "city-error" : undefined}
            />
            {state?.errors?.city && (
              <p id="city-error" className="text-sm text-red-500" role="alert">
                {state.errors.city[0]}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="state" className="block text-sm font-medium text-foreground">
              State <span className="text-red-500">*</span>
            </label>
            <select
              id="state"
              name="state"
              required
              defaultValue="OH"
              className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground ${
                state?.errors?.state ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
              }`}
              aria-invalid={state?.errors?.state ? "true" : "false"}
              aria-describedby={state?.errors?.state ? "state-error" : undefined}
            >
              <option value="" disabled>Select State</option>
              {stateOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {state?.errors?.state && (
              <p id="state-error" className="text-sm text-red-500" role="alert">
                {state.errors.state[0]}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="zipCode" className="block text-sm font-medium text-foreground">
              ZIP Code <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="zipCode"
              name="zipCode"
              required
              placeholder="12345"
              maxLength={10}
              className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
                state?.errors?.zipCode ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
              }`}
              aria-invalid={state?.errors?.zipCode ? "true" : "false"}
              aria-describedby={state?.errors?.zipCode ? "zipCode-error" : undefined}
            />
            {state?.errors?.zipCode && (
              <p id="zipCode-error" className="text-sm text-red-500" role="alert">
                {state.errors.zipCode[0]}
              </p>
            )}
          </div>
        </div>

        <section className="space-y-4 rounded-lg border border-primary/10 p-4 sm:p-5">
          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-foreground">Hot Meals</h3>
            <p className="text-sm text-text-secondary">
              Request hot meals for one or more available delivery dates. Hot meals are limited to 2 per household.
              To request frozen meals only, set both hot meal quantities to 0 and leave the delivery dates unchecked.
            </p>
          </div>

          {hasHotDates ? (
            <>
              <fieldset className="space-y-2">
                <legend className="block text-sm font-medium text-foreground">
                  Meals Requested
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-text-secondary mb-2">Regular meals:</p>
                    <div className="flex gap-4">
                      {[0, 1, 2].map((n) => {
                        const disabled = n + veganQty > 2;
                        return (
                          <label key={`reg-${n}`} className={`flex items-center gap-2 ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}>
                            <input
                              type="radio"
                              name="regularQuantity"
                              value={n}
                              disabled={disabled}
                              checked={regularQty === n}
                              onChange={(e) => setRegularQty(Number(e.target.value))}
                              className="h-4 w-4 text-primary border-input focus:ring-primary disabled:opacity-40"
                            />
                            <span className={`${disabled ? "text-text-secondary line-through" : "text-foreground"}`}>{n}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <p className="text-sm text-text-secondary mb-2">Vegan / GF meals:</p>
                    <div className="flex gap-4">
                      {[0, 1, 2].map((n) => {
                        const disabled = n + regularQty > 2;
                        return (
                          <label key={`vg-${n}`} className={`flex items-center gap-2 ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}>
                            <input
                              type="radio"
                              name="veganQuantity"
                              value={n}
                              disabled={disabled}
                              checked={veganQty === n}
                              onChange={(e) => setVeganQty(Number(e.target.value))}
                              className="h-4 w-4 text-primary border-input focus:ring-primary disabled:opacity-40"
                            />
                            <span className={`${disabled ? "text-text-secondary line-through" : "text-foreground"}`}>{n}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
                {totalInvalid && (
                  <p className="text-sm text-red-500" role="alert">
                    Total meals must be 1 or 2.
                  </p>
                )}
                {veganQty > 0 && !totalInvalid && (
                  <p className="text-sm text-amber-600" role="note">
                    Note: Vegan / GF meals are not available on the first Wednesday of each month.
                  </p>
                )}
                {state?.errors?.regularQuantity && (
                  <p className="text-sm text-red-500" role="alert">
                    {state.errors.regularQuantity[0]}
                  </p>
                )}
                {state?.errors?.veganQuantity && (
                  <p className="text-sm text-red-500" role="alert">
                    {state.errors.veganQuantity[0]}
                  </p>
                )}
              </fieldset>

              <fieldset className="space-y-2">
                <legend className="block text-sm font-medium text-foreground">
                  Delivery Dates
                </legend>
                <p className="text-sm text-text-secondary">Select one or more delivery dates</p>
                <div className="space-y-2">
                  {deliveryDateOptions.map((option) => {
                    const count = dateCounts[option.value] ?? 0;
                    const spacesLeft = getMealsCapForDate(option.value) - count;
                    const isClosed = closedDates.includes(option.value);
                    const isFull = isClosed || spacesLeft <= 0;
                    const isFirstWed = isFirstWednesday(option.value);
                    const veganRestricted = veganQty > 0 && isFirstWed;
                    const disabled = isFull || veganRestricted;
                    return (
                      <div key={option.value} className="space-y-1">
                        <label className={`flex items-center gap-2 ${disabled ? "cursor-not-allowed" : "cursor-pointer"} block`}>
                          {isFull ? (
                            <input
                              type="checkbox"
                              name="deliveryDates"
                              value={option.value}
                              disabled={true}
                              className="h-4 w-4 text-primary border-input focus:ring-primary rounded disabled:opacity-40"
                            />
                          ) : (
                            <input
                              type="checkbox"
                              name="deliveryDates"
                              value={option.value}
                              disabled={veganRestricted}
                              className="h-4 w-4 text-primary border-input focus:ring-primary rounded disabled:opacity-40"
                            />
                          )}
                          <span className={disabled ? "text-text-secondary line-through" : "text-foreground"}>
                            {option.label}
                          </span>
                          <span className={`text-xs ${isClosed ? "text-red-400" : isFull ? "text-red-400" : veganRestricted ? "text-amber-600" : "text-text-secondary"}`}>
                            {isClosed ? "Closed" : isFull ? "Full" : veganRestricted ? "Not available for Vegan / GF" : `${spacesLeft} space${spacesLeft === 1 ? "" : "s"} left`}
                          </span>
                        </label>
                        {isFull && (
                          <label className="flex items-center gap-2 cursor-pointer pl-6">
                            <input
                              type="checkbox"
                              name="waitlistDates"
                              value={option.value}
                              className="h-4 w-4 text-amber-500 border-input focus:ring-amber-500 rounded"
                            />
                            <span className="text-xs text-amber-400">Join waitlist for this date</span>
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>
                {state?.errors?.deliveryDates && (
                  <p className="text-sm text-red-500" role="alert">
                    {state.errors.deliveryDates[0]}
                  </p>
                )}
              </fieldset>
            </>
          ) : (
            <div className="rounded-lg bg-amber-50 p-4 text-amber-700" role="note">
              Hot meal delivery dates are unavailable during this holiday period. You can still request frozen meals
              {frozenWeeks.length > 0 ? " below" : ""}.
            </div>
          )}
        </section>

        {frozenWeeks.length > 0 && (
          <section className="space-y-4 rounded-lg border border-primary/10 p-4 sm:p-5">
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-foreground">Frozen Meals</h3>
              <p className="text-sm text-text-secondary">
                Request frozen meal plates for one or more service weeks. Frozen plates have no regular/vegan split,
                and a delivery date will be assigned later by our coordinators.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="frozenPlateQuantity" className="block text-sm font-medium text-foreground">
                Frozen plates <span className="text-red-500">*</span>
              </label>
              <select
                id="frozenPlateQuantity"
                name="frozenPlateQuantity"
                value={frozenPlateQty}
                onChange={(e) => setFrozenPlateQty(Number(e.target.value))}
                className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground ${
                  state?.errors?.frozenPlateQuantity ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
                }`}
                aria-invalid={state?.errors?.frozenPlateQuantity ? "true" : "false"}
                aria-describedby={state?.errors?.frozenPlateQuantity ? "frozenPlateQuantity-error" : undefined}
              >
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              {state?.errors?.frozenPlateQuantity && (
                <p id="frozenPlateQuantity-error" className="text-sm text-red-500" role="alert">
                  {state.errors.frozenPlateQuantity[0]}
                </p>
              )}
              <p className="text-xs text-text-secondary">Choose 1-10 plates per selected week.</p>
            </div>

            <fieldset className="space-y-2">
              <legend className="block text-sm font-medium text-foreground">
                Frozen meal weeks
              </legend>
              <div className="space-y-2">
                {frozenWeeks.map((week) => {
                  const remaining = Math.max(0, week.capacity - week.plates_requested);
                  const isFull = remaining <= 0;
                  return (
                    <div key={week.id} className="space-y-1">
                      <label className={`flex items-center gap-2 ${isFull ? "cursor-not-allowed" : "cursor-pointer"}`}>
                        <input
                          type="checkbox"
                          name="frozenWeekIds"
                          value={week.id}
                          disabled={isFull}
                          aria-invalid={state?.errors?.frozenWeekIds ? "true" : "false"}
                          aria-describedby={state?.errors?.frozenWeekIds ? "frozenWeekIds-error" : undefined}
                          className="h-4 w-4 text-primary border-input focus:ring-primary rounded disabled:opacity-40"
                        />
                        <span className={isFull ? "text-text-secondary line-through" : "text-foreground"}>
                          {week.label}
                        </span>
                        <span className={`text-xs ${isFull ? "text-red-400" : "text-text-secondary"}`}>
                          {isFull ? "Full" : `${remaining} plate${remaining === 1 ? "" : "s"} left`}
                        </span>
                      </label>
                    </div>
                  );
                })}
              </div>
              {state?.errors?.frozenWeekIds && (
                <p id="frozenWeekIds-error" className="text-sm text-red-500" role="alert">
                  {state.errors.frozenWeekIds[0]}
                </p>
              )}
            </fieldset>
          </section>
        )}

        {frozenWeeks.length === 0 && state?.errors?.frozenWeekIds && (
          <p className="text-sm text-red-500" role="alert">
            {state.errors.frozenWeekIds[0]}
          </p>
        )}

        <div className="space-y-2">
          <label htmlFor="comments" className="block text-sm font-medium text-foreground">
            Additional Comments
          </label>
          <textarea
            id="comments"
            name="comments"
            rows={4}
            placeholder="Any dietary restrictions, delivery instructions, or other notes..."
            className="w-full rounded-lg border border-input bg-background px-4 py-3 text-foreground placeholder:text-text-secondary focus:border-primary focus:ring-primary"
          />
        </div>

        {state?.message && state.message !== "success" && state.message !== "waitlist_success" && state.message !== "mixed_success" && state.message !== "frozen_success" && state.message !== "combined_success" && (
          <div className="rounded-lg bg-red-50 p-4 text-red-600" role="alert">
            {state.message}
          </div>
        )}

        {state?.message === "frozen_success" && (
          <div className="rounded-lg bg-green-50 p-4 text-green-600" role="status">
            Your frozen meal request for {state.frozenWeeks || "the selected week(s)"}{" "}is pending. We&apos;ll let you know when a delivery date is assigned.
          </div>
        )}

        {state?.message === "combined_success" && (
          <div className="rounded-lg bg-green-50 p-4 text-green-600" role="status">
            Thank you for signing up!
            {state.selectedDate ? ` Your hot meal delivery is scheduled for ${state.selectedDate}.` : ""}
            {state.waitlistedDates ? ` You've been added to the waitlist for ${state.waitlistedDates}.` : ""}
            {" "}Your frozen meal request for {state.frozenWeeks || "the selected week(s)"}{" "}is pending. We&apos;ll let you know when a delivery date is assigned.
          </div>
        )}

        {state?.message === "success" && (
          <div className="rounded-lg bg-green-50 p-4 text-green-600" role="status">
            Thank you for signing up! Your delivery is scheduled for {state.selectedDate || "the selected date"}. We&apos;ll be in touch soon with delivery details.
          </div>
        )}

        {state?.message === "waitlist_success" && (
          <div className="rounded-lg bg-amber-50 p-4 text-amber-700" role="status">
            You&apos;ve been added to the waitlist for {state.selectedDate || "the selected date"}. We&apos;ll notify you if a spot opens up.
          </div>
        )}

        {state?.message === "mixed_success" && (
          <div className="rounded-lg bg-blue-50 p-4 text-blue-700" role="status">
            Your signup for {state.selectedDate || "some dates"} is confirmed. You&apos;ve also been added to the waitlist for {state.waitlistedDates || "some dates"}. We&apos;ll notify you if a spot opens up.
          </div>
        )}

        <button
          type="submit"
          disabled={isPending || totalInvalid}
          className="w-full rounded-lg bg-primary px-6 py-3 text-lg font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isPending ? "Submitting..." : "Submit Signup"}
        </button>
      </form>

      {showLookup && <LookupModal type="meal" onClose={() => setShowLookup(false)} />}
    </div>
  );
}