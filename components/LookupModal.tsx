"use client";

import { useState } from "react";
import { getMyMealSignups, getMyDriverVolunteerSignups, getMyDonationSignups, getMyVolunteerMealSignups, getMyChristmasDinnerRsvps, getMyChristmasDinnerDonations } from "@/app/actions/lookup-signups";
import type { MealSignup, FrozenMealRequestWithDetails, DriverVolunteer, VolunteerSignupWithDay, DonationSignupWithParticipant, ChristmasDinnerRsvp, ChristmasDinnerDonation } from "@/app/lib/definitions";
import { formatArrivalDetails } from "@/app/lib/volunteer-day";
import { formatDriverSlot, formatFrozenWindow } from "@/app/lib/delivery-day";

interface LookupModalProps {
  type: "meal" | "driver" | "donation" | "volunteer-meal" | "christmas-dinner" | "christmas-dinner-donation";
  onClose: () => void;
}

export function LookupModal({ type, onClose }: LookupModalProps) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [mealSignups, setMealSignups] = useState<MealSignup[] | null>(null);
  const [frozenRequests, setFrozenRequests] = useState<FrozenMealRequestWithDetails[] | null>(null);
  const [driverSignups, setDriverSignups] = useState<DriverVolunteer[] | null>(null);
  const [donationSignups, setDonationSignups] = useState<DonationSignupWithParticipant[] | null>(null);
  const [volunteerMealSignups, setVolunteerMealSignups] = useState<VolunteerSignupWithDay[] | null>(null);
  const [christmasDinnerRsvps, setChristmasDinnerRsvps] = useState<ChristmasDinnerRsvp[] | null>(null);
  const [christmasDinnerDonations, setChristmasDinnerDonations] = useState<ChristmasDinnerDonation[] | null>(null);
  const [error, setError] = useState("");

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (type === "meal") {
      const result = await getMyMealSignups(email);
      if (result.error) {
        setError(result.error);
      } else {
        setMealSignups(result.signups);
        setFrozenRequests(result.frozenRequests);
      }
    } else if (type === "driver") {
      const result = await getMyDriverVolunteerSignups(email);
      if (result.error) {
        setError(result.error);
      } else {
        setDriverSignups(result.signups);
      }
    } else if (type === "volunteer-meal") {
      const result = await getMyVolunteerMealSignups(email);
      if (result.error) {
        setError(result.error);
      } else {
        setVolunteerMealSignups(result.signups as VolunteerSignupWithDay[]);
      }
    } else if (type === "christmas-dinner") {
      const result = await getMyChristmasDinnerRsvps(email);
      if (result.error) {
        setError(result.error);
      } else {
        setChristmasDinnerRsvps(result.rsvps as ChristmasDinnerRsvp[]);
      }
    } else if (type === "christmas-dinner-donation") {
      const result = await getMyChristmasDinnerDonations(email);
      if (result.error) {
        setError(result.error);
      } else {
        setChristmasDinnerDonations(result.donations as ChristmasDinnerDonation[]);
      }
    } else {
      const result = await getMyDonationSignups(email);
      if (result.error) {
        setError(result.error);
      } else {
        setDonationSignups(result.signups as DonationSignupWithParticipant[]);
      }
    }

    setLoading(false);
  }

  const title =
    type === "meal" ? "Your Meal Delivery Signups" :
    type === "driver" ? "Your Driver Volunteer Signups" :
    type === "volunteer-meal" ? "Your Kitchen Volunteer Signups" :
    type === "christmas-dinner" ? "Your Christmas Dinner RSVPs" :
    type === "christmas-dinner-donation" ? "Your Christmas Dinner Donations" :
    "Your Donation Pledges";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-background p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-bold text-foreground">{title}</h3>
          <button onClick={onClose} className="text-text-secondary hover:text-foreground" aria-label="Close">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {!mealSignups && !driverSignups && !donationSignups && !volunteerMealSignups && !christmasDinnerRsvps && !christmasDinnerDonations ? (
          <form onSubmit={handleLookup} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="lookup-email" className="block text-sm font-medium text-foreground">
                Enter your email address to look up your signups
              </label>
              <input
                type="email"
                id="lookup-email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="your@email.com"
                className="w-full rounded-lg border border-input bg-background px-4 py-3 text-foreground placeholder:text-text-secondary focus:border-primary focus:ring-primary"
              />
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? "Looking up..." : "Look Up My Signups"}
            </button>
          </form>
        ) : (
          <div className="space-y-3">
            {type === "meal" && mealSignups && mealSignups.length === 0 && (!frozenRequests || frozenRequests.length === 0) && (
              <p className="text-text-secondary">No upcoming signups found for this email.</p>
            )}
            {type === "driver" && driverSignups && driverSignups.length === 0 && (
              <p className="text-text-secondary">No upcoming volunteer signups found for this email.</p>
            )}
            {type === "donation" && donationSignups && donationSignups.length === 0 && (
              <p className="text-text-secondary">No donation pledges found for this email.</p>
            )}
            {type === "volunteer-meal" && volunteerMealSignups && volunteerMealSignups.length === 0 && (
              <p className="text-text-secondary">No kitchen volunteer signups found for this email.</p>
            )}
            {type === "christmas-dinner" && christmasDinnerRsvps && christmasDinnerRsvps.length === 0 && (
              <p className="text-text-secondary">No Christmas Dinner RSVPs found for this email.</p>
            )}
            {type === "christmas-dinner-donation" && christmasDinnerDonations && christmasDinnerDonations.length === 0 && (
              <p className="text-text-secondary">No Christmas Dinner donations found for this email.</p>
            )}
            {type === "meal" &&
              frozenRequests?.map((request) => {
                const isScheduled = request.status === "scheduled";
                const scheduledDate = request.delivery_date
                  ? new Date(request.delivery_date + "T00:00:00").toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "short",
                      day: "numeric",
                    })
                  : null;
                return (
                  <div key={`frozen-${request.id}`} className="rounded-lg border border-primary/10 p-3">
                    <p className="font-medium text-foreground">
                      {request.week_label}
                    </p>
                    <p className="text-sm text-text-secondary">
                      {request.plate_quantity} Frozen plate{request.plate_quantity === 1 ? "" : "s"}
                    </p>
                    <p className="text-sm text-text-secondary">
                      {isScheduled
                        ? `Scheduled for ${scheduledDate || "the assigned delivery date"}${request.delivery_window ? ` (${formatFrozenWindow(request.delivery_window)})` : ""}`
                        : "Delivery date pending"}
                    </p>
                  </div>
                );
              })}
            {type === "meal" &&
              mealSignups
                ?.filter((signup) => !frozenRequests?.some((request) => request.meal_signup_id === signup.id))
                .map((signup) => (
                <div key={signup.id} className="rounded-lg border border-primary/10 p-3">
                  <p className="font-medium text-foreground">
                    {new Date(signup.delivery_date).toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                  <p className="text-sm text-text-secondary">
                    {signup.meal_kind === "frozen" ? (
                      <>{signup.regular_quantity} Frozen plate{signup.regular_quantity === 1 ? "" : "s"}{signup.delivery_window ? ` · ${formatFrozenWindow(signup.delivery_window)}` : ""}</>
                    ) : (
                      <>
                        {signup.regular_quantity > 0 && `${signup.regular_quantity} Regular`}
                        {signup.regular_quantity > 0 && signup.vegan_quantity > 0 && " + "}
                        {signup.vegan_quantity > 0 && `${signup.vegan_quantity} Vegan`}
                      </>
                    )}
                  </p>
                </div>
              ))}
            {type === "driver" &&
              driverSignups?.map((signup) => (
                <div key={signup.id} className="rounded-lg border border-primary/10 p-3">
                  <p className="font-medium text-foreground">
                    {new Date(signup.delivery_date).toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                  <p className="text-sm text-text-secondary">{formatDriverSlot(signup.delivery_slot)}</p>
                  <p className="text-sm text-text-secondary">Regions: {signup.regions}</p>
                </div>
              ))}
            {type === "donation" &&
              donationSignups?.map((signup) => (
                <div key={signup.id} className="rounded-lg border border-primary/10 p-3">
                  <p className="font-medium text-foreground">{signup.item_name}</p>
                  <p className="text-sm text-text-secondary">
                    {signup.quantity_pledged} {signup.unit} · {signup.status} · {new Date(signup.created_at).toLocaleDateString()}
                  </p>
                </div>
              ))}
            {type === "volunteer-meal" &&
              volunteerMealSignups?.map((signup) => (
                <div key={signup.id} className="rounded-lg border border-primary/10 p-3">
                  <p className="font-medium text-foreground">
                    {new Date(signup.day_date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", year: "numeric" })}
                  </p>
                  <p className="text-sm text-text-secondary">
                    Role: {signup.role} · {signup.is_group ? `Group: ${signup.group_name} (${signup.headcount})` : "Individual"} · {signup.status}
                  </p>
                  {formatArrivalDetails({
                    arrival_time: signup.day_arrival_time,
                    location: signup.day_location,
                  }) && (
                    <p className="text-sm text-text-secondary">
                      {formatArrivalDetails({
                        arrival_time: signup.day_arrival_time,
                        location: signup.day_location,
                      })}
                    </p>
                  )}
                </div>
              ))}
            {type === "christmas-dinner" &&
              christmasDinnerRsvps?.map((rsvp) => (
                <div key={rsvp.id} className="rounded-lg border border-primary/10 p-3">
                  <p className="font-medium text-foreground">
                    {rsvp.adults} adult{rsvp.adults === 1 ? "" : "s"} · {rsvp.children} child{rsvp.children === 1 ? "" : "ren"}
                  </p>
                  <p className="text-sm text-text-secondary">
                    {rsvp.bringing_donations ? "Bringing donations" : "Not bringing donations"} · {new Date(rsvp.created_at).toLocaleDateString()}
                  </p>
                </div>
              ))}
            {type === "christmas-dinner-donation" &&
              christmasDinnerDonations?.map((donation) => (
                <div key={donation.id} className="rounded-lg border border-primary/10 p-3">
                  <p className="font-medium text-foreground">
                    {donation.method === "pickup" ? "Request pickup" : "Want to meet up"}
                  </p>
                  {donation.phone && <p className="text-sm text-text-secondary">{donation.phone}</p>}
                  {donation.method === "pickup" && donation.address && (
                    <p className="text-sm text-text-secondary">{donation.address}</p>
                  )}
                  <p className="text-sm text-text-secondary">{new Date(donation.created_at).toLocaleDateString()}</p>
                </div>
              ))}
            <button
              onClick={() => {
                setMealSignups(null);
                setFrozenRequests(null);
                setDriverSignups(null);
                setDonationSignups(null);
                setVolunteerMealSignups(null);
                setChristmasDinnerRsvps(null);
                setChristmasDinnerDonations(null);
                setEmail("");
              }}
              className="w-full rounded-lg border border-input px-4 py-2 text-sm font-medium text-foreground hover:bg-primary/5"
            >
              Look Up Another Email
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
