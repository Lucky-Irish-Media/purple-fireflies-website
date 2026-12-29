"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verifySession } from "@/app/lib/dal";
import { createDriverVolunteer, updateDriverVolunteer, getDriverVolunteers, getDriverById, getDriverVolunteersByParticipantAndDate, getParticipantByEmail, createParticipant, updateParticipant, updateDriverBag, updateDriverParticipantStatus, getWaiverSignatureByParticipantId } from "@/app/lib/db";
import type { WaiverSignature } from "@/app/lib/db";
import type { DriverVolunteerWithParticipant } from "@/app/lib/definitions";

const phoneRegex = /^(\+1[-\s.]?)?\(?\d{3}\)?[-\s.]?\d{3}[-\s.]?\d{4}$/;

const regions = ["North", "South", "East", "West", "The Plains", "Chauncey", "Glouster/Jacksonville/Trimble"] as const;
const deliverySlots = ["any", "hot", "frozen_morning", "frozen_afternoon"] as const;

const AdminDriverVolunteerSchema = z.object({
  name: z.string().min(1, "Name is required.").trim(),
  email: z.string().email("Please enter a valid email.").trim(),
  phone: z.string().regex(phoneRegex, "Please enter a valid phone number.").trim(),
  onSignal: z.enum(["yes", "no", "willing"], "Please select an option."),
  regions: z.array(z.enum(regions)).min(1, "Select at least one region."),
  deliveryDate: z.string().min(1, "Delivery date is required."),
  deliverySlot: z.enum(deliverySlots).default("any"),
});

export type AdminDriverVolunteerActionState = {
  errors?: Record<string, string[]>;
  message?: string;
  volunteers?: DriverVolunteerWithParticipant[];
} | undefined;

const AdminDriverVolunteerUpdateSchema = z.object({
  id: z.coerce.number(),
  name: z.string().min(1, "Name is required.").trim(),
  email: z.string().email("Please enter a valid email.").trim(),
  phone: z.string().regex(phoneRegex, "Please enter a valid phone number.").trim(),
  onSignal: z.enum(["yes", "no", "willing"], "Please select an option."),
  regions: z.array(z.enum(regions)).min(1, "Select at least one region."),
  deliveryDate: z.string().min(1, "Delivery date is required."),
  deliverySlot: z.enum(deliverySlots).default("any"),
});

