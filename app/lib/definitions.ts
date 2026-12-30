import { z } from "zod";
import type { DeliveryDay, DriverDeliverySlot, FrozenDeliveryWindow } from "@/app/lib/delivery-day";
import { INTEREST_VALUES, TIME_COMMITMENT_VALUES } from "@/app/lib/volunteer-interests";

export const LoginFormSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email." }).trim(),
  password: z
    .string()
    .min(8, { message: "Password must be at least 8 characters." })
    .max(128, { message: "Password must be less than 128 characters." })
    .regex(/[a-zA-Z]/, { message: "Password must contain at least one letter." })
    .regex(/[0-9]/, { message: "Password must contain at least one number." })
    .regex(/[^a-zA-Z0-9]/, {
      message: "Password must contain at least one special character.",
    })
    .trim(),
});

const phoneRegex = /^(\+1[-\s.]?)?\(?\d{3}\)?[-\s.]?\d{3}[-\s.]?\d{4}$/;

const stateAbbreviations = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"
] as const;

export const ParticipantSchema = z.object({
  name: z.string().min(1, { message: "Name is required." }).trim(),
  email: z.string().email({ message: "Please enter a valid email." }).trim(),
  phone: z.string().regex(phoneRegex, { message: "Please enter a valid phone number." }).trim(),
  address1: z.string().min(1, { message: "Address line 1 is required." }).trim(),
  address2: z.string().optional(),
  city: z.string().min(1, { message: "City is required." }).trim(),
  state: z.enum(stateAbbreviations, { message: "Please select a valid state." }),
  zipCode: z.string().min(5, { message: "ZIP code is required." }).max(10).trim(),
  contactMethod: z.enum(["call", "text", "email"], { message: "Please select a contact method." }),
});

const optionalMealQuantity = z.preprocess(
  (value) => (value === null || value === undefined || value === "" ? 0 : value),
  z.coerce.number().int().min(0).max(2),
);

const optionalFrozenPlateQuantity = z.preprocess(
  (value) => (value === null || value === undefined || value === "" ? 1 : value),
  z.coerce.number().int().min(1).max(10),
);

export const MealSignupSchema = z
  .object({
    ...ParticipantSchema.shape,
    regularQuantity: optionalMealQuantity,
    veganQuantity: optionalMealQuantity,
    deliveryDates: z.array(z.string()).default([]),
    frozenPlateQuantity: optionalFrozenPlateQuantity,
    frozenWeekIds: z.array(z.coerce.number().int().positive()).default([]),
    comments: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const hotTotal = data.regularQuantity + data.veganQuantity;
    const hasHotDates = data.deliveryDates.length > 0;
    const hotSelected = hotTotal > 0 || hasHotDates;
    const frozenSelected = data.frozenWeekIds.length > 0;

    if (!hotSelected && !frozenSelected) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please select hot meal delivery dates or at least one frozen meal week.",
        path: ["frozenWeekIds"],
      });
    }

    if (hotSelected) {
      if (hotTotal < 1 || hotTotal > 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Total hot meals must be 1 or 2.",
          path: ["regularQuantity"],
        });
      }
      if (!hasHotDates) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please select at least one delivery date.",
          path: ["deliveryDates"],
        });
      }
    }

    if (frozenSelected) {
      if (data.frozenPlateQuantity < 1 || data.frozenPlateQuantity > 10) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Frozen plates must be between 1 and 10.",
          path: ["frozenPlateQuantity"],
        });
      }
    }
  });

const regions = ["North", "South", "East", "West", "The Plains", "Chauncey", "Glouster/Jacksonville/Trimble"] as const;

export const DriverVolunteerSchema = z.object({
  name: z.string().min(1, { message: "Name is required." }).trim(),
  email: z.string().email({ message: "Please enter a valid email." }).trim(),
  phone: z.string().regex(phoneRegex, { message: "Please enter a valid phone number." }).trim(),
  onSignal: z.enum(["yes", "no", "willing"], { message: "Please select an option." }),
  availability: z
    .array(
      z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Please select a valid delivery date." }),
        slot: z.enum(["hot", "frozen_morning", "frozen_afternoon"], { message: "Please select a valid delivery time." }),
      }),
    )
    .min(1, { message: "Please select at least one date and time slot." }),
  regions: z.array(z.enum(regions)).min(1, { message: "Please select at least one region." }),
  driverLicenseNumber: z.string().optional(),
  licenseState: z.string().optional(),
  vehicle: z.string().optional(),
  licensePlate: z.string().optional(),
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: z.string().regex(phoneRegex, { message: "Please enter a valid phone number." }).optional().or(z.literal("")),
  signature: z.string().optional(),
  waiverAcknowledged: z.coerce.boolean().optional(),
});

