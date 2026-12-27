"use server";

import { MealSignupSchema, type MealSignupFormState } from "@/app/lib/definitions";
import {
  createMealSignup,
  getParticipantByEmail,
  createParticipant,
  updateParticipant,
  getMealSignupsByEmail,
  getMealSignupCountForDate,
  isDeliveryDateClosed,
  addToWaitlist,
  getBlackoutDates,
  getFrozenServiceWeekById,
  getActiveFrozenRequestForParticipantWeek,
  createFrozenMealRequest,
} from "@/app/lib/db";
import { sendMealSignupConfirmation } from "@/app/lib/email";
import { ARCHIVED_PROGRAM_MESSAGE, isProgramActive } from "@/app/lib/programs";
import { checkRateLimit } from "@/app/lib/rate-limit";
import { isStandardDeliveryDay, getMealsCapForDate, isHolidayClosure } from "@/app/lib/delivery-day";

function isFirstWednesday(dateStr: string): boolean {
  const date = new Date(dateStr + "T00:00:00");
  return date.getDay() === 3 && date.getDate() <= 7;
}

function getErrorMessage(): string {
  return "An unexpected error occurred. Please try again.";
}

export async function submitMealSignup(
  _state: MealSignupFormState,
  formData: FormData
): Promise<MealSignupFormState> {
  try {
    if (!(await isProgramActive("meal-delivery"))) {
      return { message: ARCHIVED_PROGRAM_MESSAGE };
    }

    const { allowed } = await checkRateLimit("signup:meal");
    if (!allowed) {
      return { message: "Too many signup attempts. Please try again in 15 minutes." };
    }

    const deliveryDates = formData.getAll("deliveryDates") as string[];
    const waitlistDates = formData.getAll("waitlistDates") as string[];
    const frozenWeekIdsRaw = formData.getAll("frozenWeekIds").filter((v) => String(v).trim() !== "");

    const allDates = [...new Set([...deliveryDates, ...waitlistDates])];

    const validatedFields = MealSignupSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      address1: formData.get("address1"),
      address2: formData.get("address2"),
      city: formData.get("city"),
      state: formData.get("state"),
      zipCode: formData.get("zipCode"),
      regularQuantity: formData.get("regularQuantity"),
      veganQuantity: formData.get("veganQuantity"),
      contactMethod: formData.get("contactMethod"),
      deliveryDates: allDates,
      frozenPlateQuantity: formData.get("frozenPlateQuantity"),
      frozenWeekIds: frozenWeekIdsRaw,
      comments: formData.get("comments"),
    });

    if (!validatedFields.success) {
      return { errors: validatedFields.error.flatten().fieldErrors };
    }

    const data = validatedFields.data;
    const frozenWeekIds = [...new Set(data.frozenWeekIds)];

    const nonStandardDates = data.deliveryDates.filter((d) => !isStandardDeliveryDay(d));
    if (nonStandardDates.length > 0) {
      return { message: "Meal delivery signups are only available on Wednesdays and Thursdays." };
    }

    const holidayDates = data.deliveryDates.filter((d) => isHolidayClosure(d));
    if (holidayDates.length > 0) {
      return { message: "Meal delivery is not available on UCM-closed holidays." };
    }

    if (data.deliveryDates.length > 0) {
      const blackoutDates = new Set(await getBlackoutDates());
      const blackedOut = data.deliveryDates.filter((d) => blackoutDates.has(d));
      if (blackedOut.length > 0) {
        return { message: "Meal delivery is not available on the selected holiday dates. Please choose another date or request frozen meals." };
      }
    }

    if (data.veganQuantity > 0) {
      const invalidDates = data.deliveryDates.filter((d) => isFirstWednesday(d));
      if (invalidDates.length > 0) {
        return {
          errors: {
            veganQuantity: [
              `Vegan / GF meals are not available on ${invalidDates.length === 1 ? "the first Wednesday" : "the first Wednesdays"} of the month. Please select a different date or choose the Regular meal type.`,
            ],
          },
        };
      }
    }

    // Validate frozen weeks before creating/updating the participant.
    const requestedFrozenWeeks = [];
    for (const weekId of frozenWeekIds) {
      const week = await getFrozenServiceWeekById(weekId);
      if (!week) {
        return { errors: { frozenWeekIds: ["One of the selected frozen meal weeks no longer exists."] } };
      }
      if (!week.is_open) {
        return { errors: { frozenWeekIds: [`${week.label} is no longer open for frozen meal requests.`] } };
      }
      const remaining = Math.max(0, week.capacity - week.plates_requested);
      if (remaining <= 0) {
        return { errors: { frozenWeekIds: [`${week.label} is full for frozen meal requests.`] } };
      }
      if (data.frozenPlateQuantity > remaining) {
        return {
          errors: {
            frozenWeekIds: [
              `${week.label} only has ${remaining} frozen plate${remaining === 1 ? "" : "s"} remaining. Please lower the plate quantity or choose another week.`,
            ],
          },
        };
      }
      requestedFrozenWeeks.push(week);
    }

    const existingSignups = await getMealSignupsByEmail(data.email);
    const existingDates = new Set(existingSignups.map((s) => s.delivery_date));

    const newDates = deliveryDates.filter((d) => !existingDates.has(d));
    const newWaitlistDates = waitlistDates.filter((d) => !existingDates.has(d));
    const duplicateDates = [...new Set([...deliveryDates, ...waitlistDates])].filter((d) => existingDates.has(d));

    for (const date of newDates) {
      const closed = await isDeliveryDateClosed(date);
      const count = await getMealSignupCountForDate(date);
      if (closed || count >= getMealsCapForDate(date)) {
        return { message: `${new Date(date).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })} ${closed ? "is now closed" : "is now full"}. Please add it to the waitlist instead.` };
      }
    }

    for (const date of newWaitlistDates) {
      const closed = await isDeliveryDateClosed(date);
      const count = await getMealSignupCountForDate(date);
      if (!closed && count < getMealsCapForDate(date)) {
        return { message: `${new Date(date).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })} still has space available. Please sign up instead of joining the waitlist.` };
      }
    }

    let participant = await getParticipantByEmail(data.email);
    if (participant) {
      participant = await updateParticipant(participant.id, {
        name: data.name,
        email: data.email,
        phone: data.phone,
        address1: data.address1,
        address2: data.address2,
        city: data.city,
        state: data.state,
        zipCode: data.zipCode,
        contactMethod: data.contactMethod,
      }, { actor: data.email, source: "meal_signup_public" });
    } else {
      participant = await createParticipant({
        name: data.name,
        email: data.email,
        phone: data.phone,
        address1: data.address1,
        address2: data.address2,
        city: data.city,
        state: data.state,
        zipCode: data.zipCode,
        contactMethod: data.contactMethod,
      });
    }

    const signups = [];
    for (const deliveryDate of newDates) {
      const signup = await createMealSignup({
        participantId: participant.id,
        regularQuantity: data.regularQuantity,
        veganQuantity: data.veganQuantity,
        deliveryDate,
        comments: data.comments,
      });
      signups.push(signup);
    }

    const waitlisted: string[] = [];
    for (const deliveryDate of newWaitlistDates) {
      await addToWaitlist({
        participantId: participant.id,
        deliveryDate,
        regularQuantity: data.regularQuantity,
        veganQuantity: data.veganQuantity,
        comments: data.comments,
      });
      waitlisted.push(deliveryDate);
    }

    const createdFrozenWeeks: string[] = [];
    const duplicateFrozenWeeks: string[] = [];
    for (const week of requestedFrozenWeeks) {
      const existingRequest = await getActiveFrozenRequestForParticipantWeek(participant.id, week.id);
      if (existingRequest) {
        duplicateFrozenWeeks.push(week.label);
        continue;
      }
      await createFrozenMealRequest({
        participantId: participant.id,
        weekId: week.id,
        plateQuantity: data.frozenPlateQuantity,
        comments: data.comments,
      });
      createdFrozenWeeks.push(week.label);
    }

    // No email is sent for a frozen request at submission time. If hot meals
    // were also requested, the normal hot confirmation email still goes out.
    await sendMealSignupConfirmation(signups, participant, waitlisted.length > 0 ? waitlisted : undefined);

    const formatDate = (d: string) => new Date(d).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });

    if (duplicateDates.length > 0 || duplicateFrozenWeeks.length > 0) {
      const addedParts: string[] = [];
      const addedHot = [...newDates, ...newWaitlistDates].map(formatDate).join(", ");
      if (addedHot) addedParts.push(addedHot);
      if (createdFrozenWeeks.length > 0) addedParts.push(`Frozen: ${createdFrozenWeeks.join(", ")}`);

      const dupParts: string[] = [];
      if (duplicateDates.length > 0) dupParts.push(duplicateDates.map(formatDate).join(", "));
      if (duplicateFrozenWeeks.length > 0) dupParts.push(`Frozen: ${duplicateFrozenWeeks.join(", ")}`);

      if (addedParts.length === 0) {
        return { message: `You were already signed up for: ${dupParts.join("; ")}.` };
      }
      return { message: `Added: ${addedParts.join("; ")}. Already signed up: ${dupParts.join("; ")}.` };
    }

    const hotRequested = signups.length > 0 || waitlisted.length > 0;
    const frozenRequested = createdFrozenWeeks.length > 0;

    if (frozenRequested && !hotRequested) {
      return { message: "frozen_success", frozenWeeks: createdFrozenWeeks.join(", ") };
    }

    if (frozenRequested && hotRequested) {
      return {
        message: "combined_success",
        selectedDate: newDates.map(formatDate).join(", "),
        waitlistedDates: newWaitlistDates.map(formatDate).join(", "),
        frozenWeeks: createdFrozenWeeks.join(", "),
      };
    }

    if (signups.length > 0 && waitlisted.length === 0) {
      const datesFormatted = newDates.map(formatDate).join(", ");
      return { message: "success", selectedDate: datesFormatted };
    }

    if (signups.length === 0 && waitlisted.length > 0) {
      const datesFormatted = newWaitlistDates.map(formatDate).join(", ");
      return { message: "waitlist_success", selectedDate: datesFormatted };
    }

    const signedUp = newDates.map(formatDate).join(", ");
    const waitlistedStr = newWaitlistDates.map(formatDate).join(", ");
    return { message: "mixed_success", selectedDate: signedUp, waitlistedDates: waitlistedStr };
  } catch (e) {
    console.error("meal signup action error:", e);
    return { message: getErrorMessage() };
  }
}
