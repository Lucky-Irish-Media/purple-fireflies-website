"use server";

import { revalidatePath } from "next/cache";
import { verifySession } from "@/app/lib/dal";
import {
  createAssignment,
  deleteAssignmentByMealSignupId,
  ensureAlwaysAvailableDriverVolunteer,
  getDriverById,
  getMealSignupById,
  updateAssignmentDetails,
} from "@/app/lib/db";
import { getAlwaysAvailableDriverByOptionValue } from "@/app/lib/always-available-drivers";

export interface AssignDriverResult {
  success: boolean;
  message: string;
  driver?: { id: number; name: string; phone: string; email: string };
}

export async function assignDriverAction(formData: FormData): Promise<AssignDriverResult> {
  try {
    await verifySession();

    const mealSignupId = Number(formData.get("mealSignupId"));
    const driverVolunteerId = String(formData.get("driverVolunteerId") ?? "");

    if (!mealSignupId) {
      return { success: false, message: "Invalid meal signup ID." };
    }

    if (!driverVolunteerId || driverVolunteerId === "0") {
      await deleteAssignmentByMealSignupId(mealSignupId);
      revalidatePath("/admin/programs/meal-delivery");
      return { success: true, message: "Driver unassigned." };
    }

    const alwaysDriver = getAlwaysAvailableDriverByOptionValue(driverVolunteerId);
    if (alwaysDriver) {
      const signup = await getMealSignupById(mealSignupId);
      if (!signup) {
        return { success: false, message: "Meal signup not found." };
      }
      const ensured = await ensureAlwaysAvailableDriverVolunteer(alwaysDriver.email, signup.delivery_date);
      await createAssignment(mealSignupId, ensured.id);
      revalidatePath("/admin/programs/meal-delivery");
      return {
        success: true,
        message: "Driver assigned.",
        driver: { id: ensured.id, name: ensured.name, phone: ensured.phone, email: ensured.email },
      };
    }

    const numericDriverId = Number(driverVolunteerId);
    if (!Number.isInteger(numericDriverId) || numericDriverId <= 0) {
      return { success: false, message: "Invalid driver." };
    }

    await createAssignment(mealSignupId, numericDriverId);
    const driver = await getDriverById(numericDriverId);
    revalidatePath("/admin/programs/meal-delivery");
    return {
      success: true,
      message: "Driver assigned.",
      driver: driver
        ? {
            id: driver.id,
            name: driver.participant_name,
            phone: driver.participant_phone,
            email: driver.participant_email,
          }
        : undefined,
    };
  } catch (e) {
    console.error("assign driver action error:", e);
    return { success: false, message: "Failed to assign driver." };
  }
}

export async function updateAssignmentAction(formData: FormData): Promise<{ success: boolean; message: string }> {
  try {
    await verifySession();

    const mealSignupId = Number(formData.get("mealSignupId"));
    const notes = formData.get("notes") as string | null;
    const bagNumber = formData.get("bagNumber") as string | null;

    if (!mealSignupId) {
      return { success: false, message: "Invalid meal signup ID." };
    }

    await updateAssignmentDetails(mealSignupId, {
      notes: notes || null,
      bag_number: bagNumber || null,
    });

    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: "Assignment details updated." };
  } catch (e) {
    console.error("update assignment action error:", e);
    return { success: false, message: "Failed to update assignment details." };
  }
}
