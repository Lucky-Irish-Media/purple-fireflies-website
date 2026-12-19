"use client";

import { useActionState, useState } from "react";
import { submitChristmasDinnerDonation } from "@/app/actions/christmas-dinner-donation";
import {
  CHRISTMAS_DINNER_DONATION_METHOD_OPTIONS,
  type ChristmasDinnerDonationFormState,
  type ChristmasDinnerDonationMethod,
} from "@/app/lib/definitions";
import { LookupModal } from "@/components/LookupModal";

export default function ChristmasDinnerDonationForm() {
  const [state, action, pending] = useActionState(
    submitChristmasDinnerDonation,
    undefined as ChristmasDinnerDonationFormState
  );
  const [showLookup, setShowLookup] = useState(false);
  const [method, setMethod] = useState<ChristmasDinnerDonationMethod | "">("");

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
        Not coming to the event? You can request a pickup or meet up to donate.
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

        <div className="space-y-2">
          <label htmlFor="donation-phone" className="block text-sm font-medium text-foreground">
            Phone Number <span className="text-red-500">*</span>
          </label>
          <input
            type="tel"
            id="donation-phone"
            name="phone"
            required
            placeholder="(555) 123-4567"
            className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
              state?.errors?.phone ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
            }`}
            aria-invalid={state?.errors?.phone ? "true" : "false"}
            aria-describedby="donation-phone-error"
          />
          {state?.errors?.phone && (
            <p id="donation-phone-error" className="text-sm text-red-500" role="alert">{state.errors.phone[0]}</p>
          )}
        </div>

        <fieldset
          className="space-y-3"
          aria-invalid={state?.errors?.method ? "true" : "false"}
          aria-describedby="method-error"
        >
          <legend className="block text-sm font-medium text-foreground">
            How would you like to donate? <span className="text-red-500">*</span>
          </legend>
          {CHRISTMAS_DINNER_DONATION_METHOD_OPTIONS.map((option) => (
            <label key={option.value} htmlFor={`method-${option.value}`} className="flex items-start gap-3 text-sm text-foreground">
              <input
                type="radio"
                id={`method-${option.value}`}
                name="method"
                value={option.value}
                required
                checked={method === option.value}
                onChange={() => setMethod(option.value)}
                className="mt-0.5 h-4 w-4 border-input text-primary focus:ring-primary"
              />
              <span>
                <span className="font-medium">{option.label}</span>
                {option.value === "pickup" && (
                  <span className="block text-text-secondary">We will pick up your donations. Please provide your address.</span>
                )}
                {option.value === "meetup" && (
                  <span className="block text-text-secondary">
                    We will reach out to coordinate a pickup location, date, and time.
                  </span>
                )}
              </span>
            </label>
          ))}
          {state?.errors?.method && (
            <p id="method-error" className="text-sm text-red-500" role="alert">{state.errors.method[0]}</p>
          )}
        </fieldset>

        {method === "pickup" && (
          <div className="space-y-2">
            <label htmlFor="donation-address" className="block text-sm font-medium text-foreground">
              Pickup Address <span className="text-red-500">*</span>
            </label>
            <textarea
              id="donation-address"
              name="address"
              required
              rows={3}
              placeholder="Street, city, state, ZIP"
              className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
                state?.errors?.address ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
              }`}
              aria-invalid={state?.errors?.address ? "true" : "false"}
              aria-describedby="donation-address-error"
            />
            {state?.errors?.address && (
              <p id="donation-address-error" className="text-sm text-red-500" role="alert">{state.errors.address[0]}</p>
            )}
          </div>
        )}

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
