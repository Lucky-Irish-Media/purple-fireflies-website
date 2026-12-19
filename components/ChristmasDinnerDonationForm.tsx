"use client";

import { useActionState, useState } from "react";
import { submitChristmasDinnerDonation } from "@/app/actions/christmas-dinner-donation";
import {
  CHRISTMAS_DINNER_DONATION_TIMING_OPTIONS,
  type ChristmasDinnerDonationFormState,
} from "@/app/lib/definitions";
import { LookupModal } from "@/components/LookupModal";

export default function ChristmasDinnerDonationForm() {
  const [state, action, pending] = useActionState(
    submitChristmasDinnerDonation,
    undefined as ChristmasDinnerDonationFormState
  );
  const [showLookup, setShowLookup] = useState(false);

  if (state?.success) {
    return (
      <div className="rounded-lg bg-green-50 p-4 text-green-600" role="status">
        Thank you! We received your donation information.
      </div>
    );
  }

  return (
    <div>
      <h2 className="mb-4 text-2xl font-bold text-foreground">Donate to Christmas Dinner</h2>

      <p className="mb-6 text-sm text-text-secondary">
        Let us know if you are bringing donations to the event or want to drop off before.
      </p>

      <p className="mb-6">
        <button type="button" onClick={() => setShowLookup(true)} className="text-sm font-medium text-primary hover:underline">
          Look up my existing signups →
        </button>
      </p>

      <form action={action} className="space-y-6" noValidate>
        {state?.message && !state?.success && (
          <div className="rounded-lg bg-red-50 p-4 text-red-600" role="alert">{state.message}</div>
        )}

        <div className="space-y-2">
          <label htmlFor="donation-email" className="block text-sm font-medium text-foreground">
            Email Address <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            id="donation-email"
            name="email"
            required
            className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
              state?.errors?.email ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
            }`}
            aria-invalid={state?.errors?.email ? "true" : "false"}
            aria-describedby="donation-email-error"
          />
          {state?.errors?.email && (
            <p id="donation-email-error" className="text-sm text-red-500" role="alert">{state.errors.email[0]}</p>
          )}
        </div>

        <fieldset
          className="space-y-3"
          aria-invalid={state?.errors?.timing ? "true" : "false"}
          aria-describedby="timing-error"
        >
          <legend className="block text-sm font-medium text-foreground">
            Are you coming to the event or do you want to drop off before? <span className="text-red-500">*</span>
          </legend>
          {CHRISTMAS_DINNER_DONATION_TIMING_OPTIONS.map((option) => (
            <label key={option.value} htmlFor={`timing-${option.value}`} className="flex items-center gap-3 text-sm text-foreground">
              <input
                type="radio"
                id={`timing-${option.value}`}
                name="timing"
                value={option.value}
                required
                className="h-4 w-4 border-input text-primary focus:ring-primary"
              />
              {option.label}
            </label>
          ))}
          {state?.errors?.timing && (
            <p id="timing-error" className="text-sm text-red-500" role="alert">{state.errors.timing[0]}</p>
          )}
        </fieldset>

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg bg-primary px-6 py-3 text-lg font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {pending ? "Submitting..." : "Submit Donation"}
        </button>
      </form>

      {showLookup && <LookupModal type="christmas-dinner-donation" onClose={() => setShowLookup(false)} />}
    </div>
  );
}