export type MealSignupFormState =
  | { errors?: { name?: string[]; email?: string[]; phone?: string[]; address1?: string[]; address2?: string[]; city?: string[]; state?: string[]; zipCode?: string[]; regularQuantity?: string[]; veganQuantity?: string[]; contactMethod?: string[]; deliveryDates?: string[]; frozenPlateQuantity?: string[]; frozenWeekIds?: string[]; comments?: string[] }; message?: string; selectedDate?: string; waitlistedDates?: string; frozenWeeks?: string }
  | undefined;

export type DriverVolunteerFormState =
  | { errors?: { name?: string[]; email?: string[]; phone?: string[]; onSignal?: string[]; availability?: string[]; regions?: string[]; driverLicenseNumber?: string[]; licenseState?: string[]; vehicle?: string[]; licensePlate?: string[]; emergencyContactName?: string[]; emergencyContactPhone?: string[]; signature?: string[]; waiverAcknowledged?: string[] }; message?: string; selectedDates?: string; accountCreated?: boolean }
  | undefined;

export const VolunteerInterestSchema = z.object({
  name: z.string().min(1, { message: "Name is required." }).trim(),
  email: z.string().email({ message: "Please enter a valid email." }).trim(),
  phone: z.string().regex(phoneRegex, { message: "Please enter a valid phone number." }).trim(),
  interests: z.array(z.enum(INTEREST_VALUES)).min(1, { message: "Pick at least one way to help, or choose 'Not sure yet, let's talk'." }),
  timeCommitment: z.enum(TIME_COMMITMENT_VALUES, { message: "Please pick roughly how much time you have to give." }),
  comments: z.string().optional(),
});

export type VolunteerInterestFormState =
  | {
      errors?: {
        name?: string[];
        email?: string[];
        phone?: string[];
        interests?: string[];
        timeCommitment?: string[];
        comments?: string[];
      };
      message?: string;
      success?: boolean;
      name?: string;
    }
  | undefined;

export type VolunteerInterestStatus = "new" | "contacted" | "matched";

export interface VolunteerInterest {
  id: number;
  name: string;
  email: string;
  phone: string;
  interests: string;
  time_commitment: string;
  comments: string | null;
  status: VolunteerInterestStatus;
  created_at: string;
  updated_at: string;
}

export const VolunteerProfileSchema = z.object({
  name: z.string().min(1, { message: "Name is required." }).trim(),
  email: z.string().email({ message: "Please enter a valid email." }).trim(),
  phone: z.string().regex(phoneRegex, { message: "Please enter a valid phone number." }).trim(),
  onSignal: z.enum(["yes", "no", "willing"], { message: "Please select an option." }),
  regions: z.array(z.enum(regions)).min(1, { message: "Please select at least one region." }),
});

export type VolunteerProfileFormState =
  | { errors?: { name?: string[]; email?: string[]; phone?: string[]; onSignal?: string[]; regions?: string[] }; message?: string; success?: boolean }
  | undefined;

export const VolunteerPasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { message: "Current password is required." }),
    newPassword: z
      .string()
      .min(8, { message: "Password must be at least 8 characters." })
      .max(128, { message: "Password must be less than 128 characters." })
      .regex(/[a-zA-Z]/, { message: "Password must contain at least one letter." })
      .regex(/[0-9]/, { message: "Password must contain at least one number." })
      .regex(/[^a-zA-Z0-9]/, {
        message: "Password must contain at least one special character.",
      })
      .trim(),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords don't match.",
    path: ["confirmPassword"],
  });

export type VolunteerPasswordFormState =
  | { errors?: { currentPassword?: string[]; newPassword?: string[]; confirmPassword?: string[] }; message?: string; success?: boolean }
  | undefined;

export type CancelVolunteerSignupState =
  | { message?: string; success?: boolean }
  | undefined;

export type LoginFormState =
  | { errors?: { email?: string[]; password?: string[] }; message?: string }
  | undefined;

export interface SessionPayload {
  userId: number;
  email: string;
  role: string;
  expiresAt: Date;
}

export interface Participant {
  id: number;
  name: string;
  email: string;
  phone: string;
  address1: string;
  address2: string | null;
  city: string;
  state: string;
  zip_code: string;
  contact_method: "call" | "text" | "email";
  internal_notes: string | null;
  bag_number: string | null;
  driver_liability: number;
  driver_status: "active" | "inactive";
  created_at: string;
  updated_at: string;
}

