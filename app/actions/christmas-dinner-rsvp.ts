"use server";

import { revalidatePath } from "next/cache";
import { ChristmasDinnerRsvpSchema, type ChristmasDinnerRsvpFormState } from "@/app/lib/definitions";
import { createChristmasDinnerRsvp } from "@/app/lib/db";
import { checkRateLimit } from "@/app/lib/rate-limit";
import { ARCHIVED_PROGRAM_MESSAGE, isProgramActive } from "@/app/lib/programs";

export async function submitChristmasDinnerRsvp(
  _state: ChristmasDinnerRsvpFormState,
  formData: FormData,
): Promise<ChristmasDinnerRsvpFormState> {
  try {
    if (!(await isProgramActive("winter-food-drive"))) {
      return { message: ARCHIVED_PROGRAM_MESSAGE };
    }

    const { allowed } = await checkRateLimit("signup:christmas-dinner");
    if (!allowed) {
      return { message: "Too many RSVP attempts. Please try again in 15 minutes." };
    }

    const validated = ChristmasDinnerRsvpSchema.safeParse({
      email: formData.get("email"),
      adults: formData.get("adults"),
      children: formData.get("children"),
      bringingDonations: formData.get("bringingDonations"),
    });

    if (!validated.success) {
      return { errors: validated.error.flatten().fieldErrors as Record<string, string[]> };
    }

    const data = validated.data;
    await createChristmasDinnerRsvp({
      email: data.email.toLowerCase(),
      adults: data.adults,
      children: data.children,
      bringing_donations: data.bringingDonations ? 1 : 0,
    });

    revalidatePath("/programs/winter-food-drive/christmas-dinner");
    revalidatePath("/admin/programs/winter-food-drive");

    return { message: "success", success: true };
  } catch (e) {
    console.error("submitChristmasDinnerRsvp error:", e);
    return { message: "An unexpected error occurred. Please try again." };
  }
}
