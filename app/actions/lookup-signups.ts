"use server";

import { getMealSignupsByEmail, getDriverVolunteersByEmail, getDonationSignupsByEmail, getVolunteerSignupsByEmail, getFrozenMealRequestsByEmail, getChristmasDinnerRsvpsByEmail, getChristmasDinnerDonationsByEmail } from "@/app/lib/db";

export async function getMyMealSignups(email: string) {
  try {
    const [signups, frozenRequests] = await Promise.all([
      getMealSignupsByEmail(email),
      getFrozenMealRequestsByEmail(email),
    ]);
    return { signups, frozenRequests, error: null };
  } catch (e) {
    console.error("lookup meal signups error:", e);
    return { signups: [], frozenRequests: [], error: "Failed to look up signups. Please try again." };
  }
}

export async function getMyDriverVolunteerSignups(email: string) {
  try {
    const signups = await getDriverVolunteersByEmail(email);
    return { signups, error: null };
  } catch (e) {
    console.error("lookup driver volunteer signups error:", e);
    return { signups: [], error: "Failed to look up signups. Please try again." };
  }
}

export async function getMyDonationSignups(email: string) {
  try {
    const signups = await getDonationSignupsByEmail(email);
    return { signups, error: null };
  } catch (e) {
    console.error("lookup donation signups error:", e);
    return { signups: [], error: "Failed to look up signups. Please try again." };
  }
}
export async function getMyVolunteerMealSignups(email: string) {
  try {
    const signups = await getVolunteerSignupsByEmail(email);
    return { signups, error: null };
  } catch (e) {
    console.error("lookup volunteer meal signups error:", e);
    return { signups: [], error: "Failed to look up signups. Please try again." };
  }
}

export async function getMyChristmasDinnerRsvps(email: string) {
  try {
    const rsvps = await getChristmasDinnerRsvpsByEmail(email);
    return { rsvps, error: null };
  } catch (e) {
    console.error("lookup Christmas Dinner RSVPs error:", e);
    return { rsvps: [], error: "Failed to look up RSVPs. Please try again." };
  }
}

export async function getMyChristmasDinnerDonations(email: string) {
  try {
    const donations = await getChristmasDinnerDonationsByEmail(email);
    return { donations, error: null };
  } catch (e) {
    console.error("lookup Christmas Dinner donations error:", e);
    return { donations: [], error: "Failed to look up donations. Please try again." };
  }
}