export interface ParticipantChangeLog {
  id: number;
  participant_id: number;
  changed_at: string;
  actor: string | null;
  source: string | null;
  field_name: string;
  old_value: string | null;
  new_value: string | null;
  participant_name?: string;
  participant_email?: string;
}

export type MealKind = "hot" | "frozen";

export interface MealSignup {
  id: number;
  participant_id: number;
  regular_quantity: number;
  vegan_quantity: number;
  delivery_day: DeliveryDay;
  delivery_date: string;
  comments: string | null;
  bag_number: string | null;
  status: "active" | "out_of_range";
  meal_kind: MealKind;
  delivery_window: FrozenDeliveryWindow | null;
  created_at: string;
}

export type FrozenMealRequestStatus = "pending" | "scheduled" | "cancelled";

export interface FrozenServiceWeek {
  id: number;
  label: string;
  week_start: string;
  capacity: number;
  is_open: number;
  created_at: string;
  updated_at: string;
}

export interface FrozenServiceWeekWithCount extends FrozenServiceWeek {
  plates_requested: number;
  partner_plates: number;
}

export interface PartnerLocation {
  id: number;
  name: string;
  address1: string;
  address2: string | null;
  city: string;
  state: string;
  zip_code: string;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PartnerDropoff {
  id: number;
  partner_location_id: number;
  frozen_week_id: number;
  dropoff_date: string;
  plate_quantity: number;
  comments: string | null;
  created_at: string;
  updated_at: string;
}

export interface PartnerDropoffWithDetails extends PartnerDropoff {
  location_name: string;
  location_address1: string;
  location_address2: string | null;
  location_city: string;
  location_state: string;
  location_zip_code: string;
  location_contact_name: string | null;
  location_contact_phone: string | null;
  location_contact_email: string | null;
  location_notes: string | null;
  week_label: string;
  week_start: string;
  week_capacity: number;
}

export interface FrozenMealRequest {
  id: number;
  participant_id: number;
  week_id: number;
  plate_quantity: number;
  status: FrozenMealRequestStatus;
  meal_signup_id: number | null;
  comments: string | null;
  created_at: string;
  assigned_at: string | null;
}

export interface FrozenMealRequestWithDetails extends FrozenMealRequest {
  participant_name: string;
  participant_email: string;
  participant_phone: string;
  participant_address1: string;
  participant_address2: string | null;
  participant_city: string;
  participant_state: string;
  participant_zip_code: string;
  participant_contact_method: string;
  participant_internal_notes: string | null;
  week_label: string;
  week_start: string;
  week_capacity: number;
  delivery_date: string | null;
  delivery_day: DeliveryDay | null;
  meal_signup_status: string | null;
  delivery_window: FrozenDeliveryWindow | null;
}

export interface BlackoutDeliveryDate {
  delivery_date: string;
  reason: string | null;
  created_at: string;
}

export interface DriverVolunteer {
  id: number;
  participant_id: number;
  on_signal: "yes" | "no" | "willing";
  regions: string;
  delivery_day: DeliveryDay;
  delivery_date: string;
  delivery_slot: DriverDeliverySlot;
  created_at: string;
}

export interface DeliveryAssignment {
  id: number;
  meal_signup_id: number;
  driver_volunteer_id: number;
  notes: string | null;
  bag_number: string | null;
  created_at: string;
}

export interface MealSignupWithParticipant extends MealSignup {
  participant_name: string;
  participant_email: string;
  participant_phone: string;
  participant_address1: string;
  participant_address2: string | null;
  participant_city: string;
  participant_state: string;
  participant_zip_code: string;
  participant_contact_method: string;
  participant_internal_notes: string | null;
}

export interface DriverVolunteerWithParticipant extends DriverVolunteer {
  participant_name: string;
  participant_email: string;
  participant_phone: string;
  participant_bag_number: string | null;
  participant_driver_liability: number;
  participant_driver_status: "active" | "inactive";
  participant_waiver_signed_at: string | null;
  participant_address1: string;
  participant_address2: string | null;
  participant_city: string;
  participant_state: string;
  participant_zip_code: string;
  participant_contact_method: string;
  participant_internal_notes: string | null;
  participant_created_at: string;
  participant_updated_at: string;
}

export interface VolunteerDelivery {
  meal_signup_id: number;
  delivery_date: string;
  delivery_day: string;
  recipient_name: string;
  recipient_phone: string;
  recipient_address: string;
  comments: string | null;
}

export interface VolunteerSignupWithDeliveries extends DriverVolunteerWithParticipant {
  deliveries: VolunteerDelivery[];
}

export interface VolunteerDashboard {
  signups: VolunteerSignupWithDeliveries[];
}

export interface MealSignupWithAssignment extends MealSignupWithParticipant {
  assignment_id: number | null;
  driver_id: number | null;
  driver_name: string | null;
  driver_phone: string | null;
  driver_email: string | null;
}

export interface AssignedRecipient {
  meal_signup_id: number;
  recipient_name: string;
  recipient_phone: string;
  address: string;
  regular_quantity: number;
  vegan_quantity: number;
  comments: string | null;
}

export interface DeliverySignupOverview {
  driver_volunteer_id: number;
  driver_name: string;
  driver_phone: string;
  delivery_day: DeliveryDay;
  delivery_date: string;
  delivery_slot: DriverDeliverySlot;
  assigned_count: number;
  assigned_recipients: AssignedRecipient[];
}

export type WaitlistStatus = "waiting" | "notified" | "converted" | "expired";

export interface WaitlistEntry {
  id: number;
  participant_id: number;
  delivery_date: string;
  regular_quantity: number;
  vegan_quantity: number;
  comments: string | null;
  status: WaitlistStatus;
  created_at: string;
}

export interface WaitlistEntryWithParticipant extends WaitlistEntry {
  participant_name: string;
  participant_email: string;
  participant_phone: string;
  participant_address1: string;
  participant_address2: string | null;
  participant_city: string;
  participant_state: string;
  participant_zip_code: string;
}

export const WaitlistSchema = z.object({
  deliveryDates: z.array(z.string()),
});

export const EVENT_STATUS_VALUES = ["draft", "published"] as const;
export type EventStatus = (typeof EVENT_STATUS_VALUES)[number];

export interface Event {
  id: number;
  title: string;
  slug: string | null;
  description: string | null;
  body: string | null;
  status: EventStatus;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  url: string | null;
  created_at: string;
}

export const EventSchema = z.object({
  title: z.string().min(1, { message: "Title is required." }).trim(),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: "Use lowercase letters, numbers, and hyphens." })
    .optional()
    .or(z.literal("")),
  event_date: z.string().min(1, { message: "Date is required." }),
  start_time: z.string().optional(),
  end_time: z.string().optional(),
  location: z.string().optional(),
  description: z.string().optional(),
  body: z.string().optional(),
  status: z.enum(EVENT_STATUS_VALUES).default("draft"),
  url: z.union([z.string().url({ message: "Please enter a valid URL." }), z.literal("")]).optional(),
});

