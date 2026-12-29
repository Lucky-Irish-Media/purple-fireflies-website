"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verifySession } from "@/app/lib/dal";
import {
  createFrozenServiceWeek,
  updateFrozenServiceWeek,
  deleteFrozenServiceWeek,
  getFrozenServiceWeekById,
  createFrozenMealRequest,
  updateFrozenMealRequest,
  deleteFrozenMealRequest,
  getFrozenMealRequestById,
  getActiveFrozenRequestForParticipantWeek,
  getParticipantByEmail,
  getParticipantById,
  createParticipant,
  updateParticipant,
  getMealSignupsByParticipantAndDate,
  scheduleFrozenMealRequest,
  cancelFrozenMealRequest,
} from "@/app/lib/db";
import { sendMealSignupConfirmation } from "@/app/lib/email";

function isValidDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(dateStr + "T00:00:00");
  return !isNaN(d.getTime()) && d.toISOString().split("T")[0] === dateStr;
}

const phoneRegex = /^(\+1[-\s.]?)?\(?\d{3}\)?[-\s.]?\d{3}[-\s.]?\d{4}$/;

const stateAbbreviations = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"
] as const;

export type FrozenMealActionState =
  | {
      errors?: Record<string, string[]>;
      message?: string;
      success?: boolean;
    }
  | undefined;

const FrozenWeekSchema = z.object({
  id: z.preprocess(
    (v) => (v === null || v === undefined || v === "" ? undefined : v),
    z.coerce.number().int().positive().optional(),
  ),
  weekStart: z.string().min(1, "Week start date is required."),
  capacity: z.coerce.number().int().min(1, "Capacity must be at least 1."),
});

export async function saveFrozenWeekAction(
  _prevState: FrozenMealActionState,
  formData: FormData,
): Promise<FrozenMealActionState> {
  try {
    await verifySession();

    const validated = FrozenWeekSchema.safeParse({
      id: formData.get("id"),
      weekStart: formData.get("weekStart"),
      capacity: formData.get("capacity"),
    });

    if (!validated.success) {
      return { errors: validated.error.flatten().fieldErrors };
    }

    const data = validated.data;
    if (!isValidDate(data.weekStart)) {
      return { errors: { weekStart: ["Please enter a valid week start date."] } };
    }

    const isOpenValue = formData.get("isOpen");
    const isOpen = isOpenValue === "true" || isOpenValue === "on";

    if (data.id) {
      await updateFrozenServiceWeek(data.id, {
        weekStart: data.weekStart,
        capacity: data.capacity,
        isOpen,
      });
    } else {
      await createFrozenServiceWeek({
        weekStart: data.weekStart,
        capacity: data.capacity,
        isOpen,
      });
    }

    revalidatePath("/admin/programs/meal-delivery");
    return {
      success: true,
      message: data.id ? "Frozen meal week updated." : "Frozen meal week created.",
    };
  } catch (e) {
    console.error("saveFrozenWeek action error:", e);
    return { message: "Failed to save frozen meal week. Please try again." };
  }
}

export async function toggleFrozenWeekOpenAction(
  weekId: number,
  isOpen: boolean,
): Promise<{ success: boolean; message: string }> {
  try {
    await verifySession();
    const week = await getFrozenServiceWeekById(weekId);
    if (!week) {
      return { success: false, message: "Frozen meal week not found." };
    }
    await updateFrozenServiceWeek(weekId, {
      weekStart: week.week_start,
      capacity: week.capacity,
      isOpen,
    });
    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: isOpen ? `${week.label} opened.` : `${week.label} closed.` };
  } catch (e) {
    console.error("toggleFrozenWeekOpen action error:", e);
    return { success: false, message: "Failed to update frozen meal week." };
  }
}

export async function deleteFrozenWeekAction(
  weekId: number,
): Promise<{ success: boolean; message: string }> {
  try {
    await verifySession();
    const week = await getFrozenServiceWeekById(weekId);
    if (!week) {
      return { success: false, message: "Frozen meal week not found." };
    }
    const result = await deleteFrozenServiceWeek(weekId);
    if (!result.deleted) {
      const blockers: string[] = [];
      if (result.requestCount > 0) {
        blockers.push(`${result.requestCount} frozen meal request${result.requestCount === 1 ? "" : "s"}`);
      }
      if (result.partnerDropoffCount > 0) {
        blockers.push(`${result.partnerDropoffCount} partner drop-off${result.partnerDropoffCount === 1 ? "" : "s"}`);
      }
      return {
        success: false,
        message: `Cannot delete ${week.label} because it has ${blockers.join(" and ")}. Close the week instead.`,
      };
    }
    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: `${week.label} deleted.` };
  } catch (e) {
    console.error("deleteFrozenWeek action error:", e);
    return { success: false, message: "Failed to delete frozen meal week." };
  }
}

