"use client";

import { useActionState, useState } from "react";
import { submitVolunteerInterest } from "@/app/actions/volunteer-interest";
import type { VolunteerInterestFormState } from "@/app/lib/definitions";
import {
  INTEREST_OPTIONS,
  TIME_COMMITMENT_OPTIONS,
  interestLabel,
  type InterestValue,
} from "@/app/lib/volunteer-interests";

export function GeneralVolunteerInterestForm() {
  const [state, formAction, isPending] = useActionState(
    submitVolunteerInterest,
    undefined as VolunteerInterestFormState
  );
  const [selected, setSelected] = useState<InterestValue[]>([]);
  const [step, setStep] = useState<1 | 2>(1);

  function toggleInterest(value: InterestValue) {
    setSelected((current) => {
      if (value === "not-sure") {
        return current.includes(value) ? [] : [value];
      }
      const withoutNotSure = current.filter((item) => item !== "not-sure");
      return withoutNotSure.includes(value)
        ? withoutNotSure.filter((item) => item !== value)
        : [...withoutNotSure, value];
    });
  }

  if (state?.success) {
    return (
      <div
        id="get-involved-form"
        className="mx-auto mt-8 max-w-2xl rounded-xl p-6 sm:p-8"
        style={{ background: "rgba(124,58,237,0.06)", border: "1px solid rgba(124,58,237,0.12)" }}
        role="status"
      >
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl text-xl" style={{ background: "rgba(124,58,237,0.12)" }}>
          💜
        </div>
        <h3 className="mb-2 text-2xl font-bold text-foreground">Thanks{state.name ? `, ${state.name}` : ""}!</h3>
        <p className="text-lg text-text-secondary leading-relaxed">
          We got your note and will be in touch with a concrete next step soon. If you need us sooner, email us or call us below.
        </p>
      </div>
    );
  }

  return (
    <form id="get-involved-form" action={formAction} className="mt-6" noValidate>
      <ol className="mb-8 flex flex-wrap items-center gap-3 text-sm font-medium" aria-label="Signup steps">
        <li
          aria-current={step === 1 ? "step" : undefined}
          className={`flex items-center gap-2 ${step === 1 ? "text-primary" : "text-text-secondary"}`}
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold"
            style={{ background: step === 1 ? "#7C3AED" : "rgba(124,58,237,0.12)", color: step === 1 ? "#fff" : "#7C3AED" }}
          >
            {step === 1 ? "1" : "✓"}
          </span>
          Pick your interests
        </li>
        <li aria-hidden="true" className="h-px w-6 bg-primary/20" />
        <li
          aria-current={step === 2 ? "step" : undefined}
          className={`flex items-center gap-2 ${step === 2 ? "text-primary" : "text-text-secondary"}`}
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold"
            style={{ background: step === 2 ? "#7C3AED" : "rgba(124,58,237,0.12)", color: step === 2 ? "#fff" : "#7C3AED" }}
          >
            2
          </span>
          Your details
        </li>
      </ol>

      <div hidden={step !== 1}>
        <div className="grid gap-6 sm:grid-cols-2">
          {INTEREST_OPTIONS.map((option) => {
            const isSelected = selected.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleInterest(option.value)}
                className={`flex items-center gap-4 p-6 text-left rounded-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary ${isSelected ? "bg-primary/5" : "bg-white"}`}
                style={{
                  border: isSelected ? "2px solid #7C3AED" : "1px solid rgba(124,58,237,0.12)",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                }}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl" style={{ background: "rgba(124,58,237,0.08)" }}>
                  {option.icon}
                </span>
                <span className={`text-lg font-bold ${isSelected ? "text-primary" : "text-foreground"}`}>{option.label}</span>
                <span
                  className="ml-auto flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                  style={{
                    background: isSelected ? "#7C3AED" : "rgba(124,58,237,0.08)",
                    color: isSelected ? "#fff" : "#7C3AED",
                  }}
                  aria-hidden="true"
                >
                  {isSelected ? "✓" : "+"}
                </span>
              </button>
            );
          })}
        </div>

        {selected.map((value) => (
          <input key={value} type="hidden" name="interests" value={value} />
        ))}

        {state?.errors?.interests && (
          <p className="mt-3 text-sm text-red-500" role="alert">
            {state.errors.interests[0]}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-4 rounded-xl p-5 sm:flex-row sm:items-center sm:justify-between" style={{ background: "rgba(124,58,237,0.06)", border: "1px solid rgba(124,58,237,0.12)" }}>
          <div>
            <p className="font-semibold text-foreground">
              {selected.length > 0
                ? `You picked ${selected.length}: ${selected.map(interestLabel).join(", ")}`
                : "Pick at least one card to continue"}
            </p>
            <p className="mt-1 text-sm text-text-secondary">Pick as many as you like. We will help you find the right fit.</p>
          </div>
          <div className="flex shrink-0 gap-3">
            <button
              type="button"
              onClick={() => setSelected([])}
              disabled={selected.length === 0}
              className="rounded-lg border border-primary/10 px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={selected.length === 0}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next: your details →
            </button>
          </div>
        </div>
      </div>

      <div
        hidden={step !== 2}
        className="mx-auto mt-2 max-w-2xl rounded-xl bg-white p-6 sm:p-8"
        style={{ border: "1px solid rgba(124,58,237,0.12)" }}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-2xl font-bold text-foreground">Your details</h3>
          <button
            type="button"
            onClick={() => setStep(1)}
            className="text-sm font-medium text-primary hover:underline"
          >
            ← Change interests
          </button>
        </div>
        <p className="mb-4 text-sm text-text-secondary">
          Interests: {selected.length > 0 ? selected.map(interestLabel).join(", ") : "None picked yet"}
        </p>
        <p className="mb-8 text-lg text-text-secondary">
          Tell us how to reach you and roughly what works for your schedule. We read every note ourselves.
        </p>

        <div className="space-y-6">
          <div className="space-y-2">
            <label htmlFor="interest-name" className="block text-sm font-medium text-foreground">
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="interest-name"
              name="name"
              required
              className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
                state?.errors?.name ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
              }`}
              aria-invalid={state?.errors?.name ? "true" : "false"}
              aria-describedby={state?.errors?.name ? "interest-name-error" : undefined}
            />
            {state?.errors?.name && (
              <p id="interest-name-error" className="text-sm text-red-500" role="alert">
                {state.errors.name[0]}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="interest-email" className="block text-sm font-medium text-foreground">
              Email Address <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              id="interest-email"
              name="email"
              required
              className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
                state?.errors?.email ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
              }`}
              aria-invalid={state?.errors?.email ? "true" : "false"}
              aria-describedby={state?.errors?.email ? "interest-email-error" : undefined}
            />
            {state?.errors?.email && (
              <p id="interest-email-error" className="text-sm text-red-500" role="alert">
                {state.errors.email[0]}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="interest-phone" className="block text-sm font-medium text-foreground">
              Phone Number <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              id="interest-phone"
              name="phone"
              required
              placeholder="(555) 123-4567"
              className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
                state?.errors?.phone ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
              }`}
              aria-invalid={state?.errors?.phone ? "true" : "false"}
              aria-describedby={state?.errors?.phone ? "interest-phone-error" : undefined}
            />
            {state?.errors?.phone && (
              <p id="interest-phone-error" className="text-sm text-red-500" role="alert">
                {state.errors.phone[0]}
              </p>
            )}
          </div>

          <fieldset className="space-y-2">
            <legend className="block text-sm font-medium text-foreground">
              Roughly how much time can you give? <span className="text-red-500">*</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {TIME_COMMITMENT_OPTIONS.map((option) => (
                <label key={option.value} className="flex cursor-pointer items-center gap-2 rounded-full border border-input px-4 py-2 text-sm text-foreground transition-colors hover:bg-primary/5">
                  <input
                    type="radio"
                    name="timeCommitment"
                    value={option.value}
                    className="h-4 w-4 text-primary border-input focus:ring-primary"
                  />
                  {option.label}
                </label>
              ))}
            </div>
            {state?.errors?.timeCommitment && (
              <p className="text-sm text-red-500" role="alert">
                {state.errors.timeCommitment[0]}
              </p>
            )}
          </fieldset>

          <div className="space-y-2">
            <label htmlFor="interest-comments" className="block text-sm font-medium text-foreground">
              Anything else we should know?
            </label>
            <textarea
              id="interest-comments"
              name="comments"
              rows={4}
              className={`w-full rounded-lg border bg-background px-4 py-3 text-foreground placeholder:text-text-secondary ${
                state?.errors?.comments ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-input focus:border-primary focus:ring-primary"
              }`}
              aria-invalid={state?.errors?.comments ? "true" : "false"}
              aria-describedby={state?.errors?.comments ? "interest-comments-error" : undefined}
            />
            {state?.errors?.comments && (
              <p id="interest-comments-error" className="text-sm text-red-500" role="alert">
                {state.errors.comments[0]}
              </p>
            )}
          </div>

          {state?.message && (
            <div className="rounded-lg bg-red-50 p-4 text-red-600" role="alert">
              {state.message}
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-lg border border-primary/10 px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-primary/5 sm:w-auto"
            >
              ← Back
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPending ? "Submitting..." : "Send my interest"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