export interface NewsArticle {
  id: number;
  title: string;
  source: string;
  url: string;
  published_at: string;
  excerpt: string | null;
  created_at: string;
}

export const NewsArticleSchema = z.object({
  title: z.string().min(1, { message: "Title is required." }).trim(),
  source: z.string().min(1, { message: "Source is required." }).trim(),
  url: z.string().url({ message: "Please enter a valid URL." }),
  published_at: z.string().min(1, { message: "Published date is required." }),
  excerpt: z.string().optional(),
});

export const NEWSLETTER_STATUS_VALUES = ["draft", "published", "sent"] as const;
export type NewsletterStatus = (typeof NEWSLETTER_STATUS_VALUES)[number];

export const NewsletterSchema = z.object({
  title: z.string().min(1, { message: "Title is required." }).trim(),
  slug: z
    .string()
    .min(1, { message: "Slug is required." })
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: "Use lowercase letters, numbers, and hyphens." })
    .trim(),
  body: z.string().default(""),
  excerpt: z.string().optional(),
  status: z.enum(NEWSLETTER_STATUS_VALUES).default("draft"),
});

export interface Newsletter {
  id: number;
  title: string;
  slug: string;
  body: string;
  excerpt: string | null;
  status: NewsletterStatus;
  published_at: string | null;
  sent_at: string | null;
  recipient_count: number;
  author_user_id: number | null;
  attachment_key: string | null;
  attachment_name: string | null;
  attachment_type: string | null;
  attachment_size: number | null;
  created_at: string;
  updated_at: string;
}

export const NewsletterSubscriberSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email." }).trim(),
  name: z.string().optional(),
  tags: z.string().optional(),
});

export type NewsletterSubscriberStatus = "pending" | "confirmed" | "unsubscribed";

export interface NewsletterSubscriber {
  id: number;
  email: string;
  name: string | null;
  status: NewsletterSubscriberStatus;
  tags: string;
  confirm_token: string;
  unsubscribe_token: string;
  confirmed_at: string | null;
  unsubscribed_at: string | null;
  created_at: string;
  updated_at: string;
}

