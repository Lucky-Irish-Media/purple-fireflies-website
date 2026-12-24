"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verifySession } from "@/app/lib/dal";
import type { PartnerDropoffWithDetails } from "@/app/lib/definitions";
import {
  getPartnerLocationById,
  createPartnerLocation,
  updatePartnerLocation,
  deletePartnerLocation,
  getPartnerDropoffById,
  getPartnerDropoffForLocationWeek,
  createPartnerDropoff,
  updatePartnerDropoff,
  deletePartnerDropoff,
  duplicatePartnerDropoff,
  getFrozenServiceWeekById,
} from "@/app/lib/db";

const phoneRegex = /^(\+1[-\s.]?)?\(?\d{3}\)?[-\s.]?\d{3}[-\s.]?\d{4}$/;

const stateAbbreviations = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"
] as const;

export type PartnerDropOffActionState =
  | {
      errors?: Record<string, string[]>;
      message?: string;
      success?: boolean;
      capacityWarning?: boolean;
      weekLabel?: string;
      projectedTotal?: number;
      weekCapacity?: number;
    }
  | undefined;

function isIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const date = new Date(dateStr + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === dateStr;
}

function isDateWithinWeek(dateStr: string, weekStart: string): boolean {
  if (!isIsoDate(dateStr) || !isIsoDate(weekStart)) return false;
  const date = new Date(dateStr + "T00:00:00Z");
  const start = new Date(weekStart + "T00:00:00Z");
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  return date >= start && date <= end;
}

function emptyToUndefined(value: unknown): unknown {
  return typeof value === "string" && value.trim() === "" ? undefined : value;
}

const OptionalEmailSchema = z.preprocess(
  emptyToUndefined,
  z.string().email("Please enter a valid contact email.").trim().optional(),
);

const OptionalPhoneSchema = z.preprocess(
  emptyToUndefined,
  z.string().regex(phoneRegex, "Please enter a valid contact phone.").trim().optional(),
);

const PartnerLocationSchema = z.object({
  id: z.preprocess(
    (v) => (v === null || v === undefined || v === "" ? undefined : v),
    z.coerce.number().int().positive().optional(),
  ),
  name: z.string().min(1, "Name is required.").max(150).trim(),
  address1: z.string().min(1, "Address is required.").max(200).trim(),
  address2: z.preprocess(emptyToUndefined, z.string().max(200).trim().optional()),
  city: z.string().min(1, "City is required.").max(100).trim(),
  state: z.enum(stateAbbreviations, "Please select a valid state."),
  zipCode: z.string().min(5, "ZIP code is required.").max(10).trim(),
  contactName: z.preprocess(emptyToUndefined, z.string().max(150).trim().optional()),
  contactPhone: OptionalPhoneSchema,
  contactEmail: OptionalEmailSchema,
  notes: z.preprocess(emptyToUndefined, z.string().max(2000).trim().optional()),
});

export async function savePartnerLocationAction(
  _prevState: PartnerDropOffActionState,
  formData: FormData,
): Promise<PartnerDropOffActionState> {
  try {
    await verifySession();

    const validated = PartnerLocationSchema.safeParse({
      id: formData.get("id"),
      name: formData.get("name"),
      address1: formData.get("address1"),
      address2: formData.get("address2"),
      city: formData.get("city"),
      state: formData.get("state"),
      zipCode: formData.get("zipCode"),
      contactName: formData.get("contactName"),
      contactPhone: formData.get("contactPhone"),
      contactEmail: formData.get("contactEmail"),
      notes: formData.get("notes"),
    });

    if (!validated.success) {
      return { errors: validated.error.flatten().fieldErrors };
    }

    const data = validated.data;
    if (data.id) {
      await updatePartnerLocation(data.id, data);
    } else {
      await createPartnerLocation(data);
    }

    revalidatePath("/admin/programs/meal-delivery");
    return {
      success: true,
      message: data.id ? "Partner location updated." : "Partner location added.",
    };
  } catch (e) {
    console.error("savePartnerLocation action error:", e);
    return { message: "Failed to save partner location. Please try again." };
  }
}

export async function deletePartnerLocationAction(
  id: number,
): Promise<{ success: boolean; message: string }> {
  try {
    await verifySession();
    const location = await getPartnerLocationById(id);
    if (!location) {
      return { success: false, message: "Partner location not found." };
    }
    const result = await deletePartnerLocation(id);
    if (!result.deleted) {
      return {
        success: false,
        message: `Cannot delete ${location.name} because it has ${result.dropoffCount} partner drop-off${result.dropoffCount === 1 ? "" : "s"}. Delete those drop-offs first.`,
      };
    }
    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: `${location.name} deleted.` };
  } catch (e) {
    console.error("deletePartnerLocation action error:", e);
    return { success: false, message: "Failed to delete partner location." };
  }
}

const PartnerDropoffSchema = z.object({
  id: z.preprocess(
    (v) => (v === null || v === undefined || v === "" ? undefined : v),
    z.coerce.number().int().positive().optional(),
  ),
  partnerLocationId: z.coerce.number().int().positive("Please select a partner location."),
  frozenWeekId: z.coerce.number().int().positive("Please select a frozen meal week."),
  dropoffDate: z.string().min(1, "Drop-off date is required."),
  plateQuantity: z.coerce.number().int().min(1, "Plates must be at least 1."),
  comments: z.preprocess(emptyToUndefined, z.string().max(2000).trim().optional()),
});