export async function updateDriverVolunteerAction(
  _prevState: AdminDriverVolunteerActionState,
  formData: FormData,
): Promise<AdminDriverVolunteerActionState> {
  try {
    const session = await verifySession();

    const regions = formData.getAll("regions") as string[];

    const validated = AdminDriverVolunteerUpdateSchema.safeParse({
      id: formData.get("id"),
      name: formData.get("name"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      onSignal: formData.get("onSignal"),
      regions,
      deliveryDate: formData.get("deliveryDate"),
      deliverySlot: formData.get("deliverySlot") || undefined,
    });

    if (!validated.success) {
      return { errors: validated.error.flatten().fieldErrors };
    }

    const data = validated.data;

    let participant = await getParticipantByEmail(data.email);
    if (participant) {
      participant = await updateParticipant(participant.id, {
        name: data.name,
        email: data.email,
        phone: data.phone,
        address1: participant.address1 || "",
        address2: participant.address2 || undefined,
        city: participant.city || "",
        state: participant.state || "OH",
        zipCode: participant.zip_code || "",
        contactMethod: (participant.contact_method as "call" | "text" | "email") || "call",
        internalNotes: participant.internal_notes || undefined,
      }, { actor: session.email, source: "admin_driver_volunteer_update" });
    } else {
      participant = await createParticipant({
        name: data.name,
        email: data.email,
        phone: data.phone,
        address1: "",
        city: "",
        state: "OH",
        zipCode: "",
        contactMethod: "call",
      });
    }

    await updateDriverVolunteer(data.id, {
      participantId: participant.id,
      onSignal: data.onSignal,
      regions: data.regions.join(", "),
      deliveryDate: data.deliveryDate,
      deliverySlot: data.deliverySlot,
    });

    const volunteers = await getDriverVolunteers();

    revalidatePath("/admin/programs/meal-delivery");

    return { message: "Driver volunteer updated successfully.", volunteers };
  } catch (e) {
    console.error("updateDriverVolunteer action error:", e);
    return { message: "Failed to update driver volunteer. Please try again." };
  }
}

export async function createDriverVolunteerAction(
  _prevState: AdminDriverVolunteerActionState,
  formData: FormData,
): Promise<AdminDriverVolunteerActionState> {
  try {
    const session = await verifySession();

    const regions = formData.getAll("regions") as string[];

    const validated = AdminDriverVolunteerSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      onSignal: formData.get("onSignal"),
      regions,
      deliveryDate: formData.get("deliveryDate"),
      deliverySlot: formData.get("deliverySlot") || undefined,
    });

    if (!validated.success) {
      return { errors: validated.error.flatten().fieldErrors };
    }

    const data = validated.data;

    let participant = await getParticipantByEmail(data.email);
    if (participant) {
      participant = await updateParticipant(participant.id, {
        name: data.name,
        email: data.email,
        phone: data.phone,
        address1: participant.address1 || "",
        address2: participant.address2 || undefined,
        city: participant.city || "",
        state: participant.state || "OH",
        zipCode: participant.zip_code || "",
        contactMethod: (participant.contact_method as "call" | "text" | "email") || "call",
        internalNotes: participant.internal_notes || undefined,
      }, { actor: session.email, source: "admin_driver_volunteer_create" });
    } else {
      participant = await createParticipant({
        name: data.name,
        email: data.email,
        phone: data.phone,
        address1: "",
        city: "",
        state: "OH",
        zipCode: "",
        contactMethod: "call",
      });
    }

    await createDriverVolunteer({
      participantId: participant.id,
      onSignal: data.onSignal,
      regions: data.regions.join(", "),
      deliveryDate: data.deliveryDate,
      deliverySlot: data.deliverySlot,
    });

    const volunteers = await getDriverVolunteers();

    revalidatePath("/admin/programs/meal-delivery");

    return { message: "Driver volunteer added successfully.", volunteers };
  } catch (e) {
    console.error("createDriverVolunteer action error:", e);
    return { message: "Failed to add driver volunteer. Please try again." };
  }
}

export async function duplicateDriverVolunteerAction(
  _prevState: AdminDriverVolunteerActionState,
  formData: FormData,
): Promise<AdminDriverVolunteerActionState> {
  try {
    const session = await verifySession();

    const id = Number(formData.get("id"));
    const deliveryDate = formData.get("deliveryDate") as string;
    const rawSlot = (formData.get("deliverySlot") as string | null) || undefined;

    if (!id || !deliveryDate) {
      return { message: "Missing required fields." };
    }

    const slotParsed = z.enum(deliverySlots).safeParse(rawSlot);
    if (!slotParsed.success) {
      return { errors: { deliverySlot: ["Please select a valid delivery time."] } };
    }
    const deliverySlot = slotParsed.data;

    const existing = await getDriverById(id);
    if (!existing) {
      return { message: "Original volunteer not found." };
    }

    const existingForDate = await getDriverVolunteersByParticipantAndDate(existing.participant_id, deliveryDate);
    const alreadyMatches = existingForDate.some(
      (v) => v.delivery_slot === deliverySlot || v.delivery_slot === "any" || deliverySlot === "any",
    );
    if (alreadyMatches) {
      return { message: "This participant already has a volunteer entry for the selected date and time." };
    }

    await createDriverVolunteer({
      participantId: existing.participant_id,
      onSignal: existing.on_signal,
      regions: existing.regions,
      deliveryDate,
      deliverySlot,
    });

    const volunteers = await getDriverVolunteers();
    revalidatePath("/admin/programs/meal-delivery");

    return { message: "Volunteer duplicated successfully.", volunteers };
  } catch (e) {
    console.error("duplicateDriverVolunteer action error:", e);
    return { message: "Failed to duplicate volunteer. Please try again." };
  }
}