export const PetApplicationSchema = z.object({
  applicant_name: z.string().min(1, { message: "Name is required." }).trim(),
  applicant_email: z.string().email({ message: "Please enter a valid email." }).trim(),
  applicant_phone: z.string().regex(phoneRegex, { message: "Please enter a valid phone number." }).trim(),
  applicant_address: z.string().optional(),
  pet_name: z.string().min(1, { message: "Pet name is required." }).trim(),
  species: z.string().min(1, { message: "Species is required." }).trim(),
  breed: z.string().optional(),
  age_text: z.string().optional(),
  sex: z.string().optional(),
  story: z.string().min(1, { message: "Please tell us about your pet." }).trim(),
  needs: z.string().optional(),
  signature: z.string().optional(),
  waiverAcknowledged: z.coerce.boolean().optional(),
});

export type PetApplicationFormState =
  | { errors?: { applicant_name?: string[]; applicant_email?: string[]; applicant_phone?: string[]; applicant_address?: string[]; pet_name?: string[]; species?: string[]; breed?: string[]; age_text?: string[]; sex?: string[]; story?: string[]; needs?: string[]; signature?: string[]; waiverAcknowledged?: string[] }; message?: string; success?: boolean }
  | undefined;

export const LegalObserverSignupSchema = z.object({
  name: z.string().min(1, { message: "Name is required." }).trim(),
  email: z.string().email({ message: "Please enter a valid email." }).trim(),
  phone: z.string().regex(phoneRegex, { message: "Please enter a valid phone number." }).trim(),
  background: z.string().optional(),
  motivation: z.string().optional(),
  skills: z.string().optional(),
});

export const LegalObserverRequestSchema = z.object({
  contact_name: z.string().min(1, { message: "Contact name is required." }).trim(),
  contact_email: z.string().email({ message: "Please enter a valid email." }).trim(),
  contact_phone: z.string().regex(phoneRegex, { message: "Please enter a valid phone number." }).trim(),
  event_date: z.string().min(1, { message: "Event date is required." }),
  event_time: z.string().optional(),
  event_location: z.string().min(1, { message: "Event location is required." }).trim(),
  event_type: z.string().optional(),
  special_notes: z.string().optional(),
});

export type LegalObserverSignupFormState =
  | { errors?: { name?: string[]; email?: string[]; phone?: string[]; background?: string[]; motivation?: string[]; skills?: string[] }; message?: string }
  | undefined;

export type LegalObserverRequestFormState =
  | { errors?: { contact_name?: string[]; contact_email?: string[]; contact_phone?: string[]; event_date?: string[]; event_time?: string[]; event_location?: string[]; event_type?: string[]; special_notes?: string[] }; message?: string }
  | undefined;

export interface LegalObserverSignup {
  id: number;
  name: string;
  email: string;
  phone: string;
  background: string | null;
  motivation: string | null;
  skills: string | null;
  created_at: string;
}

export type LoRequestStatus = "pending" | "working" | "fulfilled" | "partial" | "unable" | "cancelled";

export const LO_REQUEST_STATUS_OPTIONS: { value: LoRequestStatus; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "working", label: "Working" },
  { value: "fulfilled", label: "Fulfilled" },
  { value: "partial", label: "Partial" },
  { value: "unable", label: "Unable" },
  { value: "cancelled", label: "Cancelled" },
];

export interface LegalObserverRequest {
  id: number;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  event_date: string;
  event_time: string | null;
  event_location: string;
  event_type: string | null;
  special_notes: string | null;
  status: LoRequestStatus;
  internal_notes: string | null;
  created_at: string;
  updated_at: string;
}

export const ANIMAL_STATUS_VALUES = ["draft", "accepting", "funded", "closed"] as const;

export type AnimalStatus = (typeof ANIMAL_STATUS_VALUES)[number];

export const ANIMAL_STATUS_OPTIONS: { value: AnimalStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "accepting", label: "Accepting sponsors" },
  { value: "funded", label: "Funded" },
  { value: "closed", label: "Closed" },
];

export const SPONSORSHIP_STATUS_VALUES = ["succeeded", "refunded", "failed"] as const;

export type SponsorshipStatus = (typeof SPONSORSHIP_STATUS_VALUES)[number];

export const NEED_CADENCE_OPTIONS: { value: string; label: string }[] = [
  { value: "one_time", label: "One-time" },
  { value: "monthly", label: "Monthly" },
];

