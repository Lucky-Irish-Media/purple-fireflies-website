"use server";

import { headers } from "next/headers";

import bcrypt from "bcryptjs";
import { DriverVolunteerSchema, type DriverVolunteerFormState } from "@/app/lib/definitions";
import { createDriverVolunteer, getParticipantByEmail, createParticipant, updateParticipant, getDriverVolunteersByEmailOrPhone, getUserByEmail, createUser, createWaiverSignature, getWaiverSignatureByParticipantId, updateDriverParticipantStatus, isDeliveryDateClosed, getBlackoutDates } from "@/app/lib/db";
import { checkRateLimit } from "@/app/lib/rate-limit";
import { generateRandomPassword } from "@/app/lib/password";
import { sendVolunteerAccountEmail } from "@/app/lib/email";
import { isDriverSlotAllowedOnDate, formatDriverAvailabilityLabel } from "@/app/lib/delivery-day";
import { WAIVER_VERSION } from "@/app/lib/waiver";
import { ARCHIVED_PROGRAM_MESSAGE, isProgramActive } from "@/app/lib/programs";

function getErrorMessage(): string {
  return "An unexpected error occurred. Please try again.";
}

export async function submitDriverVolunteer(
  _state: DriverVolunteerFormState,
  formData: FormData
): Promise<DriverVolunteerFormState> {
  try {
    if (!(await isProgramActive("meal-delivery"))) {
      return { message: ARCHIVED_PROGRAM_MESSAGE };
    }

    const { allowed } = await checkRateLimit("signup:driver");
    if (!allowed) {
      return { message: "Too many signup attempts. Please try again in 15 minutes." };
    }

    const rawAvailability = formData.getAll("availability") as string[];
    const submittedAvailability = rawAvailability.map((entry) => {
      const [date, slot] = entry.split("|");
      return { date: date ?? "", slot: slot ?? "" };
    });
    const regions = formData.getAll("regions") as string[];

    // The waiver fields only render when the driver still needs to sign, so a
    // missing field comes back as null from formData.get(). Map null -> undefined
    // so the schema's .optional() (and .or(z.literal("")) for the phone) passes
    // for already-signed drivers re-submitting without the waiver section.
    const validatedFields = DriverVolunteerSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      onSignal: formData.get("onSignal"),
      availability: submittedAvailability,
      regions,
      driverLicenseNumber: formData.get("driverLicenseNumber") ?? undefined,
      licenseState: formData.get("licenseState") ?? undefined,
      vehicle: formData.get("vehicle") ?? undefined,
      licensePlate: formData.get("licensePlate") ?? undefined,
      emergencyContactName: formData.get("emergencyContactName") ?? undefined,
      emergencyContactPhone: formData.get("emergencyContactPhone") ?? undefined,
      signature: formData.get("signature") ?? undefined,
      waiverAcknowledged: formData.get("waiverAcknowledged") ?? undefined,
    });

    if (!validatedFields.success) {
      return { errors: validatedFields.error.flatten().fieldErrors };
    }

    const data = validatedFields.data;

    const seenAvailability = new Set<string>();
    const availability = data.availability.filter((item) => {
      const key = `${item.date}|${item.slot}`;
      if (seenAvailability.has(key)) return false;
      seenAvailability.add(key);
      return true;
    });

    const invalidSlotDate = availability.find((item) => !isDriverSlotAllowedOnDate(item.date, item.slot));
    if (invalidSlotDate) {
      return {
        message: invalidSlotDate.slot === "hot"
          ? "Hot meal deliveries are only available on Wednesdays and Thursdays."
          : "Frozen meal driver signups are not available on Wednesdays or Saturdays.",
      };
    }

    const blackoutDates = new Set(await getBlackoutDates());
    const uniqueDates = [...new Set(availability.map((item) => item.date))];
    for (const date of uniqueDates) {
      if (await isDeliveryDateClosed(date) || blackoutDates.has(date)) {
        return { message: `${new Date(date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })} is closed to new signups.` };
      }
    }

    let participant = await getParticipantByEmail(data.email);
    if (participant) {
      participant = await updateParticipant(participant.id, {
        name: data.name,
        email: data.email,
        phone: data.phone,
        address1: "",
        city: "",
        state: "OH",
        zipCode: "",
        contactMethod: "call",
      }, { actor: data.email, source: "driver_volunteer_public" });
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

    let hasSigned = participant.driver_liability === 1;
    if (!hasSigned) {
      const existingSig = await getWaiverSignatureByParticipantId(participant.id);
      if (existingSig) {
        hasSigned = true;
      }
    }

    if (!hasSigned) {
      const signature = data.signature?.trim();
      if (!signature) {
        return { errors: { signature: ["Signature is required."] } };
      }
      if (data.waiverAcknowledged !== true) {
        return { errors: { waiverAcknowledged: ["You must acknowledge the waiver terms."] } };
      }
      const emergencyPhone = data.emergencyContactPhone?.trim();
      if (emergencyPhone && emergencyPhone !== "") {
        const phoneTest = /^(\+1[-\s.]?)?\(?\d{3}\)?[-\s.]?\d{3}[-\s.]?\d{4}$/;
        if (!phoneTest.test(emergencyPhone)) {
          return { errors: { emergencyContactPhone: ["Please enter a valid phone number."] } };
        }
      }
      const hdrs = await headers();
      const ipAddress = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || hdrs.get("x-real-ip") || null;
      const userAgent = hdrs.get("user-agent") || null;
      await createWaiverSignature({
        participantId: participant.id,
        signerName: data.name,
        email: data.email,
        ipAddress,
        userAgent,
        waiverVersion: WAIVER_VERSION,
        driverLicenseNumber: data.driverLicenseNumber?.trim() || null,
        licenseState: data.licenseState?.trim() || null,
        vehicle: data.vehicle?.trim() || null,
        licensePlate: data.licensePlate?.trim() || null,
        emergencyContactName: data.emergencyContactName?.trim() || null,
        emergencyContactPhone: emergencyPhone || null,
      });
      await updateDriverParticipantStatus(participant.id, { driver_liability: 1 });
      hasSigned = true;
    }

    const existingVolunteers = await getDriverVolunteersByEmailOrPhone(data.email, data.phone);
    const existingKeys = new Set<string>();
    for (const v of existingVolunteers) {
      existingKeys.add(`${v.delivery_date}|${v.delivery_slot}`);
      if (v.delivery_slot === "any") {
        existingKeys.add(`${v.delivery_date}|*`);
      }
    }
    const isDuplicate = (item: { date: string; slot: string }) =>
      existingKeys.has(`${item.date}|${item.slot}`) || existingKeys.has(`${item.date}|*`);

    const newAvailability = availability.filter((item) => !isDuplicate(item));
    const duplicateAvailability = availability.filter((item) => isDuplicate(item));

    const signups = [];
    for (const item of newAvailability) {
      const signup = await createDriverVolunteer({
        participantId: participant.id,
        onSignal: data.onSignal,
        regions: data.regions.join(", "),
        deliveryDate: item.date,
        deliverySlot: item.slot,
      });
      signups.push(signup);
    }

    let accountCreated = false;
    const existingUser = await getUserByEmail(data.email);
    if (!existingUser) {
      const tempPassword = generateRandomPassword();
      const salt = await bcrypt.genSalt(12);
      const passwordHash = await bcrypt.hash(tempPassword, salt);
      await createUser({
        email: data.email,
        name: data.name,
        passwordHash,
        role: "volunteer",
        status: "pending",
      });
      await sendVolunteerAccountEmail(data.email, data.name, tempPassword);
      accountCreated = true;
    }

    let message = "success";
    const formatAvailability = (item: { date: string; slot: string }) =>
      formatDriverAvailabilityLabel(item.date, item.slot as Parameters<typeof formatDriverAvailabilityLabel>[1]);
    let selectedDates = newAvailability.map(formatAvailability).join(", ");

    if (duplicateAvailability.length > 0) {
      const dupFormatted = duplicateAvailability.map(formatAvailability).join(", ");
      if (newAvailability.length > 0) {
        message = `Added: ${selectedDates}. Already signed up: ${dupFormatted}.`;
      } else {
        message = `You were already signed up for: ${dupFormatted}.`;
      }
      selectedDates = availability.map(formatAvailability).join(", ");
    }

    return { message, selectedDates, accountCreated };
  } catch (e) {
    console.error("driver volunteer action error:", e);
    return { message: getErrorMessage() };
  }
}

export async function checkDriverWaiverStatus(email: string): Promise<{ signed: boolean }> {
  try {
    // Deliberately not rate-limited. This is a read-only lookup that decides whether the
    // waiver section is shown, so a throttled "not signed" answer would ask a Signed driver
    // to sign again. It also must not share the `signup:driver` budget: checks on email blur
    // used to consume the same 5-attempts-per-15-minutes global counter as submissions, so a
    // few visitors could both show the waiver to Signed drivers and block signups entirely.
    // The mutation path (submitDriverVolunteer) stays rate-limited.
    const participant = await getParticipantByEmail(email);
    if (!participant) {
      return { signed: false };
    }
    if (participant.driver_liability === 1) {
      return { signed: true };
    }
    const sig = await getWaiverSignatureByParticipantId(participant.id);
    if (sig) {
      return { signed: true };
    }
    return { signed: false };
  } catch (e) {
    console.error("checkDriverWaiverStatus error:", e);
    return { signed: false };
  }
}
