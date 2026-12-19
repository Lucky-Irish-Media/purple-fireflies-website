"use client";

import { useActionState, useState } from "react";
import { submitChristmasDinnerRsvp } from "@/app/actions/christmas-dinner-rsvp";
import type { ChristmasDinnerRsvpFormState } from "@/app/lib/definitions";
import { LookupModal } from "@/components/LookupModal";

export default function ChristmasDinnerRsvpForm() {
  const [state, action, pending] = useActionState(
    submitChristmasDinnerRsvp,
    undefined as ChristmasDinnerRsvpFormState
  );
  const [showLookup, setShowLookup] = useState(false);

  if (state?.success) {
    return (
      <div className="rounded-lg bg-green-50 p-4 text-green-600" role="status">
        Thank you! Your Christmas Dinner RSVP has been received.
      </div>
    );
  }

  return (
    <div>
      <h2 className="mb-4 text-2xl font-bold text-foreground">RSVP for Christmas Dinner</h2>

      <p className="mb-4 text-sm text-text-secondary">
        Coming to the event? Let us know who is coming and whether you may also bring donations.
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
          <label htmlFor="rsvp-email" className="block text-sm font-medium text-foreground">
            Email Address <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            id="rsvp-email"
            name="email"
            required
            className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
              state?.errors?.email ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
            }`}
            aria-invalid={state?.errors?.email ? "true" : "false"}
            aria-describedby="rsvp-email-error"
          />
          {state?.errors?.email && (
            <p id="rsvp-email-error" className="text-sm text-red-500" role="alert">{state.errors.email[0]}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="adults" className="block text-sm font-medium text-foreground">
            Adults <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            id="adults"
            name="adults"
            required
            min={0}
            max={50}
            defaultValue={1}
            className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
              state?.errors?.adults ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
            }`}
            aria-invalid={state?.errors?.adults ? "true" : "false"}
            aria-describedby="adults-error"
          />
          {state?.errors?.adults && (
            <p id="adults-error" className="text-sm text-red-500" role="alert">{state.errors.adults[0]}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="children" className="block text-sm font-medium text-foreground">
            Children <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            id="children"
            name="children"
            required
            min={0}
            max={50}
            defaultValue={0}
            className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
              state?.errors?.children ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
            }`}
            aria-invalid={state?.errors?.children ? "true" : "false"}
            aria-describedby="children-error"
          />
          {state?.errors?.children && (
            <p id="children-error" className="text-sm text-red-500" role="alert">{state.errors.children[0]}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="bringingDonations" className="flex items-center gap-3 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              id="bringingDonations"
              name="bringingDonations"
              className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
            />
            Bringing Donations
          </label>
          <p className="text-sm text-text-secondary">Check this if you may also bring donations to the event.</p>
          {state?.errors?.bringingDonations && (
            <p id="bringingDonations-error" className="text-sm text-red-500" role="alert">{state.errors.bringingDonations[0]}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg bg-primary px-6 py-3 text-lg font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {pending ? "Submitting..." : "Submit RSVP"}
        </button>
      </form>

      {showLookup && <LookupModal type="christmas-dinner" onClose={() => setShowLookup(false)} />}
    </div>
  );
}