/**
 * A single line on a pet's needs list, stored in `animals.needs_json`.
 * `cost_cents` is what that line actually costs, so the page can show real
 * numbers instead of a round goal. `cadence` stays a free string because an
 * admin may type "weekly" or "as needed" and a closed enum would silently
 * drop the whole need.
 */
export const AnimalNeedSchema = z.object({
  label: z.string().min(1, { message: "Label is required." }).trim(),
  cost_cents: z.coerce.number().int().nonnegative({ message: "Cost cannot be negative." }),
  cadence: z.string().min(1).trim().default("one_time"),
});

export type AnimalNeed = z.infer<typeof AnimalNeedSchema>;

export const AnimalNeedListSchema = z.array(AnimalNeedSchema);

/**
 * `needs_json` is free text written by an admin, so a bad value must not throw
 * on a public page. Null, invalid JSON, or a shape that does not match all
 * degrade to an empty list.
 */
export function parseAnimalNeeds(raw: string | null | undefined): AnimalNeed[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  const result = AnimalNeedListSchema.safeParse(parsed);
  return result.success ? result.data : [];
}

const booleanField = z
  .union([z.boolean(), z.literal("on"), z.literal("true"), z.literal("false"), z.literal("")])
  .transform((value) => value === true || value === "on" || value === "true");

export const AnimalSchema = z.object({
  slug: z
    .string()
    .min(1, { message: "Slug is required." })
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: "Use lowercase letters, numbers, and hyphens." })
    .trim(),
  name: z.string().min(1, { message: "Name is required." }).trim(),
  species: z.string().min(1, { message: "Species is required." }).trim(),
  breed: z.string().optional(),
  age_text: z.string().optional(),
  sex: z.string().optional(),
  tagline: z.string().optional(),
  bio: z.string().min(1, { message: "Bio is required." }).trim(),
  story: z.string().optional(),
  needs_json: z.string().optional(),
  goal_cents: z.coerce.number().int().min(0).default(0),
  gb_campaign_code: z.string().optional(),
  gb_campaign_url: z.union([z.string().url({ message: "Please enter a valid URL." }), z.literal("")]).optional(),
  status: z.enum(ANIMAL_STATUS_VALUES).default("draft"),
  is_published: booleanField.default(false),
  is_adoptable: booleanField.default(false),
  owner_consent_at: z.string().optional(),
  owner_consent_note: z.string().optional(),
  sort_order: z.coerce.number().int().default(0),
});

export type AnimalFormData = z.infer<typeof AnimalSchema>;

export const AnimalExpenseSchema = z.object({
  label: z.string().min(1, { message: "Description is required." }).trim(),
  amount_cents: z.coerce.number().int().positive({ message: "Amount must be greater than zero." }),
  vendor: z.string().optional(),
  spent_on: z.string().optional(),
});

export const AnimalPhotoSchema = z.object({
  photo_key: z.string().min(1, { message: "Photo key is required." }).trim(),
  alt: z.string().optional(),
  sort_order: z.coerce.number().int().default(0),
});

