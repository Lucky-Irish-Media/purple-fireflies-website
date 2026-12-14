"use server";

import { VolunteerInterestSchema, type VolunteerInterestFormState } from "@/app/lib/definitions";
import { createVolunteerInterestSignup } from "@/app/lib/db";
import { checkRateLimit } from "@/app/lib/rate-limit";
import { sendVolunteerInterestConfirmationEmail } from "@/app/lib/email";

export async function submitVolunteerInterest(
  _state: VolunteerInterestFormState,
  formData: FormData
): Promise<VolunteerInterestFormState> {
  try {
    const { allowed } = await checkRateLimit("signup:volunteer-interest");
    if (!allowed) {
      return { message: "Too many signup attempts. Please try again in 15 minutes." };
    }

    const validated = VolunteerInterestSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      interests: formData.getAll("interests"),
      timeCommitment: formData.get("timeCommitment"),
      comments: formData.get("comments") || undefined,
    });

    if (!validated.success) {
      return { errors: validated.error.flatten().fieldErrors };
    }

    const data = validated.data;
    await createVolunteerInterestSignup({
      name: data.name,
      email: data.email,
      phone: data.phone,
      interests: [...data.interests],
      timeCommitment: data.timeCommitment,
      comments: data.comments,
    });

    try {
      await sendVolunteerInterestConfirmationEmail({
        to: data.email,
        name: data.name,
        interests: [...data.interests],
      });
    } catch (e) {
      console.error("volunteer interest confirmation email error:", e);
    }

    return { message: "success", success: true, name: data.name };
  } catch (e) {
    console.error("submitVolunteerInterest error:", e);
    return { message: "An unexpected error occurred. Please try again." };
  }
}
