"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verifySession } from "@/app/lib/dal";
import {
  PROGRAM_SLUGS,
  getProgramDefinition,
  getProgramsWithStatus,
  setProgramStatus,
  type ProgramWithStatus,
} from "@/app/lib/programs";

export type ProgramsActionState = {
  success?: boolean;
  message?: string;
  programs?: ProgramWithStatus[];
} | undefined;

const UpdateProgramStatusSchema = z.object({
  slug: z.enum(PROGRAM_SLUGS),
  status: z.enum(["active", "archived"]),
});

export async function updateProgramStatusAction(
  _prevState: ProgramsActionState,
  formData: FormData,
): Promise<ProgramsActionState> {
  try {
    const session = await verifySession();
    if (session.role !== "admin") {
      return {
        success: false,
        message: "Unauthorized. Only admins can change program status.",
      };
    }

    const validated = UpdateProgramStatusSchema.safeParse({
      slug: formData.get("slug"),
      status: formData.get("status"),
    });

    if (!validated.success) {
      return { success: false, message: "Invalid program status request." };
    }

    const { slug, status } = validated.data;
    await setProgramStatus(slug, status);
    const programs = await getProgramsWithStatus();
    const label = getProgramDefinition(slug).adminLabel;

    revalidatePath("/admin/programs");
    revalidatePath("/admin", "layout");
    revalidatePath("/", "layout");

    return {
      success: true,
      message:
        status === "archived"
          ? `${label} archived.`
          : `${label} reactivated.`,
      programs,
    };
  } catch (e) {
    console.error("updateProgramStatusAction error:", e);
    return { success: false, message: "Failed to update program status." };
  }
}