export interface Animal {
  id: number;
  slug: string;
  name: string;
  species: string;
  breed: string | null;
  age_text: string | null;
  sex: string | null;
  tagline: string | null;
  bio: string;
  story: string | null;
  needs_json: string | null;
  goal_cents: number;
  gb_campaign_code: string | null;
  gb_campaign_url: string | null;
  gb_raised_cents: number;
  gb_supporters: number;
  gb_synced_at: string | null;
  status: AnimalStatus;
  is_published: number;
  is_adoptable: number;
  owner_consent_at: string | null;
  owner_consent_note: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface AnimalPhoto {
  id: number;
  animal_id: number;
  photo_key: string;
  alt: string | null;
  sort_order: number;
  created_at: string;
}

export interface AnimalWithPhotos extends Animal {
  photos: AnimalPhoto[];
}

export const PET_APPLICATION_STATUS_VALUES = ["submitted", "contacted", "approved", "declined", "converted"] as const;
export type PetApplicationStatus = (typeof PET_APPLICATION_STATUS_VALUES)[number];

export const PET_APPLICATION_STATUS_OPTIONS: { value: PetApplicationStatus; label: string }[] = [
  { value: "submitted", label: "Submitted" },
  { value: "contacted", label: "Contacted" },
  { value: "approved", label: "Approved" },
  { value: "declined", label: "Declined" },
  { value: "converted", label: "Converted" },
];

export interface PetApplication {
  id: number;
  applicant_name: string;
  applicant_email: string;
  applicant_phone: string;
  applicant_address: string | null;
  pet_name: string;
  species: string;
  breed: string | null;
  age_text: string | null;
  sex: string | null;
  story: string;
  needs: string | null;
  availability: string | null;
  status: PetApplicationStatus;
  internal_notes: string | null;
  waiver_signed_at: string | null;
  waiver_signer_name: string | null;
  waiver_version: string | null;
  waiver_ip: string | null;
  waiver_user_agent: string | null;
  converted_animal_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface AnimalExpense {
  id: number;
  animal_id: number;
  label: string;
  amount_cents: number;
  vendor: string | null;
  spent_on: string | null;
  created_at: string;
}

export interface AnimalSponsorship {
  id: number;
  animal_id: number | null;
  gb_transaction_id: string;
  gb_plan_id: string | null;
  gb_campaign_code: string | null;
  amount_cents: number;
  fee_cents: number | null;
  donated_cents: number | null;
  is_recurring: number;
  donor_first_name: string | null;
  donor_last_name: string | null;
  donor_email: string | null;
  display_name: string | null;
  show_publicly: number;
  status: SponsorshipStatus;
  occurred_at: string | null;
  created_at: string;
}

/**
 * Admin-only: one sponsorship row joined to its animal. Carries donor PII
 * (`donor_email`), so it must never be passed into a public page, a public
 * component, or a public route handler. Only the admin sponsors table reads it.
 *
 * `animal_name` and `animal_slug` are null when the row has no `animal_id`, or
 * when the pet was deleted, so the donor ledger keeps the transaction either way.
 */
export interface AnimalSponsorshipWithAnimal extends AnimalSponsorship {
  animal_name: string | null;
  animal_slug: string | null;
}

/**
 * Writable animal fields. Cached Givebutter totals and timestamps are owned by
 * `updateGivebutterTotals()`, not by the admin form.
 */
// ---- Donation (Winter Food Drive) ----

export interface DonationRequest {
  id: number;
  item_name: string;
  requested_qty: number;
  unit: string;
  notes: string | null;
  received_qty: number;
  created_at: string;
  updated_at: string;
}

export interface DonationSignup {
  id: number;
  request_id: number;
  participant_id: number;
  quantity_pledged: number;
  status: "active" | "cancelled";
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DonationSignupWithParticipant extends DonationSignup {
  participant_name: string;
  participant_email: string;
  participant_phone: string;
  item_name: string;
  unit: string;
}

export interface DonationRequestWithTotals extends DonationRequest {
  pledged_qty: number;
  remaining: number;
}

export const DonationRequestSchema = z.object({
  item_name: z.string().min(1, { message: "Item name is required." }).trim(),
  requested_qty: z.coerce.number().int().min(1, { message: "Quantity must be at least 1." }),
  unit: z.string().optional(),
  notes: z.string().optional(),
});

export const DonationPledgeLineSchema = z.object({
  request_id: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().min(1, { message: "Quantity must be at least 1." }),
});

export const DonationPledgeSchema = z.object({
  name: z.string().min(1, { message: "Name is required." }).trim(),
  email: z.string().email({ message: "Please enter a valid email." }).trim(),
  phone: z.string().regex(phoneRegex, { message: "Please enter a valid phone number." }).trim(),
  contactMethod: z.enum(["call", "text", "email"]).default("email"),
  notes: z.string().optional(),
  lines: z.array(DonationPledgeLineSchema).min(1, { message: "Pledge at least one item." }),
});

export type DonationPledgeFormState =
  | { errors?: { name?: string[]; email?: string[]; phone?: string[]; contactMethod?: string[]; notes?: string[]; lines?: string[] }; message?: string; success?: boolean }
  | undefined;

// ---- Christmas Dinner (Winter Food Drive) ----

export interface ChristmasDinnerRsvp {
  id: number;
  email: string;
  adults: number;
  children: number;
  bringing_donations: number;
  created_at: string;
}

const rsvpCount = z.preprocess(
  (value) => (value === null || value === undefined || value === "" ? 0 : value),
  z.coerce.number().int().min(0).max(50),
);

const rsvpCheckbox = z.preprocess(
  (value) => value === true || value === "true" || value === "on" || value === "1",
  z.boolean(),
);

export const ChristmasDinnerRsvpSchema = z
  .object({
    email: z.string().email({ message: "Please enter a valid email." }).trim(),
    adults: rsvpCount,
    children: rsvpCount,
    bringingDonations: rsvpCheckbox,
  })
  .superRefine((data, ctx) => {
    if (data.adults + data.children < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please enter at least one adult or child.",
        path: ["adults"],
      });
    }
  });

export type ChristmasDinnerRsvpFormState =
  | {
      errors?: {
        email?: string[];
        adults?: string[];
        children?: string[];
        bringingDonations?: string[];
      };
      message?: string;
      success?: boolean;
    }
  | undefined;

export const CHRISTMAS_DINNER_DONATION_METHOD_VALUES = ["pickup", "meetup"] as const;
export type ChristmasDinnerDonationMethod = (typeof CHRISTMAS_DINNER_DONATION_METHOD_VALUES)[number];

export const CHRISTMAS_DINNER_DONATION_METHOD_OPTIONS: { value: ChristmasDinnerDonationMethod; label: string }[] = [
  { value: "pickup", label: "Request pickup" },
  { value: "meetup", label: "Want to meet up" },
];

export interface ChristmasDinnerDonation {
  id: number;
  email: string;
  phone: string | null;
  method: ChristmasDinnerDonationMethod;
  address: string | null;
  created_at: string;
}

export const ChristmasDinnerDonationSchema = z
  .object({
    email: z.string().email({ message: "Please enter a valid email." }).trim(),
    phone: z.string().regex(phoneRegex, { message: "Please enter a valid phone number." }).trim(),
    method: z.enum(CHRISTMAS_DINNER_DONATION_METHOD_VALUES, {
      message: "Please choose request pickup or want to meet up.",
    }),
    address: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.method === "pickup" && (!data.address || data.address.trim().length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Address is required for pickup.",
        path: ["address"],
      });
    }
  });