export async function updateDriverBagAction(formData: FormData): Promise<{ success: boolean; message: string }> {
  try {
    const session = await verifySession();

    const participantId = Number(formData.get("participantId"));
    const bagNumber = formData.get("bagNumber") as string | null;

    if (!participantId) {
      return { success: false, message: "Invalid participant ID." };
    }

    await updateDriverBag(participantId, bagNumber?.trim() ? bagNumber.trim() : null);

    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: "Bag updated." };
  } catch (e) {
    console.error("updateDriverBag action error:", e);
    return { success: false, message: "Failed to update bag." };
  }
}

export async function updateDriverStatusAction(formData: FormData): Promise<{ success: boolean; message: string }> {
  try {
    const session = await verifySession();

    const participantId = Number(formData.get("participantId"));
    if (!participantId) {
      return { success: false, message: "Invalid participant ID." };
    }

    const updates: { driver_liability?: number; driver_status?: "active" | "inactive" } = {};

    // Liability is sent as an explicit "on"/"" value from the checkbox cell.
    if (formData.has("liability")) {
      updates.driver_liability = formData.get("liability") === "on" ? 1 : 0;
    }
    // Status is only sent from the status toggle cell.
    if (formData.has("status")) {
      updates.driver_status = formData.get("status") === "active" ? "active" : "inactive";
    }

    if (Object.keys(updates).length === 0) {
      return { success: false, message: "No changes provided." };
    }

    await updateDriverParticipantStatus(participantId, updates);

    revalidatePath("/admin/programs/meal-delivery");
    return { success: true, message: "Driver status updated." };
  } catch (e) {
    console.error("updateDriverStatus action error:", e);
    return { success: false, message: "Failed to update driver status." };
  }
}

export async function updateDriverParticipantInfoAction(
  _prevState: AdminDriverVolunteerActionState,
  formData: FormData,
): Promise<AdminDriverVolunteerActionState> {
  try {
    const session = await verifySession();

    const participantId = Number(formData.get("participantId"));
    if (!participantId) {
      return { message: "Invalid participant." };
    }

    const phoneRegex = /^(\+1[-\s.]?)?\(?\d{3}\)?[-\s.]?\d{3}[-\s.]?\d{4}$/;
    const name = String(formData.get("name") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const phone = String(formData.get("phone") || "").trim();
    if (!name) return { errors: { name: ["Name is required."] } };
    if (!email) return { errors: { email: ["Email is required."] } };
    if (!phoneRegex.test(phone)) return { errors: { phone: ["Please enter a valid phone number."] } };

    const address1 = String(formData.get("address1") || "").trim();
    const address2 = String(formData.get("address2") || "").trim();
    const city = String(formData.get("city") || "").trim();
    const state = String(formData.get("state") || "OH").trim() || "OH";
    const zipCode = String(formData.get("zipCode") || "").trim();
    const contactMethod = (String(formData.get("contactMethod") || "call").trim() || "call") as "call" | "text" | "email";
    const internalNotes = String(formData.get("internalNotes") || "").trim();
    const bagNumber = String(formData.get("bagNumber") || "").trim();
    const driverStatus = (String(formData.get("driverStatus") || "active").trim() === "inactive" ? "inactive" : "active") as "active" | "inactive";
    const driverLiability = formData.get("driverLiability") === "on" ? 1 : 0;

    await updateParticipant(participantId, {
      name,
      email,
      phone,
      address1,
      address2: address2 || undefined,
      city,
      state,
      zipCode,
      contactMethod,
      internalNotes: internalNotes || undefined,
    }, { actor: session.email, source: "admin_driver_participant_info" });

    await updateDriverBag(participantId, bagNumber ? bagNumber : null);

    await updateDriverParticipantStatus(participantId, {
      driver_status: driverStatus,
      driver_liability: driverLiability,
    });

    const volunteers = await getDriverVolunteers();
    revalidatePath("/admin/programs/meal-delivery");
    return { message: "Volunteer info updated successfully.", volunteers };
  } catch (e) {
    console.error("updateDriverParticipantInfo action error:", e);
    return { message: "Failed to update volunteer info. Please try again." };
  }
}

export async function getDriverWaiverSignatureAction(participantId: number): Promise<WaiverSignature | null> {
  await verifySession();
  return getWaiverSignatureByParticipantId(participantId);
}
