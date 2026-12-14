"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verifySession } from "@/app/lib/dal";
import type { VolunteerInterestStatus } from "@/app/lib/definitions";
import { updateVolunteerInterestStatus } from "@/app/lib/db";

const StatusSchema = z.enum(["new", "contacted", "matched"]);

export async function updateVolunteerInterestStatusAction(
  id: number,
  status: VolunteerInterestStatus
): Promise<{ success: boolean; message: string }> {
  try {
    const session = await verifySession();
    if (session.role !== "admin") {
      return { success: false, message: "Not authorized." };
    }

    const submissionId = z.coerce.number().int().positive().safeParse(id);
    if (!submissionId.success) {
      return { success: false, message: "Invalid submission." };
    }

    const parsedStatus = StatusSchema.safeParse(status);
    if (!parsedStatus.success) {
      return { success: false, message: "Invalid status." };
    }

    await updateVolunteerInterestStatus(submissionId.data, parsedStatus.data);
    revalidatePath("/admin/volunteer-interests");

    return { success: true, message: `Marked as ${parsedStatus.data}.` };
  } catch (e) {
    console.error("updateVolunteerInterestStatusAction error:", e);
    return { success: false, message: "Failed to update status. Please try again." };
  }
}