export type ChristmasDinnerDonationFormState =
  | {
      errors?: {
        email?: string[];
        phone?: string[];
        method?: string[];
        address?: string[];
      };
      message?: string;
      success?: boolean;
    }
  | undefined;

// ---- Volunteer Days / Kitchen Volunteers (Winter Food Drive) ----

export type VolunteerRole = "cooking" | "cleaning" | "packing";

export const VOLUNTEER_ROLES: VolunteerRole[] = ["cooking", "cleaning", "packing"];
export const VOLUNTEER_SLOT_CAPACITY = 5;

export interface VolunteerDay {
  id: number;
  date: string;
  title: string | null;
  notes: string | null;
  arrival_time: string | null;
  location: string | null;
  status: "open" | "closed";
  created_at: string;
  updated_at: string;
}

export interface VolunteerSignup {
  id: number;
  day_id: number;
  participant_id: number;
  role: VolunteerRole;
  is_group: number;
  group_name: string | null;
  headcount: number;
  status: "active" | "cancelled";
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface VolunteerSignupWithParticipant extends VolunteerSignup {
  participant_name: string;
  participant_email: string;
  participant_phone: string;
  day_date: string;
}

export interface VolunteerSignupWithDay extends VolunteerSignup {
  day_date: string;
  day_title: string | null;
  day_notes: string | null;
  day_arrival_time: string | null;
  day_location: string | null;
  day_status: string;
}

export const VolunteerDaySchema = z.object({
  date: z.string().min(1, { message: "Date is required." }),
  arrivalTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: "Arrival time must be a valid time (HH:MM)." }),
  location: z.string().min(1, { message: "Location is required." }).trim(),
  title: z.string().optional(),
  notes: z.string().optional(),
});

export const VolunteerSignupSchema = z.object({
  name: z.string().min(1, { message: "Name is required." }).trim(),
  email: z.string().email({ message: "Please enter a valid email." }).trim(),
  phone: z.string().regex(phoneRegex, { message: "Please enter a valid phone number." }).trim(),
  contactMethod: z.enum(["call", "text", "email"]).default("email"),
  dayId: z.coerce.number().int().positive(),
  role: z.enum(["cooking", "cleaning", "packing"]),
  isGroup: z.coerce.boolean().default(false),
  groupName: z.string().optional(),
  headcount: z.coerce.number().int().min(1).default(1),
  notes: z.string().optional(),
});

export type VolunteerSignupFormState =
  | { errors?: Record<string, string[]>; message?: string; success?: boolean; selectedDate?: string }
  | undefined;

export interface AnimalInput {
  slug: string;
  name: string;
  species: string;
  breed?: string | null;
  age_text?: string | null;
  sex?: string | null;
  tagline?: string | null;
  bio: string;
  story?: string | null;
  needs_json?: string | null;
  goal_cents?: number;
  gb_campaign_code?: string | null;
  gb_campaign_url?: string | null;
  status?: AnimalStatus;
  is_published?: boolean;
  is_adoptable?: boolean;
  owner_consent_at?: string | null;
  owner_consent_note?: string | null;
  sort_order?: number;
}
