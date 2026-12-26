"use server";

import { revalidatePath } from "next/cache";
import { ChristmasDinnerDonationSchema, type ChristmasDinnerDonationFormState } from "@/app/lib/definitions";
import { createChristmasDinnerDonation } from "@/app/lib/db";
import { checkRateLimit } from "@/app/lib/rate-limit";
import { ARCHIVED_PROGRAM_MESSAGE, isProgramActive } from "@/app/lib/programs";

export async function submitChristmasDinnerDonation(
  _state: ChristmasDinnerDonationFormState,
  formData: FormData,
): Promise<ChristmasDinnerDonationFormState> {
  try {
    if (!(await isProgramActive("winter-food-drive"))) {
      return { message: ARCHIVED_PROGRAM_MESSAGE };
    }

    const { allowed } = await checkRateLimit("signup:christmas-dinner-donation");
    if (!allowed) {
      return { message: "Too many submission attempts. Please try again in 15 minutes." };
    }

    const validated = ChristmasDinnerDonationSchema.safeParse({
      email: formData.get("email"),
      phone: formData.get("phone"),
      method: formData.get("method"),
      address: formData.get("address") || undefined,
    });

    if (!validated.success) {
      return { errors: validated.error.flatten().fieldErrors as Record<string, string[]> };
    }

    const data = validated.data;
    await createChristmasDinnerDonation({
      email: data.email.toLowerCase(),
      phone: data.phone,
      method: data.method,
      address: data.method === "pickup" ? data.address?.trim() : null,
    });

    revalidatePath("/programs/winter-food-drive/christmas-dinner");
    revalidatePath("/admin/programs/winter-food-drive");

    return { message: "success", success: true };
  } catch (e) {
    console.error("submitChristmasDinnerDonation error:", e);
    return { message: "An unexpected error occurred. Please try again." };
  }
}