export async function savePartnerDropoffAction(
  _prevState: PartnerDropOffActionState,
  formData: FormData,
): Promise<PartnerDropOffActionState> {
  try {
    await verifySession();

    const validated = PartnerDropoffSchema.safeParse({
      id: formData.get("id"),
      partnerLocationId: formData.get("partnerLocationId"),
      frozenWeekId: formData.get("frozenWeekId"),
      dropoffDate: formData.get("dropoffDate"),
      plateQuantity: formData.get("plateQuantity"),
      comments: formData.get("comments"),
    });

    if (!validated.success) {
      return { errors: validated.error.flatten().fieldErrors };
    }

    const data = validated.data;
    const location = await getPartnerLocationById(data.partnerLocationId);
    if (!location) {
      return { errors: { partnerLocationId: ["Please select an existing partner location."] } };
    }
    const week = await getFrozenServiceWeekById(data.frozenWeekId);
    if (!week) {
      return { errors: { frozenWeekId: ["Please select an existing frozen meal week."] } };
    }
    if (!isDateWithinWeek(data.dropoffDate, week.week_start)) {
      return {
        errors: {
          dropoffDate: [`Drop-off date must fall within ${week.label}.`],
        },
      };
    }

    const existing = await getPartnerDropoffForLocationWeek(
      data.partnerLocationId,
      data.frozenWeekId,
      data.id,
    );
    if (existing) {
      return { message: "This partner location already has a drop-off for the selected frozen week." };
    }

    let existingDropoff: PartnerDropoffWithDetails | null = null;
    if (data.id) {
      existingDropoff = await getPartnerDropoffById(data.id);
      if (!existingDropoff) {
        return { message: "Partner drop-off not found." };
      }
    }

    const otherPlates = existingDropoff && existingDropoff.frozen_week_id === data.frozenWeekId
      ? week.plates_requested - existingDropoff.plate_quantity
      : week.plates_requested;
    const projectedTotal = otherPlates + data.plateQuantity;
    const overrideCapacity = formData.get("overrideCapacity") === "true";
    if (projectedTotal > week.capacity && !overrideCapacity) {
      return {
        capacityWarning: true,
        weekLabel: week.label,
        projectedTotal,
        weekCapacity: week.capacity,
      };
    }

    if (data.id) {
      await updatePartnerDropoff(data.id, data);
    } else {
      await createPartnerDropoff(data);
    }

    revalidatePath("/admin/programs/meal-delivery");
    return {
      success: true,
      message: data.id ? "Partner drop-off updated." : "Partner drop-off added.",
    };
  } catch (e) {
    console.error("savePartnerDropoff action error:", e);
    return { message: "Failed to save partner drop-off. Please try again." };
  }
}

export async function deletePartnerDropoffAction(
  id: number,
): Promise<{ success: boolean; message: string }> {
  try {
    await verifySession();
    const existing = await getPartnerDropoffById(id);
    if (!existing) {
      return { success: false, message: "Partner drop-off not found." };
    }
    await deletePartnerDropoff(id);
    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: "Partner drop-off deleted." };
  } catch (e) {
    console.error("deletePartnerDropoff action error:", e);
    return { success: false, message: "Failed to delete partner drop-off." };
  }
}

const DuplicatePartnerDropoffSchema = z.object({
  id: z.coerce.number().int().positive(),
  weekId: z.coerce.number().int().positive("Please select a frozen meal week."),
});

export async function duplicatePartnerDropoffAction(
  _prevState: PartnerDropOffActionState,
  formData: FormData,
): Promise<PartnerDropOffActionState> {
  try {
    await verifySession();

    const validated = DuplicatePartnerDropoffSchema.safeParse({
      id: formData.get("id"),
      weekId: formData.get("weekId"),
    });

    if (!validated.success) {
      return { errors: validated.error.flatten().fieldErrors };
    }

    const data = validated.data;
    const source = await getPartnerDropoffById(data.id);
    if (!source) {
      return { message: "Original partner drop-off not found." };
    }
    const targetWeek = await getFrozenServiceWeekById(data.weekId);
    if (!targetWeek) {
      return { errors: { weekId: ["Please select an existing frozen meal week."] } };
    }
    const existing = await getPartnerDropoffForLocationWeek(
      source.partner_location_id,
      data.weekId,
    );
    if (existing) {
      return {
        message: `${source.location_name} already has a drop-off for ${targetWeek.label}.`,
      };
    }

    const projectedTotal = targetWeek.plates_requested + source.plate_quantity;
    const overrideCapacity = formData.get("overrideCapacity") === "true";
    if (projectedTotal > targetWeek.capacity && !overrideCapacity) {
      return {
        capacityWarning: true,
        weekLabel: targetWeek.label,
        projectedTotal,
        weekCapacity: targetWeek.capacity,
      };
    }

    await duplicatePartnerDropoff(data.id, data.weekId);
    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: `Partner drop-off duplicated to ${targetWeek.label}.` };
  } catch (e) {
    console.error("duplicatePartnerDropoff action error:", e);
    return { message: "Failed to duplicate partner drop-off. Please try again." };
  }
}