const CreateFrozenRequestSchema = z.object({
  name: z.string().min(1, "Name is required.").trim(),
  email: z.string().email("Please enter a valid email.").trim(),
  phone: z.string().regex(phoneRegex, "Please enter a valid phone number.").trim(),
  address1: z.string().min(1, "Address is required.").trim(),
  address2: z.string().optional(),
  city: z.string().min(1, "City is required.").trim(),
  state: z.enum(stateAbbreviations, "Please select a valid state."),
  zipCode: z.string().min(5, "ZIP code is required.").max(10).trim(),
  contactMethod: z.enum(["call", "text", "email"], "Please select a contact method."),
  weekId: z.coerce.number().int().positive("Please select a frozen meal week."),
  plateQuantity: z.coerce.number().int().min(1, "Plates must be between 1 and 10.").max(10, "Plates must be between 1 and 10."),
  comments: z.string().optional(),
  internalNotes: z.string().optional(),
});

const UpdateFrozenRequestSchema = z.object({
  id: z.coerce.number().int().positive(),
  weekId: z.coerce.number().int().positive("Please select a frozen meal week."),
  plateQuantity: z.coerce.number().int().min(1, "Plates must be between 1 and 10.").max(10, "Plates must be between 1 and 10."),
  comments: z.string().optional(),
});

const DuplicateFrozenRequestSchema = z.object({
  id: z.coerce.number().int().positive(),
  weekId: z.coerce.number().int().positive("Please select a frozen meal week."),
});

const AssignFrozenRequestSchema = z.object({
  id: z.coerce.number().int().positive(),
  deliveryDate: z.string().min(1, "Delivery date is required."),
  deliveryWindow: z.enum(["morning", "afternoon"], { message: "Please select morning or afternoon." }),
});

export async function createFrozenRequestAction(
  _prevState: FrozenMealActionState,
  formData: FormData,
): Promise<FrozenMealActionState> {
  try {
    const session = await verifySession();

    const validated = CreateFrozenRequestSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      address1: formData.get("address1"),
      address2: formData.get("address2"),
      city: formData.get("city"),
      state: formData.get("state"),
      zipCode: formData.get("zipCode"),
      contactMethod: formData.get("contactMethod"),
      weekId: formData.get("weekId"),
      plateQuantity: formData.get("plateQuantity"),
      comments: formData.get("comments"),
      internalNotes: formData.get("internalNotes"),
    });

    if (!validated.success) {
      return { errors: validated.error.flatten().fieldErrors };
    }

    const data = validated.data;
    const week = await getFrozenServiceWeekById(data.weekId);
    if (!week) {
      return { errors: { weekId: ["Please select an existing frozen meal week."] } };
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
        internalNotes: data.internalNotes?.trim() ? data.internalNotes : undefined,
      }, { actor: session.email, source: "admin_frozen_request_create" });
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
        internalNotes: data.internalNotes,
      });
    }

    const existing = await getActiveFrozenRequestForParticipantWeek(participant.id, data.weekId);
    if (existing) {
      return { message: "This participant already has an active frozen request for the selected week." };
    }

    await createFrozenMealRequest({
      participantId: participant.id,
      weekId: data.weekId,
      plateQuantity: data.plateQuantity,
      comments: data.comments,
    });

    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: "Frozen meal request added successfully." };
  } catch (e) {
    console.error("createFrozenRequest action error:", e);
    return { message: "Failed to add frozen meal request. Please try again." };
  }
}

export async function updateFrozenRequestAction(
  _prevState: FrozenMealActionState,
  formData: FormData,
): Promise<FrozenMealActionState> {
  try {
    await verifySession();

    const validated = UpdateFrozenRequestSchema.safeParse({
      id: formData.get("id"),
      weekId: formData.get("weekId"),
      plateQuantity: formData.get("plateQuantity"),
      comments: formData.get("comments"),
    });

    if (!validated.success) {
      return { errors: validated.error.flatten().fieldErrors };
    }

    const data = validated.data;
    const existing = await getFrozenMealRequestById(data.id);
    if (!existing) {
      return { message: "Frozen meal request not found." };
    }
    if (existing.status !== "pending") {
      return { message: "Only pending frozen meal requests can be edited." };
    }

    const week = await getFrozenServiceWeekById(data.weekId);
    if (!week) {
      return { errors: { weekId: ["Please select an existing frozen meal week."] } };
    }

    const duplicate = await getActiveFrozenRequestForParticipantWeek(
      existing.participant_id,
      data.weekId,
      data.id,
    );
    if (duplicate) {
      return { message: "This participant already has an active frozen request for the selected week." };
    }

    await updateFrozenMealRequest(data.id, {
      weekId: data.weekId,
      plateQuantity: data.plateQuantity,
      comments: data.comments,
    });

    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: "Frozen meal request updated successfully." };
  } catch (e) {
    console.error("updateFrozenRequest action error:", e);
    return { message: "Failed to update frozen meal request. Please try again." };
  }
}

