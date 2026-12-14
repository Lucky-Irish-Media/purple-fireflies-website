"use server";

import { revalidatePath } from "next/cache";
import { verifySession } from "@/app/lib/dal";
import { addBlackoutDate, removeBlackoutDate, isDeliveryDateBlackedOut } from "@/app/lib/db";

function isValidDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(dateStr + "T00:00:00");
  return !isNaN(d.getTime()) && d.toISOString().split("T")[0] === dateStr;
}

export type BlackoutActionState =
  | {
      errors?: Record<string, string[]>;
      message?: string;
      success?: boolean;
    }
  | undefined;

export async function addBlackoutDateAction(
  _prevState: BlackoutActionState,
  formData: FormData,
): Promise<BlackoutActionState> {
  try {
    await verifySession();

    const deliveryDate = String(formData.get("deliveryDate") ?? "").trim();
    const reason = String(formData.get("reason") ?? "").trim();

    if (!isValidDate(deliveryDate)) {
      return { errors: { deliveryDate: ["Please enter a valid date."] } };
    }

    if (await isDeliveryDateBlackedOut(deliveryDate)) {
      return { success: true, message: `${deliveryDate} is already a blackout date.` };
    }

    const added = await addBlackoutDate(deliveryDate, reason || undefined);
    revalidatePath("/admin/programs/meal-delivery");
    return {
      success: true,
      message: added ? `${deliveryDate} added to blackout dates.` : `${deliveryDate} is already a blackout date.`,
    };
  } catch (e) {
    console.error("addBlackoutDate action error:", e);
    return { message: "Failed to add blackout date. Please try again." };
  }
}

export async function removeBlackoutDateAction(
  deliveryDate: string,
): Promise<{ success: boolean; message: string }> {
  try {
    await verifySession();
    if (!isValidDate(deliveryDate)) {
      return { success: false, message: "Invalid blackout date." };
    }
    await removeBlackoutDate(deliveryDate);
    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: `${deliveryDate} removed from blackout dates.` };
  } catch (e) {
    console.error("removeBlackoutDate action error:", e);
    return { success: false, message: "Failed to remove blackout date." };
  }
}