export async function duplicateFrozenRequestAction(
  _prevState: FrozenMealActionState,
  formData: FormData,
): Promise<FrozenMealActionState> {
  try {
    await verifySession();

    const validated = DuplicateFrozenRequestSchema.safeParse({
      id: formData.get("id"),
      weekId: formData.get("weekId"),
    });

    if (!validated.success) {
      return { errors: validated.error.flatten().fieldErrors };
    }

    const data = validated.data;
    const existing = await getFrozenMealRequestById(data.id);
    if (!existing) {
      return { message: "Original frozen meal request not found." };
    }

    const week = await getFrozenServiceWeekById(data.weekId);
    if (!week) {
      return { errors: { weekId: ["Please select an existing frozen meal week."] } };
    }

    const duplicate = await getActiveFrozenRequestForParticipantWeek(
      existing.participant_id,
      data.weekId,
    );
    if (duplicate) {
      return { message: "This participant already has an active frozen request for the selected week." };
    }

    await createFrozenMealRequest({
      participantId: existing.participant_id,
      weekId: data.weekId,
      plateQuantity: existing.plate_quantity,
      comments: existing.comments || undefined,
    });

    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: "Frozen meal request duplicated successfully." };
  } catch (e) {
    console.error("duplicateFrozenRequest action error:", e);
    return { message: "Failed to duplicate frozen meal request. Please try again." };
  }
}

export async function deleteFrozenRequestAction(
  id: number,
): Promise<{ success: boolean; message: string }> {
  try {
    await verifySession();
    const existing = await getFrozenMealRequestById(id);
    if (!existing) {
      return { success: false, message: "Frozen meal request not found." };
    }
    if (existing.status !== "pending") {
      return { success: false, message: "Only pending frozen meal requests can be deleted. Cancel scheduled requests instead." };
    }
    await deleteFrozenMealRequest(id);
    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: "Frozen meal request deleted." };
  } catch (e) {
    console.error("deleteFrozenRequest action error:", e);
    return { success: false, message: "Failed to delete frozen meal request." };
  }
}

export async function assignFrozenMealRequestAction(
  _prevState: FrozenMealActionState,
  formData: FormData,
): Promise<FrozenMealActionState> {
  try {
    await verifySession();

    const validated = AssignFrozenRequestSchema.safeParse({
      id: formData.get("id"),
      deliveryDate: formData.get("deliveryDate"),
      deliveryWindow: formData.get("deliveryWindow"),
    });

    if (!validated.success) {
      return { errors: validated.error.flatten().fieldErrors };
    }

    const data = validated.data;
    if (!isValidDate(data.deliveryDate)) {
      return { errors: { deliveryDate: ["Please enter a valid delivery date."] } };
    }

    const request = await getFrozenMealRequestById(data.id);
    if (!request) {
      return { message: "Frozen meal request not found." };
    }
    if (request.status !== "pending") {
      return { message: "Only pending frozen meal requests can be assigned a delivery date." };
    }

    const existingForDate = await getMealSignupsByParticipantAndDate(
      request.participant_id,
      data.deliveryDate,
    );
    if (existingForDate.length > 0) {
      return { message: "This participant already has a meal signup for that date." };
    }

    const participant = await getParticipantById(request.participant_id);
    if (!participant) {
      return { message: "Participant record not found." };
    }

    const { signup } = await scheduleFrozenMealRequest(data.id, data.deliveryDate, data.deliveryWindow);

    try {
      await sendMealSignupConfirmation([signup], participant);
    } catch (emailError) {
      console.error("frozen request confirmation email error:", emailError);
    }

    revalidatePath("/admin/programs/meal-delivery");
    return {
      success: true,
      message: "Delivery date assigned and confirmation sent.",
    };
  } catch (e) {
    console.error("assignFrozenMealRequest action error:", e);
    return { message: "Failed to assign delivery date. Please try again." };
  }
}

export async function cancelFrozenMealRequestAction(
  id: number,
): Promise<{ success: boolean; message: string }> {
  try {
    await verifySession();
    const request = await getFrozenMealRequestById(id);
    if (!request) {
      return { success: false, message: "Frozen meal request not found." };
    }
    if (request.status !== "scheduled") {
      return { success: false, message: "Only scheduled frozen meal requests can be cancelled. Delete pending requests instead." };
    }
    await cancelFrozenMealRequest(id);
    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: "Frozen meal request cancelled and linked signup removed." };
  } catch (e) {
    console.error("cancelFrozenMealRequest action error:", e);
    return { success: false, message: "Failed to cancel frozen meal request." };
  }
}
