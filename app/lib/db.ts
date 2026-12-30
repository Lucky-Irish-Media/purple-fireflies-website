import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import type {
  Participant,
  ParticipantChangeLog,
  MealSignup,
  DriverVolunteer,
  DeliveryAssignment,
  MealSignupWithParticipant,
  DriverVolunteerWithParticipant,
  MealSignupWithAssignment,
  DeliverySignupOverview,
  WaitlistEntry,
  WaitlistEntryWithParticipant,
  Event,
  NewsArticle,
  Newsletter,
  NewsletterSubscriber,
  NewsletterSubscriberStatus,
  NewsletterStatus,
  VolunteerDashboard,
  VolunteerSignupWithDeliveries,
  LegalObserverSignup,
  LegalObserverRequest,
  LoRequestStatus,
  Animal,
  AnimalWithPhotos,
  AnimalPhoto,
  AnimalExpense,
  AnimalSponsorship,
  AnimalSponsorshipWithAnimal,
  AnimalInput,
  PetApplication,
  PetApplicationStatus,
  SponsorshipStatus,
  DonationRequest,
  DonationSignup,
  DonationSignupWithParticipant,
  VolunteerDay,
  VolunteerSignup,
  VolunteerSignupWithParticipant,
  VolunteerSignupWithDay,
  VolunteerInterest,
  VolunteerInterestStatus,
  MealKind,
  FrozenServiceWeek,
  FrozenServiceWeekWithCount,
  PartnerLocation,
  PartnerDropoff,
  PartnerDropoffWithDetails,
  FrozenMealRequest,
  FrozenMealRequestWithDetails,
  FrozenMealRequestStatus,
  BlackoutDeliveryDate,
  ChristmasDinnerRsvp,
  ChristmasDinnerDonation,
} from "@/app/lib/definitions";
import {
  getDeliveryDay,
  getMealsCapForDate,
  formatFrozenWeekLabel,
  type DeliveryDay,
  type DriverDeliverySlot,
  type FrozenDeliveryWindow,
} from "@/app/lib/delivery-day";
import { ALWAYS_AVAILABLE_DRIVERS, getAlwaysAvailableDriverByEmail, type AlwaysAvailableDriverOption } from "@/app/lib/always-available-drivers";

async function getDB(): Promise<D1Database> {
  const { env } = await getCloudflareContext({ async: true });
  return env.purple_fireflies_db;
}

const MEAL_SIGNUP_SELECT = `ms.id, ms.participant_id, ms.regular_quantity, ms.vegan_quantity, ms.delivery_day, ms.delivery_date, ms.comments, ms.bag_number, ms.status, ms.meal_kind, ms.delivery_window, ms.created_at`;
const DRIVER_SELECT = `dv.id, dv.participant_id, dv.on_signal, dv.regions, dv.delivery_day, dv.delivery_date, dv.delivery_slot, dv.created_at`;
const PARTICIPANT_SELECT = `p.name as participant_name, p.email as participant_email, p.phone as participant_phone, p.address1 as participant_address1, p.address2 as participant_address2, p.city as participant_city, p.state as participant_state, p.zip_code as participant_zip_code, p.contact_method as participant_contact_method, p.internal_notes as participant_internal_notes`;
const DRIVER_PARTICIPANT_SELECT = `p.name as participant_name, p.email as participant_email, p.phone as participant_phone, p.bag_number as participant_bag_number, p.driver_liability as participant_driver_liability, p.driver_status as participant_driver_status, (SELECT ws.signed_at FROM waiver_signatures ws WHERE ws.participant_id = p.id ORDER BY ws.signed_at DESC LIMIT 1) as waiver_signed_at, p.address1 as participant_address1, p.address2 as participant_address2, p.city as participant_city, p.state as participant_state, p.zip_code as participant_zip_code, p.contact_method as participant_contact_method, p.internal_notes as participant_internal_notes, p.created_at as participant_created_at, p.updated_at as participant_updated_at`;
const WAITLIST_SELECT = `wl.id, wl.participant_id, wl.delivery_date, wl.regular_quantity, wl.vegan_quantity, wl.comments, wl.status, wl.created_at`;

export async function getParticipantByEmail(email: string): Promise<Participant | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM participants WHERE LOWER(email) = LOWER(?)")
    .bind(email)
    .first<Participant>();
  return result || null;
}

export async function getParticipantById(id: number): Promise<Participant | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM participants WHERE id = ?")
    .bind(id)
    .first<Participant>();
  return result || null;
}

export async function createParticipant(data: {
  name: string;
  email: string;
  phone: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zipCode: string;
  contactMethod: "call" | "text" | "email";
  internalNotes?: string;
}): Promise<Participant> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO participants (name, email, phone, address1, address2, city, state, zip_code, contact_method, internal_notes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       RETURNING *`
    )
    .bind(data.name, data.email, data.phone, data.address1, data.address2 || null, data.city, data.state, data.zipCode, data.contactMethod, data.internalNotes || null)
    .first<Participant>();
  if (!result) {
    throw new Error("Failed to create participant");
  }
  return result;
}

export async function updateParticipant(id: number, data: {
  name: string;
  email: string;
  phone: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zipCode: string;
  contactMethod: "call" | "text" | "email";
  internalNotes?: string;
}, audit?: { actor?: string | null; source?: string | null }): Promise<Participant> {
  const db = await getDB();
  const old = await getParticipantById(id);
  const sets: string[] = [
    "name = ?",
    "email = ?",
    "phone = ?",
    "address1 = ?",
    "address2 = ?",
    "city = ?",
    "state = ?",
    "zip_code = ?",
    "contact_method = ?",
  ];
  const values: unknown[] = [
    data.name,
    data.email,
    data.phone,
    data.address1,
    data.address2 || null,
    data.city,
    data.state,
    data.zipCode,
    data.contactMethod,
  ];
  if (data.internalNotes !== undefined) {
    sets.push("internal_notes = ?");
    values.push(data.internalNotes || null);
  }
  values.push(id);
  const result = await db
    .prepare(
      `UPDATE participants
       SET ${sets.join(", ")}, updated_at = datetime('now')
       WHERE id = ?
       RETURNING *`
    )
    .bind(...(values as never[]))
    .first<Participant>();
  if (!result) {
    throw new Error("Failed to update participant");
  }

  if (old && audit) {
    const actor = audit.actor || null;
    const source = audit.source || null;
    const comparisons: { field: string; oldVal: string | null; newVal: string | null }[] = [
      { field: "name", oldVal: old.name, newVal: data.name },
      { field: "email", oldVal: old.email, newVal: data.email },
      { field: "phone", oldVal: old.phone, newVal: data.phone },
      { field: "address1", oldVal: old.address1, newVal: data.address1 },
      { field: "address2", oldVal: old.address2, newVal: data.address2 || null },
      { field: "city", oldVal: old.city, newVal: data.city },
      { field: "state", oldVal: old.state, newVal: data.state },
      { field: "zip_code", oldVal: old.zip_code, newVal: data.zipCode },
      { field: "contact_method", oldVal: old.contact_method, newVal: data.contactMethod },
    ];
    if (data.internalNotes !== undefined) {
      comparisons.push({ field: "internal_notes", oldVal: old.internal_notes, newVal: data.internalNotes || null });
    }
    for (const c of comparisons) {
      if (c.oldVal !== c.newVal) {
        await db
          .prepare(
            `INSERT INTO participant_change_log (participant_id, actor, source, field_name, old_value, new_value)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .bind(id, actor, source, c.field, c.oldVal, c.newVal)
          .run();
      }
    }
  }

  return result;
}

export async function getParticipantChangeLogs(options?: {
  participantId?: number;
  limit?: number;
}): Promise<ParticipantChangeLog[]> {
  const db = await getDB();
  const conditions: string[] = [];
  const params: any[] = [];
  if (options?.participantId) {
    conditions.push("pcl.participant_id = ?");
    params.push(options.participantId);
  }
  // Only participants who have at least one meal signup (meal delivery requestors)
  conditions.push("EXISTS (SELECT 1 FROM meal_signups ms WHERE ms.participant_id = pcl.participant_id)");
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const limit = options?.limit ?? 500;
  const result = await db
    .prepare(
      `SELECT pcl.id, pcl.participant_id, pcl.changed_at, pcl.actor, pcl.source, pcl.field_name, pcl.old_value, pcl.new_value,
              p.name as participant_name, p.email as participant_email
       FROM participant_change_log pcl
       JOIN participants p ON pcl.participant_id = p.id
       ${whereClause}
       ORDER BY pcl.changed_at DESC, pcl.id DESC
       LIMIT ?`
    )
    .bind(...params, limit)
    .all<ParticipantChangeLog>();
  return result.results || [];
}

export async function updateDriverBag(participantId: number, bagNumber: string | null): Promise<void> {
  const db = await getDB();
  await db
    .prepare("UPDATE participants SET bag_number = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(bagNumber, participantId)
    .run();
}

export async function updateDriverParticipantStatus(
  participantId: number,
  data: { driver_liability?: number; driver_status?: "active" | "inactive" },
): Promise<void> {
  const db = await getDB();
  const sets: string[] = [];
  const values: unknown[] = [];
  if (data.driver_liability !== undefined) {
    sets.push("driver_liability = ?");
    values.push(data.driver_liability);
  }
  if (data.driver_status !== undefined) {
    sets.push("driver_status = ?");
    values.push(data.driver_status);
  }
  if (sets.length === 0) return;
  values.push(participantId);
  await db
    .prepare(`UPDATE participants SET ${sets.join(", ")}, updated_at = datetime('now') WHERE id = ?`)
    .bind(...values as never[])
    .run();
}

export async function createMealSignup(data: {
  participantId: number;
  regularQuantity: number;
  veganQuantity: number;
  deliveryDate: string;
  comments?: string;
  bagNumber?: string;
  mealKind?: MealKind;
  deliveryWindow?: FrozenDeliveryWindow | null;
}): Promise<MealSignup> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO meal_signups (participant_id, regular_quantity, vegan_quantity, delivery_day, delivery_date, comments, bag_number, meal_kind, delivery_window)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(data.participantId, data.regularQuantity, data.veganQuantity, getDeliveryDay(data.deliveryDate), data.deliveryDate, data.comments || null, data.bagNumber || null, data.mealKind || "hot", data.deliveryWindow ?? null)
    .first<MealSignup>();
  if (!result) {
    throw new Error("Failed to create meal signup");
  }
  return result;
}

export async function getMealSignups(): Promise<MealSignupWithParticipant[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${MEAL_SIGNUP_SELECT}, ${PARTICIPANT_SELECT}
       FROM meal_signups ms
       JOIN participants p ON ms.participant_id = p.id
       WHERE ms.delivery_date >= date('now', '-90 days')
       ORDER BY ms.created_at DESC
       LIMIT 500`
    )
    .all<MealSignupWithParticipant>();
  return result.results || [];
}

export async function getMealSignupsByEmail(email: string): Promise<MealSignupWithParticipant[]> {
  const db = await getDB();
  const today = new Date().toISOString().split("T")[0];
  const result = await db
    .prepare(
      `SELECT ${MEAL_SIGNUP_SELECT}, ${PARTICIPANT_SELECT}
       FROM meal_signups ms
       JOIN participants p ON ms.participant_id = p.id
       WHERE LOWER(p.email) = LOWER(?) AND ms.delivery_date >= ?
       ORDER BY ms.delivery_date ASC`
    )
    .bind(email.toLowerCase(), today)
    .all<MealSignupWithParticipant>();
  return result.results || [];
}

export async function getDriverVolunteersByEmail(email: string): Promise<DriverVolunteerWithParticipant[]> {
  const db = await getDB();
  const today = new Date().toISOString().split("T")[0];
  const result = await db
    .prepare(
      `SELECT ${DRIVER_SELECT}, ${DRIVER_PARTICIPANT_SELECT}
       FROM driver_volunteers dv
       JOIN participants p ON dv.participant_id = p.id
       WHERE LOWER(p.email) = LOWER(?) AND dv.delivery_date >= ?
       ORDER BY dv.delivery_date ASC`
    )
    .bind(email.toLowerCase(), today)
    .all<DriverVolunteerWithParticipant>();
  return result.results || [];
}

export async function updateMealSignup(id: number, data: {
  participantId: number;
  regularQuantity: number;
  veganQuantity: number;
  deliveryDate: string;
  comments?: string;
  bagNumber?: string;
}): Promise<MealSignup> {
  const db = await getDB();
  const result = await db
    .prepare(
      `UPDATE meal_signups
       SET participant_id = ?, regular_quantity = ?, vegan_quantity = ?, delivery_day = ?, delivery_date = ?, comments = ?, bag_number = ?
       WHERE id = ?
       RETURNING *`
    )
    .bind(data.participantId, data.regularQuantity, data.veganQuantity, getDeliveryDay(data.deliveryDate), data.deliveryDate, data.comments || null, data.bagNumber || null, id)
    .first<MealSignup>();
  if (!result) {
    throw new Error("Failed to update meal signup");
  }
  return result;
}

export async function createDriverVolunteer(data: {
  participantId: number;
  onSignal: "yes" | "no" | "willing";
  regions: string;
  deliveryDate: string;
  deliverySlot?: DriverDeliverySlot;
}): Promise<DriverVolunteer> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO driver_volunteers (participant_id, on_signal, regions, delivery_day, delivery_date, delivery_slot)
       VALUES (?, ?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(data.participantId, data.onSignal, data.regions, getDeliveryDay(data.deliveryDate), data.deliveryDate, data.deliverySlot || "any")
    .first<DriverVolunteer>();
  if (!result) {
    throw new Error("Failed to create driver volunteer");
  }
  return result;
}

export async function updateDriverVolunteer(id: number, data: {
  participantId: number;
  onSignal: "yes" | "no" | "willing";
  regions: string;
  deliveryDate: string;
  deliverySlot?: DriverDeliverySlot;
}): Promise<DriverVolunteer> {
  const db = await getDB();
  const result = await db
    .prepare(
      `UPDATE driver_volunteers
       SET participant_id = ?, on_signal = ?, regions = ?, delivery_day = ?, delivery_date = ?, delivery_slot = ?
       WHERE id = ?
       RETURNING *`
    )
    .bind(data.participantId, data.onSignal, data.regions, getDeliveryDay(data.deliveryDate), data.deliveryDate, data.deliverySlot || "any", id)
    .first<DriverVolunteer>();
  if (!result) {
    throw new Error("Failed to update driver volunteer");
  }
  return result;
}

export async function getMealSignupCountsByDate(): Promise<Record<string, number>> {
  const db = await getDB();
  const today = new Date().toISOString().split("T")[0];
  const result = await db
    .prepare("SELECT delivery_date, SUM(regular_quantity + vegan_quantity) as count FROM meal_signups WHERE delivery_date >= ? AND status = 'active' GROUP BY delivery_date")
    .bind(today)
    .all<{ delivery_date: string; count: number }>();
  const counts: Record<string, number> = {};
  for (const row of result.results || []) {
    counts[row.delivery_date] = row.count;
  }
  return counts;
}

export async function getDriverVolunteers(): Promise<DriverVolunteerWithParticipant[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${DRIVER_SELECT}, ${DRIVER_PARTICIPANT_SELECT}
       FROM driver_volunteers dv
       JOIN participants p ON dv.participant_id = p.id
       WHERE dv.delivery_date >= date('now', '-90 days')
       ORDER BY dv.created_at DESC
       LIMIT 500`
    )
    .all<DriverVolunteerWithParticipant>();
  return result.results || [];
}

export async function getAlwaysAvailableDriverOptions(): Promise<AlwaysAvailableDriverOption[]> {
  const db = await getDB();
  const options: AlwaysAvailableDriverOption[] = [];
  for (const config of ALWAYS_AVAILABLE_DRIVERS) {
    const participant = await db
      .prepare("SELECT name, phone FROM participants WHERE LOWER(email) = LOWER(?)")
      .bind(config.email)
      .first<{ name: string; phone: string }>();
    options.push({
      email: config.email,
      name: participant?.name?.trim() || config.name,
      phone: participant?.phone || "",
    });
  }
  return options;
}

export async function ensureAlwaysAvailableDriverVolunteer(
  email: string,
  deliveryDate: string
): Promise<{ id: number; participant_id: number; name: string; email: string; phone: string }> {
  const config = getAlwaysAvailableDriverByEmail(email);
  if (!config) throw new Error("Not an always-available driver");

  const db = await getDB();
  let participant = await db
    .prepare("SELECT id, name, email, phone FROM participants WHERE LOWER(email) = LOWER(?)")
    .bind(config.email)
    .first<{ id: number; name: string; email: string; phone: string }>();

  if (!participant) {
    await db
      .prepare(
        `INSERT INTO participants (name, email, phone, address1, city, state, zip_code, contact_method, updated_at)
         VALUES (?, ?, '', '', '', 'OH', '', 'call', datetime('now'))
         ON CONFLICT(email) DO NOTHING`
      )
      .bind(config.name, config.email)
      .run();
    participant = await db
      .prepare("SELECT id, name, email, phone FROM participants WHERE LOWER(email) = LOWER(?)")
      .bind(config.email)
      .first<{ id: number; name: string; email: string; phone: string }>();
  }
  if (!participant) throw new Error("Failed to ensure always-available driver participant");

  let volunteer = await db
    .prepare(
      `SELECT id FROM driver_volunteers
       WHERE participant_id = ? AND delivery_date = ?
       ORDER BY id ASC LIMIT 1`
    )
    .bind(participant.id, deliveryDate)
    .first<{ id: number }>();

  if (!volunteer) {
    volunteer = await db
      .prepare(
        `INSERT INTO driver_volunteers (participant_id, on_signal, regions, delivery_day, delivery_date, delivery_slot)
         VALUES (?, 'yes', ?, ?, ?, 'any')
         RETURNING id`
      )
      .bind(
        participant.id,
        "North, South, East, West, The Plains, Chauncey, Glouster/Jacksonville/Trimble",
        getDeliveryDay(deliveryDate),
        deliveryDate
      )
      .first<{ id: number }>();
  }
  if (!volunteer) throw new Error("Failed to ensure always-available driver row");

  return {
    id: volunteer.id,
    participant_id: participant.id,
    name: participant.name?.trim() || config.name,
    email: participant.email,
    phone: participant.phone || "",
  };
}

export async function getDriverVolunteersByEmailOrPhone(email: string, phone: string): Promise<DriverVolunteerWithParticipant[]> {
  const db = await getDB();
  const today = new Date().toISOString().split("T")[0];
  const result = await db
    .prepare(
      `SELECT ${DRIVER_SELECT}, ${DRIVER_PARTICIPANT_SELECT}
       FROM driver_volunteers dv
       JOIN participants p ON dv.participant_id = p.id
       WHERE (LOWER(p.email) = LOWER(?) OR p.phone = ?) AND dv.delivery_date >= ?
       ORDER BY dv.delivery_date ASC`
    )
    .bind(email.toLowerCase(), phone, today)
    .all<DriverVolunteerWithParticipant>();
  return result.results || [];
}

export type UserRole = "admin" | "member" | "volunteer" | "meal_coordinator" | "content_editor" | "reports_viewer" | "pet_coordinator" | "winter_meals_coordinator";
export type UserStatus = "active" | "pending";

export interface DriverAssignment {
  meal_signup_id: number;
  delivery_date: string;
  delivery_day: string;
  recipient_name: string;
  recipient_phone: string;
  recipient_address: string;
  comments: string | null;
}

export async function getAssignmentsForDriver(volunteerId: number): Promise<DriverAssignment[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ms.id as meal_signup_id, ms.delivery_date, ms.delivery_day,
              p.name as recipient_name, p.phone as recipient_phone,
              p.address1, p.address2, p.city, p.state, p.zip_code,
              ms.comments
       FROM delivery_assignments da
       JOIN meal_signups ms ON da.meal_signup_id = ms.id
       JOIN participants p ON ms.participant_id = p.id
       WHERE da.driver_volunteer_id = ?
       ORDER BY ms.delivery_date ASC`
    )
    .bind(volunteerId)
    .all<DriverAssignment & { address1: string; address2: string | null; city: string; state: string; zip_code: string }>();
  return (result.results || []).map((row) => ({
    meal_signup_id: row.meal_signup_id,
    delivery_date: row.delivery_date,
    delivery_day: row.delivery_day,
    recipient_name: row.recipient_name,
    recipient_phone: row.recipient_phone,
    recipient_address: `${row.address1}${row.address2 ? `, ${row.address2}` : ""}, ${row.city}, ${row.state} ${row.zip_code}`,
    comments: row.comments,
  }));
}

export async function getVolunteerDashboard(email: string): Promise<VolunteerDashboard> {
  const db = await getDB();
  const today = new Date().toISOString().split("T")[0];
  const result = await db
    .prepare(
      `SELECT ${DRIVER_SELECT}, ${DRIVER_PARTICIPANT_SELECT}
       FROM driver_volunteers dv
       JOIN participants p ON dv.participant_id = p.id
       WHERE LOWER(p.email) = LOWER(?) AND dv.delivery_date >= ?
       ORDER BY dv.delivery_date ASC`
    )
    .bind(email.toLowerCase(), today)
    .all<DriverVolunteerWithParticipant>();

  const signups = result.results || [];
  const withDeliveries: VolunteerSignupWithDeliveries[] = [];
  for (const signup of signups) {
    withDeliveries.push({
      ...signup,
      deliveries: await getAssignmentsForDriver(signup.id),
    });
  }
  return { signups: withDeliveries };
}

export interface User {
  id: number;
  email: string;
  name: string;
  password_hash?: string;
  role: UserRole;
  status: UserStatus;
  created_at: string;
}

export async function getUsers(): Promise<User[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT id, email, name, role, status, created_at
       FROM users
       ORDER BY created_at DESC`
    )
    .all<User>();
  return result.results || [];
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const db = await getDB();
  const user = await db
    .prepare("SELECT id, email, name, role, status, created_at, password_hash FROM users WHERE LOWER(email) = LOWER(?)")
    .bind(email)
    .first<User>();
  return user || null;
}

export async function getUserById(id: number): Promise<User | null> {
  const db = await getDB();
  const user = await db
    .prepare("SELECT id, email, name, role, status, created_at, password_hash FROM users WHERE id = ?")
    .bind(id)
    .first<User>();
  return user || null;
}

export async function createUser(data: {
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  status?: UserStatus;
}): Promise<User> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO users (email, name, password_hash, role, status)
       VALUES (?, ?, ?, ?, ?)
       RETURNING id, email, name, role, status, created_at`
    )
    .bind(data.email.toLowerCase(), data.name, data.passwordHash, data.role, data.status || "active")
    .first<User>();
  if (!result) {
    throw new Error("Failed to create user");
  }
  return result;
}

export async function updateUserRecord(id: number, data: {
  name: string;
  email: string;
  role: UserRole;
}): Promise<User> {
  const db = await getDB();
  const result = await db
    .prepare(
      `UPDATE users SET name = ?, email = ?, role = ? WHERE id = ?
       RETURNING id, email, name, role, status, created_at`
    )
    .bind(data.name, data.email.toLowerCase(), data.role, id)
    .first<User>();
  if (!result) {
    throw new Error("Failed to update user");
  }
  return result;
}

export async function updateUserStatus(id: number, status: UserStatus): Promise<void> {
  const db = await getDB();
  await db
    .prepare("UPDATE users SET status = ? WHERE id = ?")
    .bind(status, id)
    .run();
}

export async function updateUserEmail(id: number, email: string): Promise<void> {
  const db = await getDB();
  await db
    .prepare("UPDATE users SET email = LOWER(?) WHERE id = ?")
    .bind(email, id)
    .run();
}

export async function updateVolunteerSignupContact(participantId: number, onSignal: "yes" | "no" | "willing", regions: string): Promise<void> {
  const db = await getDB();
  const today = new Date().toISOString().split("T")[0];
  await db
    .prepare(
      `UPDATE driver_volunteers
       SET on_signal = ?, regions = ?
       WHERE participant_id = ? AND delivery_date >= ?`
    )
    .bind(onSignal, regions, participantId, today)
    .run();
}

export async function deleteDriverVolunteer(id: number): Promise<void> {
  const db = await getDB();
  await db
    .prepare("DELETE FROM delivery_assignments WHERE driver_volunteer_id = ?")
    .bind(id)
    .run();
  await db
    .prepare("DELETE FROM driver_volunteers WHERE id = ?")
    .bind(id)
    .run();
}

export async function deleteUserRecord(id: number): Promise<void> {
  const db = await getDB();
  await db
    .prepare("DELETE FROM users WHERE id = ?")
    .bind(id)
    .run();
}

export async function updateUserPassword(id: number, passwordHash: string): Promise<void> {
  const db = await getDB();
  await db
    .prepare("UPDATE users SET password_hash = ? WHERE id = ?")
    .bind(passwordHash, id)
    .run();
}

export async function getMealSignupsWithAssignments(options?: {
  fromDate?: string;
  toDate?: string;
}): Promise<MealSignupWithAssignment[]> {
  const db = await getDB();
  const conditions: string[] = [];
  const params: any[] = [];
  if (options?.fromDate) {
    conditions.push("ms.delivery_date >= ?");
    params.push(options.fromDate);
  } else {
    conditions.push("ms.delivery_date >= date('now', '-90 days')");
  }
  if (options?.toDate) {
    conditions.push("ms.delivery_date <= ?");
    params.push(options.toDate);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const result = await db
    .prepare(
      `SELECT ${MEAL_SIGNUP_SELECT}, ${PARTICIPANT_SELECT},
               da.id as assignment_id, da.driver_volunteer_id as driver_id,
               dp.name as driver_name, dp.phone as driver_phone, dp.email as driver_email
       FROM meal_signups ms
       JOIN participants p ON ms.participant_id = p.id
       LEFT JOIN delivery_assignments da ON ms.id = da.meal_signup_id
       LEFT JOIN driver_volunteers dv ON da.driver_volunteer_id = dv.id
       LEFT JOIN participants dp ON dv.participant_id = dp.id
       ${whereClause}
       ORDER BY ms.delivery_date ASC, ms.created_at DESC
       LIMIT 500`
    )
    .bind(...params)
    .all<MealSignupWithAssignment>();
  return result.results || [];
}

export async function createAssignment(
  mealSignupId: number,
  driverVolunteerId: number
): Promise<DeliveryAssignment> {
  const db = await getDB();
  const existing = await db
    .prepare("SELECT id FROM delivery_assignments WHERE meal_signup_id = ?")
    .bind(mealSignupId)
    .first<{ id: number }>();

  if (existing) {
    const result = await db
      .prepare("UPDATE delivery_assignments SET driver_volunteer_id = ? WHERE meal_signup_id = ? RETURNING *")
      .bind(driverVolunteerId, mealSignupId)
      .first<DeliveryAssignment>();
    if (!result) throw new Error("Failed to update assignment");
    return result;
  }

  const result = await db
    .prepare("INSERT INTO delivery_assignments (meal_signup_id, driver_volunteer_id) VALUES (?, ?) RETURNING *")
    .bind(mealSignupId, driverVolunteerId)
    .first<DeliveryAssignment>();
  if (!result) throw new Error("Failed to create assignment");
  return result;
}

export async function updateAssignmentDetails(
  mealSignupId: number,
  data: { notes?: string | null; bag_number?: string | null }
): Promise<void> {
  const db = await getDB();
  const existing = await db
    .prepare("SELECT id FROM delivery_assignments WHERE meal_signup_id = ?")
    .bind(mealSignupId)
    .first<{ id: number }>();

  if (!existing) return;

  const sets: string[] = [];
  const values: any[] = [];
  if (data.notes !== undefined) {
    sets.push("notes = ?");
    values.push(data.notes);
  }
  if (data.bag_number !== undefined) {
    sets.push("bag_number = ?");
    values.push(data.bag_number);
  }
  if (sets.length === 0) return;

  values.push(mealSignupId);
  await db
    .prepare(`UPDATE delivery_assignments SET ${sets.join(", ")} WHERE meal_signup_id = ?`)
    .bind(...values)
    .run();
}

export async function deleteAssignmentByMealSignupId(mealSignupId: number): Promise<void> {
  const db = await getDB();
  await db
    .prepare("DELETE FROM delivery_assignments WHERE meal_signup_id = ?")
    .bind(mealSignupId)
    .run();
}

export interface DateDelivery {
  meal_name: string;
  meal_phone: string;
  address: string;
  comments: string | null;
  internal_notes: string | null;
  regular_quantity: number;
  vegan_quantity: number;
}

export interface DateDriver {
  driver_id: number;
  driver_name: string;
  driver_email: string;
  driver_phone: string;
  delivery_day: DeliveryDay;
  delivery_date: string;
  deliveries: DateDelivery[];
}

const ALLOWED_UPDATE_FIELDS = ["bag_number", "status"] as const;

export async function updateMealSignupField(id: number, field: string, value: string | null): Promise<void> {
  const db = await getDB();
  if (!ALLOWED_UPDATE_FIELDS.includes(field as any)) {
    throw new Error(`Invalid field: ${field}`);
  }
  await db
    .prepare(`UPDATE meal_signups SET ${field} = ? WHERE id = ?`)
    .bind(value, id)
    .run();
}

export async function deleteMealSignup(id: number): Promise<void> {
  const db = await getDB();
  // Deleting a signup linked to a frozen request cancels that request and
  // clears the link. The migration also installs a trigger for direct SQL
  // deletions; doing it here keeps the cascade explicit in the db layer.
  await db
    .prepare("UPDATE frozen_meal_requests SET status = 'cancelled', meal_signup_id = NULL WHERE meal_signup_id = ?")
    .bind(id)
    .run();
  await db
    .prepare("DELETE FROM delivery_assignments WHERE meal_signup_id = ?")
    .bind(id)
    .run();
  await db
    .prepare("DELETE FROM meal_signups WHERE id = ?")
    .bind(id)
    .run();
}

export async function getMealSignupsByParticipantAndDate(
  participantId: number,
  deliveryDate: string
): Promise<MealSignup[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${MEAL_SIGNUP_SELECT}
       FROM meal_signups ms
       WHERE ms.participant_id = ? AND ms.delivery_date = ?`
    )
    .bind(participantId, deliveryDate)
    .all<MealSignup>();
  return result.results || [];
}

export async function getMealSignupById(id: number): Promise<MealSignupWithParticipant | null> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${MEAL_SIGNUP_SELECT}, ${PARTICIPANT_SELECT}
       FROM meal_signups ms
       JOIN participants p ON ms.participant_id = p.id
       WHERE ms.id = ?`
    )
    .bind(id)
    .first<MealSignupWithParticipant>();
  return result || null;
}

export async function getDriverById(id: number): Promise<DriverVolunteerWithParticipant | null> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${DRIVER_SELECT}, ${DRIVER_PARTICIPANT_SELECT}
       FROM driver_volunteers dv
       JOIN participants p ON dv.participant_id = p.id
       WHERE dv.id = ?`
    )
    .bind(id)
    .first<DriverVolunteerWithParticipant>();
  return result || null;
}

export async function getDriverVolunteersByParticipantAndDate(
  participantId: number,
  deliveryDate: string
): Promise<DriverVolunteer[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${DRIVER_SELECT}
       FROM driver_volunteers dv
       WHERE dv.participant_id = ? AND dv.delivery_date = ?`
    )
    .bind(participantId, deliveryDate)
    .all<DriverVolunteer>();
  return result.results || [];
}

export async function getDeliveryDates(): Promise<string[]> {
  const db = await getDB();
  const today = new Date().toISOString().split("T")[0];

  const result = await db
    .prepare(
      `SELECT DISTINCT ms.delivery_date
       FROM delivery_assignments da
       JOIN meal_signups ms ON da.meal_signup_id = ms.id
       WHERE ms.delivery_date >= ?
       ORDER BY ms.delivery_date`
    )
    .bind(today)
    .all<{ delivery_date: string }>();

  return result.results.map((r) => r.delivery_date);
}

export async function getAssignmentsForDate(dateStr: string): Promise<DateDriver[]> {
  const db = await getDB();

  const result = await db
    .prepare(
      `SELECT dv.id as driver_id, dp.name as driver_name, dp.email as driver_email, dp.phone as driver_phone,
               ms.id as meal_id, mp.name as meal_name, mp.phone as meal_phone,
               mp.address1, mp.address2, mp.city, mp.state, mp.zip_code,
               ms.comments, mp.internal_notes, ms.regular_quantity, ms.vegan_quantity, ms.delivery_day, ms.delivery_date
       FROM delivery_assignments da
       JOIN driver_volunteers dv ON da.driver_volunteer_id = dv.id
       JOIN participants dp ON dv.participant_id = dp.id
       JOIN meal_signups ms ON da.meal_signup_id = ms.id
       JOIN participants mp ON ms.participant_id = mp.id
       WHERE ms.delivery_date = ?
       ORDER BY dv.id, mp.name`
    )
    .bind(dateStr)
    .all<{
      driver_id: number;
      driver_name: string;
      driver_email: string;
      driver_phone: string;
      meal_id: number;
      meal_name: string;
      meal_phone: string;
      address1: string;
      address2: string | null;
      city: string;
      state: string;
      zip_code: string;
      comments: string | null;
      internal_notes: string | null;
      regular_quantity: number;
      vegan_quantity: number;
      delivery_day: DeliveryDay;
      delivery_date: string;
    }>();

  if (!result.results || result.results.length === 0) {
    return [];
  }

  const driverMap = new Map<number, DateDriver>();
  for (const row of result.results) {
    if (!driverMap.has(row.driver_id)) {
      driverMap.set(row.driver_id, {
        driver_id: row.driver_id,
        driver_name: row.driver_name,
        driver_email: row.driver_email,
        driver_phone: row.driver_phone,
        delivery_day: row.delivery_day,
        delivery_date: row.delivery_date,
        deliveries: [],
      });
    }
    const address = `${row.address1}${row.address2 ? ", " + row.address2 : ""}, ${row.city}, ${row.state} ${row.zip_code}`;
    driverMap.get(row.driver_id)!.deliveries.push({
      meal_name: row.meal_name,
      meal_phone: row.meal_phone,
      address,
      comments: row.comments,
      internal_notes: row.internal_notes,
      regular_quantity: row.regular_quantity,
      vegan_quantity: row.vegan_quantity,
    });
  }

  return Array.from(driverMap.values());
}

export async function getDeliverySignups(): Promise<DeliverySignupOverview[]> {
  const db = await getDB();
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
  const cutoff = ninetyDaysAgo.toISOString().split("T")[0];

  const result = await db
    .prepare(
      `SELECT dv.id as driver_volunteer_id, dp.name as driver_name, dp.phone as driver_phone,
              dv.delivery_day, dv.delivery_date, dv.delivery_slot,
              ms.id as meal_signup_id, mp.name as recipient_name, mp.phone as recipient_phone,
              mp.address1, mp.address2, mp.city, mp.state, mp.zip_code,
              ms.regular_quantity, ms.vegan_quantity, ms.comments
       FROM driver_volunteers dv
       JOIN participants dp ON dv.participant_id = dp.id
       LEFT JOIN delivery_assignments da ON da.driver_volunteer_id = dv.id
       LEFT JOIN meal_signups ms ON da.meal_signup_id = ms.id
       LEFT JOIN participants mp ON ms.participant_id = mp.id
       WHERE dv.delivery_date >= ?
       ORDER BY dv.delivery_date DESC, dp.name, mp.name`
    )
    .bind(cutoff)
    .all<{
      driver_volunteer_id: number;
      driver_name: string;
      driver_phone: string;
      delivery_day: DeliveryDay;
      delivery_date: string;
      delivery_slot: DriverDeliverySlot;
      meal_signup_id: number | null;
      recipient_name: string | null;
      recipient_phone: string | null;
      address1: string | null;
      address2: string | null;
      city: string | null;
      state: string | null;
      zip_code: string | null;
      regular_quantity: number | null;
      vegan_quantity: number | null;
      comments: string | null;
    }>();

  if (!result.results || result.results.length === 0) {
    return [];
  }

  const signupMap = new Map<string, DeliverySignupOverview>();

  for (const row of result.results) {
    const key = `${row.driver_volunteer_id}-${row.delivery_date}`;
    if (!signupMap.has(key)) {
      signupMap.set(key, {
        driver_volunteer_id: row.driver_volunteer_id,
        driver_name: row.driver_name,
        driver_phone: row.driver_phone,
        delivery_day: row.delivery_day,
        delivery_date: row.delivery_date,
        delivery_slot: row.delivery_slot,
        assigned_count: 0,
        assigned_recipients: [],
      });
    }
    const overview = signupMap.get(key)!;
    if (row.meal_signup_id !== null && row.recipient_name !== null) {
      overview.assigned_count++;
      const address = `${row.address1 ?? ""}${row.address2 ? ", " + row.address2 : ""}, ${row.city ?? ""}, ${row.state ?? ""} ${row.zip_code ?? ""}`;
      overview.assigned_recipients.push({
        meal_signup_id: row.meal_signup_id,
        recipient_name: row.recipient_name,
        recipient_phone: row.recipient_phone ?? "",
        address,
        regular_quantity: row.regular_quantity ?? 0,
        vegan_quantity: row.vegan_quantity ?? 0,
        comments: row.comments,
      });
    }
  }

  return Array.from(signupMap.values());
}

export interface ReminderLog {
  id: number;
  delivery_date: string;
  sent_count: number;
  failed_count: number;
  created_at: string;
}

export async function logReminderSent(
  deliveryDate: string,
  sentCount: number,
  failedCount: number,
): Promise<void> {
  const db = await getDB();
  await db
    .prepare(
      `INSERT INTO reminder_logs (delivery_date, sent_count, failed_count) VALUES (?, ?, ?)`
    )
    .bind(deliveryDate, sentCount, failedCount)
    .run();
}

export async function getReminderLogs(): Promise<ReminderLog[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT id, delivery_date, sent_count, failed_count, created_at
       FROM reminder_logs
       ORDER BY created_at DESC
       LIMIT 20`
    )
    .all<ReminderLog>();
  return result.results;
}


export async function getMealSignupCountForDate(deliveryDate: string): Promise<number> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT COALESCE(SUM(regular_quantity + vegan_quantity), 0) as count FROM meal_signups WHERE delivery_date = ? AND status = 'active'")
    .bind(deliveryDate)
    .first<{ count: number }>();
  return result?.count ?? 0;
}

export async function getClosedDeliveryDates(): Promise<string[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT delivery_date FROM closed_delivery_dates WHERE delivery_date >= date('now')")
    .all<{ delivery_date: string }>();
  return (result.results || []).map((row) => row.delivery_date);
}

export async function isDeliveryDateClosed(deliveryDate: string): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT 1 FROM closed_delivery_dates WHERE delivery_date = ?")
    .bind(deliveryDate)
    .first();
  return !!result;
}

export async function closeDeliveryDate(deliveryDate: string): Promise<void> {
  const db = await getDB();
  await db
    .prepare("INSERT INTO closed_delivery_dates (delivery_date) VALUES (?) ON CONFLICT(delivery_date) DO NOTHING")
    .bind(deliveryDate)
    .run();
}

export async function reopenDeliveryDate(deliveryDate: string): Promise<void> {
  const db = await getDB();
  await db
    .prepare("DELETE FROM closed_delivery_dates WHERE delivery_date = ?")
    .bind(deliveryDate)
    .run();
}

// ---- Hot-meal blackout dates ----

export async function getBlackoutDeliveryDates(): Promise<BlackoutDeliveryDate[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT delivery_date, reason, created_at FROM blackout_delivery_dates ORDER BY delivery_date ASC")
    .all<BlackoutDeliveryDate>();
  return result.results || [];
}

export async function getBlackoutDates(): Promise<string[]> {
  const rows = await getBlackoutDeliveryDates();
  return rows.map((row) => row.delivery_date);
}

export async function isDeliveryDateBlackedOut(deliveryDate: string): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT 1 FROM blackout_delivery_dates WHERE delivery_date = ?")
    .bind(deliveryDate)
    .first();
  return !!result;
}

export async function addBlackoutDate(deliveryDate: string, reason?: string): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare("INSERT INTO blackout_delivery_dates (delivery_date, reason) VALUES (?, ?) ON CONFLICT(delivery_date) DO NOTHING")
    .bind(deliveryDate, reason?.trim() || null)
    .run();
  return (result.meta?.changes ?? 0) > 0;
}

export async function removeBlackoutDate(deliveryDate: string): Promise<void> {
  const db = await getDB();
  await db
    .prepare("DELETE FROM blackout_delivery_dates WHERE delivery_date = ?")
    .bind(deliveryDate)
    .run();
}

// ---- Frozen meal service weeks ----

const FROZEN_WEEK_SELECT = `fw.id, fw.label, fw.week_start, fw.capacity, fw.is_open, fw.created_at, fw.updated_at,
  COALESCE((
    SELECT SUM(fr.plate_quantity)
    FROM frozen_meal_requests fr
    WHERE fr.week_id = fw.id AND fr.status != 'cancelled'
  ), 0) + COALESCE((
    SELECT SUM(pd.plate_quantity)
    FROM partner_dropoffs pd
    WHERE pd.frozen_week_id = fw.id
  ), 0) AS plates_requested,
  COALESCE((
    SELECT SUM(pd.plate_quantity)
    FROM partner_dropoffs pd
    WHERE pd.frozen_week_id = fw.id
  ), 0) AS partner_plates`;

function withFrozenWeekLabel<T extends { week_start: string }>(row: T): T {
  return { ...row, label: formatFrozenWeekLabel(row.week_start) };
}

export async function getFrozenServiceWeeks(): Promise<FrozenServiceWeekWithCount[]> {
  const db = await getDB();
  const result = await db
    .prepare(`SELECT ${FROZEN_WEEK_SELECT} FROM frozen_service_weeks fw ORDER BY fw.week_start ASC, fw.id ASC`)
    .all<FrozenServiceWeekWithCount>();
  return (result.results || []).map((row) => withFrozenWeekLabel(row));
}

export async function getOpenFrozenServiceWeeks(): Promise<FrozenServiceWeekWithCount[]> {
  const db = await getDB();
  const result = await db
    .prepare(`SELECT ${FROZEN_WEEK_SELECT} FROM frozen_service_weeks fw WHERE fw.is_open = 1 ORDER BY fw.week_start ASC, fw.id ASC`)
    .all<FrozenServiceWeekWithCount>();
  return (result.results || []).map((row) => withFrozenWeekLabel(row));
}

export async function getFrozenServiceWeekById(id: number): Promise<FrozenServiceWeekWithCount | null> {
  const db = await getDB();
  const result = await db
    .prepare(`SELECT ${FROZEN_WEEK_SELECT} FROM frozen_service_weeks fw WHERE fw.id = ?`)
    .bind(id)
    .first<FrozenServiceWeekWithCount>();
  return result ? withFrozenWeekLabel(result) : null;
}

export async function createFrozenServiceWeek(data: {
  weekStart: string;
  capacity?: number;
  isOpen?: boolean;
}): Promise<FrozenServiceWeek> {
  const db = await getDB();
  const label = formatFrozenWeekLabel(data.weekStart);
  const result = await db
    .prepare(
      `INSERT INTO frozen_service_weeks (label, week_start, capacity, is_open, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       RETURNING *`
    )
    .bind(label, data.weekStart, data.capacity ?? 100, data.isOpen === false ? 0 : 1)
    .first<FrozenServiceWeek>();
  if (!result) throw new Error("Failed to create frozen service week");
  return { ...result, label };
}

export async function updateFrozenServiceWeek(
  id: number,
  data: { weekStart: string; capacity: number; isOpen: boolean }
): Promise<FrozenServiceWeek> {
  const db = await getDB();
  const label = formatFrozenWeekLabel(data.weekStart);
  const result = await db
    .prepare(
      `UPDATE frozen_service_weeks
       SET label = ?, week_start = ?, capacity = ?, is_open = ?, updated_at = datetime('now')
       WHERE id = ?
       RETURNING *`
    )
    .bind(label, data.weekStart, data.capacity, data.isOpen ? 1 : 0, id)
    .first<FrozenServiceWeek>();
  if (!result) throw new Error("Frozen service week not found");
  return { ...result, label };
}

export async function deleteFrozenServiceWeek(
  id: number
): Promise<{ deleted: boolean; requestCount: number; partnerDropoffCount: number }> {
  const db = await getDB();
  const countRow = await db
    .prepare("SELECT COUNT(*) AS count FROM frozen_meal_requests WHERE week_id = ?")
    .bind(id)
    .first<{ count: number }>();
  const requestCount = countRow?.count ?? 0;
  const partnerCountRow = await db
    .prepare("SELECT COUNT(*) AS count FROM partner_dropoffs WHERE frozen_week_id = ?")
    .bind(id)
    .first<{ count: number }>();
  const partnerDropoffCount = partnerCountRow?.count ?? 0;
  if (requestCount > 0 || partnerDropoffCount > 0) {
    return { deleted: false, requestCount, partnerDropoffCount };
  }
  await db.prepare("DELETE FROM frozen_service_weeks WHERE id = ?").bind(id).run();
  return { deleted: true, requestCount: 0, partnerDropoffCount: 0 };
}

// ---- Frozen meal requests ----

const FROZEN_REQUEST_SELECT = `fr.id, fr.participant_id, fr.week_id, fr.plate_quantity, fr.status, fr.meal_signup_id, fr.comments, fr.created_at, fr.assigned_at,
  p.name as participant_name, p.email as participant_email, p.phone as participant_phone,
  p.address1 as participant_address1, p.address2 as participant_address2, p.city as participant_city,
  p.state as participant_state, p.zip_code as participant_zip_code,
  p.contact_method as participant_contact_method, p.internal_notes as participant_internal_notes,
  fw.label as week_label, fw.week_start as week_start, fw.capacity as week_capacity,
  ms.delivery_date as delivery_date, ms.delivery_day as delivery_day, ms.status as meal_signup_status,
  ms.delivery_window as delivery_window`;

function withFrozenRequestWeekLabel(row: FrozenMealRequestWithDetails): FrozenMealRequestWithDetails {
  return { ...row, week_label: formatFrozenWeekLabel(row.week_start) };
}

export async function getFrozenMealRequests(): Promise<FrozenMealRequestWithDetails[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${FROZEN_REQUEST_SELECT}
       FROM frozen_meal_requests fr
       JOIN participants p ON fr.participant_id = p.id
       JOIN frozen_service_weeks fw ON fr.week_id = fw.id
       LEFT JOIN meal_signups ms ON fr.meal_signup_id = ms.id
       ORDER BY fr.created_at DESC, fr.id DESC`
    )
    .all<FrozenMealRequestWithDetails>();
  return (result.results || []).map(withFrozenRequestWeekLabel);
}

export async function getFrozenMealRequestById(id: number): Promise<FrozenMealRequestWithDetails | null> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${FROZEN_REQUEST_SELECT}
       FROM frozen_meal_requests fr
       JOIN participants p ON fr.participant_id = p.id
       JOIN frozen_service_weeks fw ON fr.week_id = fw.id
       LEFT JOIN meal_signups ms ON fr.meal_signup_id = ms.id
       WHERE fr.id = ?`
    )
    .bind(id)
    .first<FrozenMealRequestWithDetails>();
  return result ? withFrozenRequestWeekLabel(result) : null;
}

export async function getFrozenMealRequestsByEmail(email: string): Promise<FrozenMealRequestWithDetails[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${FROZEN_REQUEST_SELECT}
       FROM frozen_meal_requests fr
       JOIN participants p ON fr.participant_id = p.id
       JOIN frozen_service_weeks fw ON fr.week_id = fw.id
       LEFT JOIN meal_signups ms ON fr.meal_signup_id = ms.id
       WHERE LOWER(p.email) = LOWER(?) AND fr.status != 'cancelled'
       ORDER BY fr.created_at DESC, fr.id DESC`
    )
    .bind(email)
    .all<FrozenMealRequestWithDetails>();
  return (result.results || []).map(withFrozenRequestWeekLabel);
}

export async function getActiveFrozenRequestForParticipantWeek(
  participantId: number,
  weekId: number,
  excludeId?: number
): Promise<FrozenMealRequest | null> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT * FROM frozen_meal_requests
       WHERE participant_id = ? AND week_id = ? AND status != 'cancelled' AND id != ?
       LIMIT 1`
    )
    .bind(participantId, weekId, excludeId ?? 0)
    .first<FrozenMealRequest>();
  return result || null;
}

export async function countFrozenPlatesForWeek(weekId: number): Promise<number> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT
         COALESCE((
           SELECT SUM(plate_quantity) FROM frozen_meal_requests
           WHERE week_id = ? AND status != 'cancelled'
         ), 0) + COALESCE((
           SELECT SUM(plate_quantity) FROM partner_dropoffs
           WHERE frozen_week_id = ?
         ), 0) AS total`
    )
    .bind(weekId, weekId)
    .first<{ total: number }>();
  return result?.total ?? 0;
}

export async function createFrozenMealRequest(data: {
  participantId: number;
  weekId: number;
  plateQuantity: number;
  comments?: string;
}): Promise<FrozenMealRequest> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO frozen_meal_requests (participant_id, week_id, plate_quantity, comments)
       VALUES (?, ?, ?, ?)
       RETURNING *`
    )
    .bind(data.participantId, data.weekId, data.plateQuantity, data.comments?.trim() || null)
    .first<FrozenMealRequest>();
  if (!result) throw new Error("Failed to create frozen meal request");
  return result;
}

export async function updateFrozenMealRequest(
  id: number,
  data: { weekId: number; plateQuantity: number; comments?: string }
): Promise<FrozenMealRequest> {
  const db = await getDB();
  const result = await db
    .prepare(
      `UPDATE frozen_meal_requests
       SET week_id = ?, plate_quantity = ?, comments = ?
       WHERE id = ? AND status = 'pending'
       RETURNING *`
    )
    .bind(data.weekId, data.plateQuantity, data.comments?.trim() || null, id)
    .first<FrozenMealRequest>();
  if (!result) throw new Error("Pending frozen meal request not found");
  return result;
}

export async function deleteFrozenMealRequest(id: number): Promise<void> {
  const db = await getDB();
  await db
    .prepare("DELETE FROM frozen_meal_requests WHERE id = ? AND status = 'pending'")
    .bind(id)
    .run();
}

export async function scheduleFrozenMealRequest(
  requestId: number,
  deliveryDate: string,
  deliveryWindow: FrozenDeliveryWindow
): Promise<{ request: FrozenMealRequest; signup: MealSignup }> {
  const db = await getDB();
  const request = await db
    .prepare("SELECT * FROM frozen_meal_requests WHERE id = ?")
    .bind(requestId)
    .first<FrozenMealRequest>();
  if (!request) throw new Error("Frozen meal request not found");
  if (request.status !== "pending") throw new Error("Frozen meal request is not pending");

  const signup = await createMealSignup({
    participantId: request.participant_id,
    regularQuantity: request.plate_quantity,
    veganQuantity: 0,
    deliveryDate,
    comments: request.comments || undefined,
    mealKind: "frozen",
    deliveryWindow,
  });

  const updated = await db
    .prepare(
      `UPDATE frozen_meal_requests
       SET status = 'scheduled', meal_signup_id = ?, assigned_at = datetime('now')
       WHERE id = ?
       RETURNING *`
    )
    .bind(signup.id, requestId)
    .first<FrozenMealRequest>();
  if (!updated) throw new Error("Failed to schedule frozen meal request");
  return { request: updated, signup };
}

export async function cancelFrozenMealRequest(id: number): Promise<FrozenMealRequest> {
  const db = await getDB();
  const request = await db
    .prepare("SELECT * FROM frozen_meal_requests WHERE id = ?")
    .bind(id)
    .first<FrozenMealRequest>();
  if (!request) throw new Error("Frozen meal request not found");

  if (request.meal_signup_id) {
    await deleteMealSignup(request.meal_signup_id);
  }

  const updated = await db
    .prepare(
      `UPDATE frozen_meal_requests
       SET status = 'cancelled', meal_signup_id = NULL
       WHERE id = ?
       RETURNING *`
    )
    .bind(id)
    .first<FrozenMealRequest>();
  if (!updated) throw new Error("Failed to cancel frozen meal request");
  return updated;
}

// ---- Partner drop-off locations ----

export async function getPartnerLocations(): Promise<PartnerLocation[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM partner_locations ORDER BY name ASC, id ASC")
    .all<PartnerLocation>();
  return result.results || [];
}

export async function getPartnerLocationById(id: number): Promise<PartnerLocation | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM partner_locations WHERE id = ?")
    .bind(id)
    .first<PartnerLocation>();
  return result || null;
}

export async function createPartnerLocation(data: {
  name: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zipCode: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  notes?: string;
}): Promise<PartnerLocation> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO partner_locations
        (name, address1, address2, city, state, zip_code, contact_name, contact_phone, contact_email, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       RETURNING *`
    )
    .bind(
      data.name.trim(),
      data.address1.trim(),
      data.address2?.trim() || null,
      data.city.trim(),
      data.state.trim(),
      data.zipCode.trim(),
      data.contactName?.trim() || null,
      data.contactPhone?.trim() || null,
      data.contactEmail?.trim() || null,
      data.notes?.trim() || null
    )
    .first<PartnerLocation>();
  if (!result) throw new Error("Failed to create partner location");
  return result;
}

export async function updatePartnerLocation(
  id: number,
  data: {
    name: string;
    address1: string;
    address2?: string;
    city: string;
    state: string;
    zipCode: string;
    contactName?: string;
    contactPhone?: string;
    contactEmail?: string;
    notes?: string;
  }
): Promise<PartnerLocation> {
  const db = await getDB();
  const result = await db
    .prepare(
      `UPDATE partner_locations
       SET name = ?, address1 = ?, address2 = ?, city = ?, state = ?, zip_code = ?,
           contact_name = ?, contact_phone = ?, contact_email = ?, notes = ?, updated_at = datetime('now')
       WHERE id = ?
       RETURNING *`
    )
    .bind(
      data.name.trim(),
      data.address1.trim(),
      data.address2?.trim() || null,
      data.city.trim(),
      data.state.trim(),
      data.zipCode.trim(),
      data.contactName?.trim() || null,
      data.contactPhone?.trim() || null,
      data.contactEmail?.trim() || null,
      data.notes?.trim() || null,
      id
    )
    .first<PartnerLocation>();
  if (!result) throw new Error("Partner location not found");
  return result;
}

export async function deletePartnerLocation(
  id: number
): Promise<{ deleted: boolean; dropoffCount: number }> {
  const db = await getDB();
  const countRow = await db
    .prepare("SELECT COUNT(*) AS count FROM partner_dropoffs WHERE partner_location_id = ?")
    .bind(id)
    .first<{ count: number }>();
  const dropoffCount = countRow?.count ?? 0;
  if (dropoffCount > 0) {
    return { deleted: false, dropoffCount };
  }
  await db.prepare("DELETE FROM partner_locations WHERE id = ?").bind(id).run();
  return { deleted: true, dropoffCount: 0 };
}

// ---- Partner meal drop-offs ----

function parseIsoDate(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const date = new Date(dateStr + "T00:00:00Z");
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10) === dateStr ? date : null;
}

function assertDropoffDateInWeek(dropoffDate: string, weekStart: string): Date {
  const date = parseIsoDate(dropoffDate);
  if (!date) throw new Error("Please enter a valid drop-off date");
  const start = parseIsoDate(weekStart);
  if (!start) throw new Error("Frozen service week has an invalid start date");
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  if (date < start || date > end) {
    throw new Error("Drop-off date must fall within the selected frozen week");
  }
  return date;
}

const PARTNER_DROPOFF_SELECT = `pd.id, pd.partner_location_id, pd.frozen_week_id, pd.dropoff_date, pd.plate_quantity, pd.comments, pd.created_at, pd.updated_at,
  pl.name as location_name, pl.address1 as location_address1, pl.address2 as location_address2,
  pl.city as location_city, pl.state as location_state, pl.zip_code as location_zip_code,
  pl.contact_name as location_contact_name, pl.contact_phone as location_contact_phone,
  pl.contact_email as location_contact_email, pl.notes as location_notes,
  fw.label as week_label, fw.week_start as week_start, fw.capacity as week_capacity`;

function withPartnerDropoffWeekLabel(row: PartnerDropoffWithDetails): PartnerDropoffWithDetails {
  return { ...row, week_label: formatFrozenWeekLabel(row.week_start) };
}

export async function getPartnerDropoffs(): Promise<PartnerDropoffWithDetails[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${PARTNER_DROPOFF_SELECT}
       FROM partner_dropoffs pd
       JOIN partner_locations pl ON pd.partner_location_id = pl.id
       JOIN frozen_service_weeks fw ON pd.frozen_week_id = fw.id
       ORDER BY pd.dropoff_date DESC, pd.id DESC`
    )
    .all<PartnerDropoffWithDetails>();
  return (result.results || []).map(withPartnerDropoffWeekLabel);
}

export async function getPartnerDropoffById(id: number): Promise<PartnerDropoffWithDetails | null> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${PARTNER_DROPOFF_SELECT}
       FROM partner_dropoffs pd
       JOIN partner_locations pl ON pd.partner_location_id = pl.id
       JOIN frozen_service_weeks fw ON pd.frozen_week_id = fw.id
       WHERE pd.id = ?`
    )
    .bind(id)
    .first<PartnerDropoffWithDetails>();
  return result ? withPartnerDropoffWeekLabel(result) : null;
}

export async function getPartnerDropoffForLocationWeek(
  locationId: number,
  weekId: number,
  excludeId?: number
): Promise<PartnerDropoff | null> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT * FROM partner_dropoffs
       WHERE partner_location_id = ? AND frozen_week_id = ? AND id != ?
       LIMIT 1`
    )
    .bind(locationId, weekId, excludeId ?? 0)
    .first<PartnerDropoff>();
  return result || null;
}

export async function countPartnerPlatesForWeek(weekId: number): Promise<number> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT COALESCE(SUM(plate_quantity), 0) AS total FROM partner_dropoffs WHERE frozen_week_id = ?")
    .bind(weekId)
    .first<{ total: number }>();
  return result?.total ?? 0;
}

export async function createPartnerDropoff(data: {
  partnerLocationId: number;
  frozenWeekId: number;
  dropoffDate: string;
  plateQuantity: number;
  comments?: string;
}): Promise<PartnerDropoff> {
  const db = await getDB();
  const week = await getFrozenServiceWeekById(data.frozenWeekId);
  if (!week) throw new Error("Frozen service week not found");
  assertDropoffDateInWeek(data.dropoffDate, week.week_start);
  const existing = await getPartnerDropoffForLocationWeek(data.partnerLocationId, data.frozenWeekId);
  if (existing) {
    throw new Error("This partner location already has a drop-off for the selected frozen week");
  }
  const result = await db
    .prepare(
      `INSERT INTO partner_dropoffs
        (partner_location_id, frozen_week_id, dropoff_date, plate_quantity, comments, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       RETURNING *`
    )
    .bind(
      data.partnerLocationId,
      data.frozenWeekId,
      data.dropoffDate,
      data.plateQuantity,
      data.comments?.trim() || null
    )
    .first<PartnerDropoff>();
  if (!result) throw new Error("Failed to create partner drop-off");
  return result;
}

export async function updatePartnerDropoff(
  id: number,
  data: {
    partnerLocationId: number;
    frozenWeekId: number;
    dropoffDate: string;
    plateQuantity: number;
    comments?: string;
  }
): Promise<PartnerDropoff> {
  const db = await getDB();
  const week = await getFrozenServiceWeekById(data.frozenWeekId);
  if (!week) throw new Error("Frozen service week not found");
  assertDropoffDateInWeek(data.dropoffDate, week.week_start);
  const existing = await getPartnerDropoffForLocationWeek(
    data.partnerLocationId,
    data.frozenWeekId,
    id
  );
  if (existing) {
    throw new Error("This partner location already has a drop-off for the selected frozen week");
  }
  const result = await db
    .prepare(
      `UPDATE partner_dropoffs
       SET partner_location_id = ?, frozen_week_id = ?, dropoff_date = ?, plate_quantity = ?, comments = ?, updated_at = datetime('now')
       WHERE id = ?
       RETURNING *`
    )
    .bind(
      data.partnerLocationId,
      data.frozenWeekId,
      data.dropoffDate,
      data.plateQuantity,
      data.comments?.trim() || null,
      id
    )
    .first<PartnerDropoff>();
  if (!result) throw new Error("Partner drop-off not found");
  return result;
}

export async function deletePartnerDropoff(id: number): Promise<void> {
  const db = await getDB();
  await db.prepare("DELETE FROM partner_dropoffs WHERE id = ?").bind(id).run();
}

export async function duplicatePartnerDropoff(
  id: number,
  targetWeekId: number
): Promise<PartnerDropoff> {
  const db = await getDB();
  const source = await db
    .prepare("SELECT * FROM partner_dropoffs WHERE id = ?")
    .bind(id)
    .first<PartnerDropoff>();
  if (!source) throw new Error("Partner drop-off not found");
  const targetWeek = await getFrozenServiceWeekById(targetWeekId);
  if (!targetWeek) throw new Error("Target frozen service week not found");
  const sourceDate = parseIsoDate(source.dropoff_date);
  if (!sourceDate) throw new Error("Source drop-off has an invalid date");
  const targetStart = parseIsoDate(targetWeek.week_start);
  if (!targetStart) throw new Error("Target frozen service week has an invalid start date");
  const offset = (sourceDate.getUTCDay() + 6) % 7;
  const targetDate = new Date(targetStart);
  targetDate.setUTCDate(targetStart.getUTCDate() + offset);
  return createPartnerDropoff({
    partnerLocationId: source.partner_location_id,
    frozenWeekId: targetWeekId,
    dropoffDate: targetDate.toISOString().slice(0, 10),
    plateQuantity: source.plate_quantity,
    comments: source.comments || undefined,
  });
}

export async function addToWaitlist(data: {
  participantId: number;
  deliveryDate: string;
  regularQuantity: number;
  veganQuantity: number;
  comments?: string;
}): Promise<WaitlistEntry> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO waitlist (participant_id, delivery_date, regular_quantity, vegan_quantity, comments)
       VALUES (?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(data.participantId, data.deliveryDate, data.regularQuantity, data.veganQuantity, data.comments || null)
    .first<WaitlistEntry>();
  if (!result) throw new Error("Failed to add to waitlist");
  return result;
}

export async function getWaitlistEntries(): Promise<WaitlistEntryWithParticipant[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${WAITLIST_SELECT},
              ${PARTICIPANT_SELECT}
       FROM waitlist wl
       JOIN participants p ON wl.participant_id = p.id
       WHERE wl.delivery_date >= date('now', '-30 days')
       ORDER BY wl.delivery_date ASC, wl.created_at ASC`
    )
    .all<WaitlistEntryWithParticipant>();
  return result.results || [];
}

export async function getWaitlistEntriesByDate(deliveryDate: string): Promise<WaitlistEntryWithParticipant[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${WAITLIST_SELECT},
              ${PARTICIPANT_SELECT}
       FROM waitlist wl
       JOIN participants p ON wl.participant_id = p.id
       WHERE wl.delivery_date = ? AND wl.status = 'waiting'
       ORDER BY wl.created_at ASC`
    )
    .bind(deliveryDate)
    .all<WaitlistEntryWithParticipant>();
  return result.results || [];
}

export async function getWaitlistEntryById(id: number): Promise<WaitlistEntryWithParticipant | null> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT ${WAITLIST_SELECT},
              ${PARTICIPANT_SELECT}
       FROM waitlist wl
       JOIN participants p ON wl.participant_id = p.id
       WHERE wl.id = ?`
    )
    .bind(id)
    .first<WaitlistEntryWithParticipant>();
  return result || null;
}

export async function updateWaitlistStatus(id: number, status: string): Promise<void> {
  const db = await getDB();
  await db
    .prepare("UPDATE waitlist SET status = ? WHERE id = ?")
    .bind(status, id)
    .run();
}

export async function deleteWaitlistEntry(id: number): Promise<void> {
  const db = await getDB();
  await db
    .prepare("DELETE FROM waitlist WHERE id = ?")
    .bind(id)
    .run();
}

export async function getEvents(): Promise<Event[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM events ORDER BY event_date DESC, created_at DESC")
    .all<Event>();
  return result.results || [];
}

export async function getUpcomingEvents(): Promise<Event[]> {
  const db = await getDB();
  const today = new Date().toISOString().split("T")[0];
  const result = await db
    .prepare("SELECT * FROM events WHERE event_date >= ? AND status = 'published' ORDER BY event_date ASC")
    .bind(today)
    .all<Event>();
  return result.results || [];
}

export async function getPastEvents(): Promise<Event[]> {
  const db = await getDB();
  const today = new Date().toISOString().split("T")[0];
  const result = await db
    .prepare("SELECT * FROM events WHERE event_date < ? AND status = 'published' ORDER BY event_date DESC")
    .bind(today)
    .all<Event>();
  return result.results || [];
}

export async function getEventById(id: number): Promise<Event | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM events WHERE id = ?")
    .bind(id)
    .first<Event>();
  return result || null;
}

export async function getEventBySlug(slug: string): Promise<Event | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM events WHERE slug = ?")
    .bind(slug)
    .first<Event>();
  return result || null;
}

export async function createEvent(data: {
  title: string;
  slug?: string | null;
  eventDate: string;
  startTime?: string | null;
  endTime?: string | null;
  location?: string | null;
  description?: string | null;
  body?: string | null;
  status?: string | null;
  url?: string | null;
}): Promise<Event> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO events (title, slug, description, body, status, event_date, start_time, end_time, location, url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(data.title, data.slug || null, data.description || null, data.body || null, data.status || "published", data.eventDate, data.startTime || null, data.endTime || null, data.location || null, data.url || null)
    .first<Event>();
  if (!result) {
    throw new Error("Failed to create event");
  }
  return result;
}

export async function updateEvent(id: number, data: {
  title: string;
  slug?: string | null;
  eventDate: string;
  startTime?: string | null;
  endTime?: string | null;
  location?: string | null;
  description?: string | null;
  body?: string | null;
  status?: string | null;
  url?: string | null;
}): Promise<Event> {
  const db = await getDB();
  const result = await db
    .prepare(
      `UPDATE events
       SET title = ?, slug = ?, description = ?, body = ?, status = ?, event_date = ?, start_time = ?, end_time = ?, location = ?, url = ?
       WHERE id = ?
       RETURNING *`
    )
    .bind(data.title, data.slug || null, data.description || null, data.body || null, data.status || "published", data.eventDate, data.startTime || null, data.endTime || null, data.location || null, data.url || null, id)
    .first<Event>();
  if (!result) {
    throw new Error("Failed to update event");
  }
  return result;
}

export async function deleteEvent(id: number): Promise<void> {
  const db = await getDB();
  await db
    .prepare("DELETE FROM events WHERE id = ?")
    .bind(id)
    .run();
}

export async function getNewsArticles(): Promise<NewsArticle[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM news_articles ORDER BY published_at DESC, created_at DESC")
    .all<NewsArticle>();
  return result.results || [];
}

export async function getNewsArticleById(id: number): Promise<NewsArticle | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM news_articles WHERE id = ?")
    .bind(id)
    .first<NewsArticle>();
  return result || null;
}

export async function createNewsArticle(data: {
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  excerpt?: string | null;
}): Promise<NewsArticle> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO news_articles (title, source, url, published_at, excerpt)
       VALUES (?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(data.title, data.source, data.url, data.publishedAt, data.excerpt || null)
    .first<NewsArticle>();
  if (!result) {
    throw new Error("Failed to create news article");
  }
  return result;
}

export async function updateNewsArticle(id: number, data: {
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  excerpt?: string | null;
}): Promise<NewsArticle> {
  const db = await getDB();
  const result = await db
    .prepare(
      `UPDATE news_articles
       SET title = ?, source = ?, url = ?, published_at = ?, excerpt = ?
       WHERE id = ?
       RETURNING *`
    )
    .bind(data.title, data.source, data.url, data.publishedAt, data.excerpt || null, id)
    .first<NewsArticle>();
  if (!result) {
    throw new Error("Failed to update news article");
  }
  return result;
}

export async function deleteNewsArticle(id: number): Promise<void> {
  const db = await getDB();
  await db
    .prepare("DELETE FROM news_articles WHERE id = ?")
    .bind(id)
    .run();
}

export async function createLegalObserverSignup(data: {
  name: string;
  email: string;
  phone: string;
  background?: string;
  motivation?: string;
  skills?: string;
}): Promise<LegalObserverSignup> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO legal_observer_signups (name, email, phone, background, motivation, skills)
       VALUES (?, ?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(data.name, data.email, data.phone, data.background || null, data.motivation || null, data.skills || null)
    .first<LegalObserverSignup>();
  if (!result) throw new Error("Failed to create legal observer signup");
  return result;
}

export async function getLegalObserverSignups(): Promise<LegalObserverSignup[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT * FROM legal_observer_signups
       ORDER BY created_at DESC`
    )
    .all<LegalObserverSignup>();
  return result.results || [];
}

export async function createVolunteerInterestSignup(data: {
  name: string;
  email: string;
  phone: string;
  interests: string[];
  timeCommitment: string;
  comments?: string;
}): Promise<VolunteerInterest> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO volunteer_interest_signups (name, email, phone, interests, time_commitment, comments, status)
       VALUES (?, ?, ?, ?, ?, ?, 'new')
       RETURNING *`
    )
    .bind(
      data.name,
      data.email,
      data.phone,
      JSON.stringify(data.interests),
      data.timeCommitment,
      data.comments || null
    )
    .first<VolunteerInterest>();
  if (!result) throw new Error("Failed to create volunteer interest signup");
  return result;
}

export async function getVolunteerInterestSignups(): Promise<VolunteerInterest[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM volunteer_interest_signups ORDER BY created_at DESC, id DESC")
    .all<VolunteerInterest>();
  return result.results || [];
}

export async function updateVolunteerInterestStatus(
  id: number,
  status: VolunteerInterestStatus
): Promise<void> {
  const db = await getDB();
  await db
    .prepare("UPDATE volunteer_interest_signups SET status = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(status, id)
    .run();
}

export async function createLegalObserverRequest(data: {
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  eventDate: string;
  eventTime?: string;
  eventLocation: string;
  eventType?: string;
  specialNotes?: string;
}): Promise<LegalObserverRequest> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO legal_observer_requests (contact_name, contact_email, contact_phone, event_date, event_time, event_location, event_type, special_notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(data.contactName, data.contactEmail, data.contactPhone, data.eventDate, data.eventTime || null, data.eventLocation, data.eventType || null, data.specialNotes || null)
    .first<LegalObserverRequest>();
  if (!result) throw new Error("Failed to create legal observer request");
  return result;
}

export async function getLegalObserverRequests(): Promise<LegalObserverRequest[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT * FROM legal_observer_requests
       ORDER BY event_date ASC, created_at DESC`
    )
    .all<LegalObserverRequest>();
  return result.results || [];
}

export async function updateLegalObserverRequest(
  id: number,
  data: { status: LoRequestStatus; internal_notes: string | null }
): Promise<LegalObserverRequest> {
  const db = await getDB();
  const result = await db
    .prepare(
      `UPDATE legal_observer_requests
       SET status = ?, internal_notes = ?, updated_at = datetime('now')
       WHERE id = ?
       RETURNING *`
    )
    .bind(data.status, data.internal_notes, id)
    .first<LegalObserverRequest>();
  if (!result) throw new Error("Legal observer request not found");
  return result;
}

export interface WaiverSignature {
  id: number;
  participant_id: number;
  signer_name: string;
  email: string;
  signed_at: string;
  ip_address: string | null;
  user_agent: string | null;
  waiver_version: string;
  driver_license_number: string | null;
  license_state: string | null;
  vehicle: string | null;
  license_plate: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  created_at: string;
}

export async function createWaiverSignature(data: {
  participantId: number;
  signerName: string;
  email: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  waiverVersion: string;
  driverLicenseNumber?: string | null;
  licenseState?: string | null;
  vehicle?: string | null;
  licensePlate?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
}): Promise<WaiverSignature> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO waiver_signatures (participant_id, signer_name, email, ip_address, user_agent, waiver_version, driver_license_number, license_state, vehicle, license_plate, emergency_contact_name, emergency_contact_phone)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(
      data.participantId,
      data.signerName,
      data.email,
      data.ipAddress || null,
      data.userAgent || null,
      data.waiverVersion,
      data.driverLicenseNumber || null,
      data.licenseState || null,
      data.vehicle || null,
      data.licensePlate || null,
      data.emergencyContactName || null,
      data.emergencyContactPhone || null
    )
    .first<WaiverSignature>();
  if (!result) {
    throw new Error("Failed to create waiver signature");
  }
  return result;
}

export async function getWaiverSignatureByParticipantId(participantId: number): Promise<WaiverSignature | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM waiver_signatures WHERE participant_id = ? ORDER BY signed_at DESC LIMIT 1")
    .bind(participantId)
    .first<WaiverSignature>();
  return result || null;
}

// ---------------------------------------------------------------------------
// Sponsor a Pet Program
//
// These functions are deliberately thin: they read and write rows, nothing else.
// The publish gate (owner consent + Givebutter campaign) and the rule that donor
// PII never reaches a public page live in the server actions and pages that call
// them. Animal reads never join `animal_sponsorships`, so no animal object can
// carry `donor_email`.
// ---------------------------------------------------------------------------

async function attachPhotos(animals: Animal[]): Promise<AnimalWithPhotos[]> {
  if (animals.length === 0) return [];
  const db = await getDB();
  const placeholders = animals.map(() => "?").join(", ");
  const result = await db
    .prepare(
      `SELECT * FROM animal_photos
       WHERE animal_id IN (${placeholders})
       ORDER BY animal_id ASC, sort_order ASC, id ASC`
    )
    .bind(...animals.map((animal) => animal.id))
    .all<AnimalPhoto>();

  const photosByAnimal = new Map<number, AnimalPhoto[]>();
  for (const photo of result.results || []) {
    const list = photosByAnimal.get(photo.animal_id) ?? [];
    list.push(photo);
    photosByAnimal.set(photo.animal_id, list);
  }

  return animals.map((animal) => ({ ...animal, photos: photosByAnimal.get(animal.id) ?? [] }));
}

export async function getPublishedAnimals(): Promise<AnimalWithPhotos[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM animals WHERE is_published = 1 ORDER BY sort_order ASC, name ASC")
    .all<Animal>();
  return attachPhotos(result.results || []);
}

export async function getAnimalBySlug(slug: string): Promise<AnimalWithPhotos | null> {
  const db = await getDB();
  const animal = await db
    .prepare("SELECT * FROM animals WHERE slug = ?")
    .bind(slug)
    .first<Animal>();
  if (!animal) return null;
  const [withPhotos] = await attachPhotos([animal]);
  return withPhotos ?? null;
}

export async function getAnimalById(id: number): Promise<AnimalWithPhotos | null> {
  const db = await getDB();
  const animal = await db
    .prepare("SELECT * FROM animals WHERE id = ?")
    .bind(id)
    .first<Animal>();
  if (!animal) return null;
  const [withPhotos] = await attachPhotos([animal]);
  return withPhotos ?? null;
}

/**
 * Admin-only: unlike `getPublishedAnimals()`, this returns drafts and closed
 * pets too, so the Animals tab can show the whole roster.
 */
export async function getAllAnimals(): Promise<AnimalWithPhotos[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM animals ORDER BY sort_order ASC, name ASC")
    .all<Animal>();
  return attachPhotos(result.results || []);
}

/**
 * Admin-only: the Animals tab shows raised versus spent per pet, so it needs
 * every expense in one read rather than one query per animal.
 */
export async function getAllAnimalExpenses(): Promise<AnimalExpense[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT * FROM animal_expenses
       ORDER BY COALESCE(spent_on, created_at) DESC, id DESC`
    )
    .all<AnimalExpense>();
  return result.results || [];
}

export async function getAnimalExpenses(animalId: number): Promise<AnimalExpense[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT * FROM animal_expenses
       WHERE animal_id = ?
       ORDER BY COALESCE(spent_on, created_at) DESC, id DESC`
    )
    .bind(animalId)
    .all<AnimalExpense>();
  return result.results || [];
}

/**
 * Admin-only: these rows carry donor names and email addresses. Never call this
 * from a public page or pass its result into one.
 */
export async function getSponsorships(animalId: number): Promise<AnimalSponsorship[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT * FROM animal_sponsorships
       WHERE animal_id = ?
       ORDER BY COALESCE(occurred_at, created_at) DESC, id DESC`
    )
    .bind(animalId)
    .all<AnimalSponsorship>();
  return result.results || [];
}

/**
 * Admin-only: the only read that returns donor PII for every sponsorship at
 * once. Never call this from a public page, a public component, or a route
 * handler that serves one - the rows carry `donor_email`.
 *
 * The join is LEFT so a transaction with no `animal_id`, or one whose pet was
 * deleted, still appears in the donor ledger instead of vanishing from it.
 */
export async function getAllSponsorships(): Promise<AnimalSponsorshipWithAnimal[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT s.*, a.name AS animal_name, a.slug AS animal_slug
       FROM animal_sponsorships s
       LEFT JOIN animals a ON a.id = s.animal_id
       ORDER BY COALESCE(s.occurred_at, s.created_at) DESC, s.id DESC`
    )
    .all<AnimalSponsorshipWithAnimal>();
  return result.results || [];
}

export async function createAnimal(data: AnimalInput): Promise<Animal> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO animals (slug, name, species, breed, age_text, sex, tagline, bio, story, needs_json, goal_cents, gb_campaign_code, gb_campaign_url, status, is_published, is_adoptable, owner_consent_at, owner_consent_note, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(
      data.slug,
      data.name,
      data.species,
      data.breed || null,
      data.age_text || null,
      data.sex || null,
      data.tagline || null,
      data.bio,
      data.story || null,
      data.needs_json || null,
      data.goal_cents ?? 0,
      data.gb_campaign_code || null,
      data.gb_campaign_url || null,
      data.status || "draft",
      data.is_published ? 1 : 0,
      data.is_adoptable ? 1 : 0,
      data.owner_consent_at || null,
      data.owner_consent_note || null,
      data.sort_order ?? 0
    )
    .first<Animal>();
  if (!result) {
    throw new Error("Failed to create animal");
  }
  return result;
}

export async function updateAnimal(id: number, data: AnimalInput): Promise<Animal> {
  const db = await getDB();
  const result = await db
    .prepare(
      `UPDATE animals
       SET slug = ?, name = ?, species = ?, breed = ?, age_text = ?, sex = ?, tagline = ?, bio = ?, story = ?, needs_json = ?, goal_cents = ?, gb_campaign_code = ?, gb_campaign_url = ?, status = ?, is_published = ?, is_adoptable = ?, owner_consent_at = ?, owner_consent_note = ?, sort_order = ?, updated_at = datetime('now')
       WHERE id = ?
       RETURNING *`
    )
    .bind(
      data.slug,
      data.name,
      data.species,
      data.breed || null,
      data.age_text || null,
      data.sex || null,
      data.tagline || null,
      data.bio,
      data.story || null,
      data.needs_json || null,
      data.goal_cents ?? 0,
      data.gb_campaign_code || null,
      data.gb_campaign_url || null,
      data.status || "draft",
      data.is_published ? 1 : 0,
      data.is_adoptable ? 1 : 0,
      data.owner_consent_at || null,
      data.owner_consent_note || null,
      data.sort_order ?? 0,
      id
    )
    .first<Animal>();
  if (!result) {
    throw new Error("Animal not found");
  }
  return result;
}

/**
 * Photos and expenses cascade with the animal. Sponsorship rows deliberately do
 * not, so D1 rejects the delete once a pet has donor transactions - that is the
 * intended behavior, not a bug: close the pet instead of erasing its money.
 */
export async function deleteAnimal(id: number): Promise<void> {
  const db = await getDB();
  await db.prepare("DELETE FROM animals WHERE id = ?").bind(id).run();
}

export async function addAnimalPhoto(data: {
  animalId: number;
  photoKey: string;
  alt?: string | null;
  sortOrder?: number;
}): Promise<AnimalPhoto> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO animal_photos (animal_id, photo_key, alt, sort_order)
       VALUES (?, ?, ?, ?)
       RETURNING *`
    )
    .bind(data.animalId, data.photoKey, data.alt || null, data.sortOrder ?? 0)
    .first<AnimalPhoto>();
  if (!result) {
    throw new Error("Failed to add animal photo");
  }
  return result;
}

/**
 * Returns the deleted row so the caller can remove the matching R2 object. R2
 * deletion is the action's job; this layer only knows about D1.
 */
export async function deleteAnimalPhoto(id: number): Promise<AnimalPhoto | null> {
  const db = await getDB();
  const result = await db
    .prepare("DELETE FROM animal_photos WHERE id = ? RETURNING *")
    .bind(id)
    .first<AnimalPhoto>();
  return result || null;
}

export async function addAnimalExpense(data: {
  animalId: number;
  label: string;
  amountCents: number;
  vendor?: string | null;
  spentOn?: string | null;
}): Promise<AnimalExpense> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO animal_expenses (animal_id, label, amount_cents, vendor, spent_on)
       VALUES (?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(data.animalId, data.label, data.amountCents, data.vendor || null, data.spentOn || null)
    .first<AnimalExpense>();
  if (!result) {
    throw new Error("Failed to add animal expense");
  }
  return result;
}

export async function deleteAnimalExpense(id: number): Promise<void> {
  const db = await getDB();
  await db.prepare("DELETE FROM animal_expenses WHERE id = ?").bind(id).run();
}

/**
 * Writes the cached totals the public pages read. Kept separate from
 * `updateAnimal()` so a Givebutter sync can never overwrite admin-entered copy.
 */
export async function updateGivebutterTotals(
  id: number,
  data: { raisedCents: number; supporters: number; syncedAt?: string | null }
): Promise<void> {
  const db = await getDB();
  await db
    .prepare(
      `UPDATE animals
       SET gb_raised_cents = ?, gb_supporters = ?, gb_synced_at = COALESCE(?, datetime('now')), updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(data.raisedCents, data.supporters, data.syncedAt || null, id)
    .run();
}

/**
 * Writes the verified Givebutter campaign fields back onto an animal. Cached
 * totals are owned by `updateGivebutterTotals()` and are never touched here.
 * `goalCents` is only overwritten when Givebutter actually reports a goal.
 */
export async function updateAnimalGivebutterCampaign(
  id: number,
  code: string,
  url: string | null,
  goalCents: number | null,
): Promise<void> {
  const db = await getDB();
  await db
    .prepare(
      `UPDATE animals
       SET gb_campaign_code = ?, gb_campaign_url = ?, goal_cents = COALESCE(?, goal_cents), updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(code, url || null, goalCents, id)
    .run();
}

// ---------------------------------------------------------------------------
// Givebutter capture
//
// The webhook is public and unauthenticated apart from its signature, so every
// write here is idempotent on a natural key: `givebutter_events.event_id` for
// an event, `animal_sponsorships.gb_transaction_id` for a gift. A retry is a
// no-op, never a second gift.
// ---------------------------------------------------------------------------

/**
 * Campaign codes are typed by hand in the admin form, so the match is
 * case-insensitive. Codes are the only attribution key a webhook carries.
 */
export async function getAnimalByCampaignCode(code: string): Promise<Animal | null> {
  const db = await getDB();
  const result = await db
    .prepare(
      "SELECT * FROM animals WHERE gb_campaign_code IS NOT NULL AND gb_campaign_code = ? COLLATE NOCASE LIMIT 1"
    )
    .bind(code.trim())
    .first<Animal>();
  return result || null;
}

/** Admin/refresh only: every pet that has a campaign to reconcile. */
export async function getAnimalsWithCampaignCode(): Promise<Animal[]> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT * FROM animals
       WHERE gb_campaign_code IS NOT NULL AND TRIM(gb_campaign_code) <> ''
       ORDER BY sort_order ASC, name ASC`
    )
    .all<Animal>();
  return result.results || [];
}

/**
 * Admin-only, like every other read of this table: the row carries donor PII.
 * Used by the refund handler to find the gift being reversed.
 */
export async function getSponsorshipByTransactionId(
  transactionId: string
): Promise<AnimalSponsorship | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM animal_sponsorships WHERE gb_transaction_id = ?")
    .bind(transactionId)
    .first<AnimalSponsorship>();
  return result || null;
}

/**
 * Claims an event id. Returns false when it was already claimed, which is how a
 * webhook retry becomes a no-op. Callers that then fail must release the claim
 * with `deleteGivebutterEvent()` so the retry can still be processed.
 */
export async function recordGivebutterEvent(data: {
  eventId: string;
  type: string;
  animalId?: number | null;
}): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO givebutter_events (event_id, type, animal_id)
       VALUES (?, ?, ?)
       ON CONFLICT(event_id) DO NOTHING`
    )
    .bind(data.eventId, data.type, data.animalId ?? null)
    .run();
  return (result.meta?.changes ?? 0) > 0;
}

export async function deleteGivebutterEvent(eventId: string): Promise<void> {
  const db = await getDB();
  await db.prepare("DELETE FROM givebutter_events WHERE event_id = ?").bind(eventId).run();
}

export async function setGivebutterEventAnimal(eventId: string, animalId: number): Promise<void> {
  const db = await getDB();
  await db
    .prepare("UPDATE givebutter_events SET animal_id = ? WHERE event_id = ?")
    .bind(animalId, eventId)
    .run();
}

/**
 * Inserts a gift, or returns null when that transaction is already recorded.
 * The unique `gb_transaction_id` is the idempotency guarantee; this function
 * never updates an existing row, so a replay cannot restate an amount.
 */
export async function createSponsorshipIfMissing(data: {
  animalId: number;
  transactionId: string;
  planId?: string | null;
  campaignCode?: string | null;
  amountCents: number;
  feeCents?: number | null;
  donatedCents?: number | null;
  isRecurring?: boolean;
  donorFirstName?: string | null;
  donorLastName?: string | null;
  donorEmail?: string | null;
  displayName?: string | null;
  status?: SponsorshipStatus;
  occurredAt?: string | null;
}): Promise<AnimalSponsorship | null> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO animal_sponsorships (
         animal_id, gb_transaction_id, gb_plan_id, gb_campaign_code, amount_cents,
         fee_cents, donated_cents, is_recurring, donor_first_name, donor_last_name,
         donor_email, display_name, show_publicly, status, occurred_at
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
       ON CONFLICT(gb_transaction_id) DO NOTHING
       RETURNING *`
    )
    .bind(
      data.animalId,
      data.transactionId,
      data.planId || null,
      data.campaignCode || null,
      data.amountCents,
      data.feeCents ?? null,
      data.donatedCents ?? null,
      data.isRecurring ? 1 : 0,
      data.donorFirstName || null,
      data.donorLastName || null,
      data.donorEmail || null,
      data.displayName || null,
      data.status || "succeeded",
      data.occurredAt || null
    )
    .first<AnimalSponsorship>();
  return result || null;
}

export async function setSponsorshipStatus(id: number, status: SponsorshipStatus): Promise<void> {
  const db = await getDB();
  await db
    .prepare("UPDATE animal_sponsorships SET status = ? WHERE id = ?")
    .bind(status, id)
    .run();
}

// Newsletters
// ---------------------------------------------------------------------------

export async function getNewsletters(): Promise<Newsletter[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM newsletters ORDER BY created_at DESC, id DESC")
    .all<Newsletter>();
  return result.results || [];
}

export async function getPublishedNewsletters(): Promise<Newsletter[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM newsletters WHERE status IN ('published', 'sent') ORDER BY COALESCE(published_at, created_at) DESC, id DESC")
    .all<Newsletter>();
  return result.results || [];
}

export async function getLatestPublishedNewsletter(): Promise<Newsletter | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM newsletters WHERE status IN ('published', 'sent') ORDER BY COALESCE(published_at, created_at) DESC, id DESC LIMIT 1")
    .first<Newsletter>();
  return result || null;
}

export async function getNewsletterById(id: number): Promise<Newsletter | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM newsletters WHERE id = ?")
    .bind(id)
    .first<Newsletter>();
  return result || null;
}

export async function getNewsletterBySlug(slug: string): Promise<Newsletter | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM newsletters WHERE slug = ?")
    .bind(slug)
    .first<Newsletter>();
  return result || null;
}

export async function createNewsletter(data: {
  title: string;
  slug: string;
  body?: string;
  excerpt?: string | null;
  status?: NewsletterStatus;
  publishedAt?: string | null;
  authorUserId?: number | null;
  attachmentKey?: string | null;
  attachmentName?: string | null;
  attachmentType?: string | null;
  attachmentSize?: number | null;
}): Promise<Newsletter> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO newsletters (title, slug, body, excerpt, status, published_at, author_user_id, attachment_key, attachment_name, attachment_type, attachment_size)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(
      data.title,
      data.slug,
      data.body || "",
      data.excerpt || null,
      data.status || "draft",
      data.publishedAt || null,
      data.authorUserId || null,
      data.attachmentKey || null,
      data.attachmentName || null,
      data.attachmentType || null,
      data.attachmentSize ?? null
    )
    .first<Newsletter>();
  if (!result) throw new Error("Failed to create newsletter");
  return result;
}

export async function updateNewsletter(id: number, data: {
  title: string;
  slug: string;
  body?: string;
  excerpt?: string | null;
  status?: NewsletterStatus;
  publishedAt?: string | null;
  attachmentKey?: string | null;
  attachmentName?: string | null;
  attachmentType?: string | null;
  attachmentSize?: number | null;
}): Promise<Newsletter> {
  const db = await getDB();
  const result = await db
    .prepare(
      `UPDATE newsletters
       SET title = ?, slug = ?, body = ?, excerpt = ?, status = ?, published_at = COALESCE(?, published_at),
           attachment_key = ?, attachment_name = ?, attachment_type = ?, attachment_size = ?, updated_at = datetime('now')
       WHERE id = ?
       RETURNING *`
    )
    .bind(
      data.title,
      data.slug,
      data.body || "",
      data.excerpt || null,
      data.status || "draft",
      data.publishedAt || null,
      data.attachmentKey || null,
      data.attachmentName || null,
      data.attachmentType || null,
      data.attachmentSize ?? null,
      id
    )
    .first<Newsletter>();
  if (!result) throw new Error("Failed to update newsletter");
  return result;
}

export async function deleteNewsletter(id: number): Promise<void> {
  const db = await getDB();
  await db.prepare("DELETE FROM newsletters WHERE id = ?").bind(id).run();
}

export async function markNewsletterSent(id: number, recipientCount: number): Promise<void> {
  const db = await getDB();
  await db
    .prepare(
      `UPDATE newsletters
       SET status = 'sent', sent_at = datetime('now'), recipient_count = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(recipientCount, id)
    .run();
}

export async function publishNewsletter(id: number): Promise<void> {
  const db = await getDB();
  await db
    .prepare(
      `UPDATE newsletters
       SET status = CASE WHEN status = 'draft' THEN 'published' ELSE status END,
           published_at = COALESCE(published_at, datetime('now')),
           updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(id)
    .run();
}

// ---------------------------------------------------------------------------
// Newsletter subscribers
// ---------------------------------------------------------------------------

export async function getNewsletterSubscribers(): Promise<NewsletterSubscriber[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM newsletter_subscribers ORDER BY created_at DESC, id DESC")
    .all<NewsletterSubscriber>();
  return result.results || [];
}

export async function getConfirmedSubscribers(tags?: string[]): Promise<NewsletterSubscriber[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM newsletter_subscribers WHERE status = 'confirmed'")
    .all<NewsletterSubscriber>();
  const rows = result.results || [];
  if (!tags || tags.length === 0) return rows;
  const tagSet = new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean));
  return rows.filter((r) => {
    const rowTags = (r.tags || "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
    if (rowTags.length === 0) return tagSet.size === 0 ? true : false;
    return rowTags.some((t) => tagSet.has(t));
  });
}

export async function getSubscriberByEmail(email: string): Promise<NewsletterSubscriber | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM newsletter_subscribers WHERE LOWER(email) = LOWER(?)")
    .bind(email)
    .first<NewsletterSubscriber>();
  return result || null;
}

export async function getSubscriberByConfirmToken(token: string): Promise<NewsletterSubscriber | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM newsletter_subscribers WHERE confirm_token = ?")
    .bind(token)
    .first<NewsletterSubscriber>();
  return result || null;
}

export async function getSubscriberByUnsubscribeToken(token: string): Promise<NewsletterSubscriber | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM newsletter_subscribers WHERE unsubscribe_token = ?")
    .bind(token)
    .first<NewsletterSubscriber>();
  return result || null;
}

export async function createSubscriber(data: {
  email: string;
  name?: string | null;
  tags?: string;
  confirmToken: string;
  unsubscribeToken: string;
}): Promise<NewsletterSubscriber> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO newsletter_subscribers (email, name, status, tags, confirm_token, unsubscribe_token)
       VALUES (?, ?, 'pending', ?, ?, ?)
       RETURNING *`
    )
    .bind(data.email, data.name || null, data.tags || "", data.confirmToken, data.unsubscribeToken)
    .first<NewsletterSubscriber>();
  if (!result) throw new Error("Failed to create subscriber");
  return result;
}

export async function updateSubscriberStatus(id: number, status: NewsletterSubscriberStatus): Promise<void> {
  const db = await getDB();
  const extra =
    status === "confirmed"
      ? ", confirmed_at = datetime('now'), unsubscribed_at = NULL"
      : status === "unsubscribed"
      ? ", unsubscribed_at = datetime('now')"
      : "";
  await db
    .prepare(`UPDATE newsletter_subscribers SET status = ?, updated_at = datetime('now')${extra} WHERE id = ?`)
    .bind(status, id)
    .run();
}

/**
 * Partial refunds shrink the gift instead of reversing it, so `amount_cents`
 * becomes the net amount the donor kept in the fund. Clamped at zero because a
 * refund larger than the recorded gift must not produce a negative row.
 */
export async function reduceSponsorshipAmount(id: number, cents: number): Promise<void> {
  const db = await getDB();
  await db
    .prepare("UPDATE animal_sponsorships SET amount_cents = MAX(0, amount_cents - ?) WHERE id = ?")
    .bind(Math.max(0, Math.round(cents)), id)
    .run();
}

/**
 * Moves the cached totals the public pages read. Deltas are clamped at zero so
 * a refund delivered twice, or out of order, cannot drive a total negative.
 */
export async function adjustAnimalTotals(
  animalId: number,
  raisedDeltaCents: number,
  supporterDelta: number
): Promise<void> {
  const db = await getDB();
  await db
    .prepare(
      `UPDATE animals
       SET gb_raised_cents = MAX(0, gb_raised_cents + ?),
           gb_supporters = MAX(0, gb_supporters + ?),
           updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(raisedDeltaCents, supporterDelta, animalId)
    .run();
}

/**
 * Supporter counts are "people who gave", not "gifts received". A recurring
 * donor's second monthly gift must not add a second supporter, so the webhook
 * only increments when this is the donor's first gift to that pet.
 */
export async function hasPriorSponsorshipFromDonor(
  animalId: number,
  email: string
): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT 1 AS found FROM animal_sponsorships
       WHERE animal_id = ? AND donor_email = ? COLLATE NOCASE
       LIMIT 1`
    )
    .bind(animalId, email.trim())
    .first<{ found: number }>();
  return Boolean(result);
}

/**
 * The mirror of `hasPriorSponsorshipFromDonor` for refunds: a full refund only
 * removes a supporter when that donor has no other succeeded gift to the pet.
 * Without this, refunding one of a donor's two gifts would drop the count to
 * zero until the next Givebutter refresh.
 */
export async function hasOtherSucceededSponsorship(
  animalId: number,
  email: string,
  excludeId: number
): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare(
      `SELECT 1 AS found FROM animal_sponsorships
       WHERE animal_id = ? AND donor_email = ? COLLATE NOCASE
         AND status = 'succeeded' AND id <> ?
       LIMIT 1`
    )
    .bind(animalId, email.trim(), excludeId)
    .first<{ found: number }>();
  return Boolean(result);
}

export async function resetSubscriberForResubscribe(id: number, confirmToken: string): Promise<void> {
  const db = await getDB();
  await db
    .prepare(
      `UPDATE newsletter_subscribers
       SET status = 'pending', confirm_token = ?, confirmed_at = NULL, unsubscribed_at = NULL, updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(confirmToken, id)
    .run();
}

export async function deleteSubscriber(id: number): Promise<void> {
  const db = await getDB();
  await db.prepare("DELETE FROM newsletter_subscribers WHERE id = ?").bind(id).run();
}

export async function updateSubscriber(id: number, data: {
  email: string;
  name?: string | null;
  tags?: string;
  status: NewsletterSubscriberStatus;
}): Promise<void> {
  const db = await getDB();
  await db
    .prepare("UPDATE newsletter_subscribers SET email = ?, name = ?, tags = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(data.email, data.name ?? null, data.tags ?? "", id)
    .run();
  if (data.status === "confirmed") {
    await db
      .prepare("UPDATE newsletter_subscribers SET status = 'confirmed', confirmed_at = COALESCE(confirmed_at, datetime('now')), unsubscribed_at = NULL, updated_at = datetime('now') WHERE id = ?")
      .bind(id)
      .run();
  } else if (data.status === "unsubscribed") {
    await db
      .prepare("UPDATE newsletter_subscribers SET status = 'unsubscribed', unsubscribed_at = COALESCE(unsubscribed_at, datetime('now')), updated_at = datetime('now') WHERE id = ?")
      .bind(id)
      .run();
  } else {
    await db
      .prepare("UPDATE newsletter_subscribers SET status = 'pending', confirmed_at = NULL, unsubscribed_at = NULL, updated_at = datetime('now') WHERE id = ?")
      .bind(id)
      .run();
  }
}

export async function getSubscriberCounts(): Promise<{ pending: number; confirmed: number; unsubscribed: number; total: number }> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT status, COUNT(*) as c FROM newsletter_subscribers GROUP BY status")
    .all<{ status: string; c: number }>();
  const counts = { pending: 0, confirmed: 0, unsubscribed: 0, total: 0 };
  for (const row of result.results || []) {
    if (row.status in counts) counts[row.status as keyof typeof counts] = row.c;
    counts.total += row.c;
  }
  return counts;
}

// ---------------------------------------------------------------------------
// Pet applications (Sponsor a Pet intake)
// ---------------------------------------------------------------------------

export async function createPetApplication(data: {
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  applicantAddress?: string | null;
  petName: string;
  species: string;
  breed?: string | null;
  ageText?: string | null;
  sex?: string | null;
  story: string;
  needs?: string | null;
  availability?: string | null;
  status?: PetApplicationStatus;
  waiverSignedAt?: string | null;
  waiverSignerName?: string | null;
  waiverVersion?: string | null;
  waiverIp?: string | null;
  waiverUserAgent?: string | null;
}): Promise<PetApplication> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO pet_applications (applicant_name, applicant_email, applicant_phone, applicant_address, pet_name, species, breed, age_text, sex, story, needs, availability, status, waiver_signed_at, waiver_signer_name, waiver_version, waiver_ip, waiver_user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(
      data.applicantName,
      data.applicantEmail,
      data.applicantPhone,
      data.applicantAddress || null,
      data.petName,
      data.species,
      data.breed || null,
      data.ageText || null,
      data.sex || null,
      data.story,
      data.needs || null,
      data.availability || null,
      data.status || "submitted",
      data.waiverSignedAt || null,
      data.waiverSignerName || null,
      data.waiverVersion || null,
      data.waiverIp || null,
      data.waiverUserAgent || null,
    )
    .first<PetApplication>();
  if (!result) throw new Error("Failed to create pet application");
  return result;
}

export async function getPetApplications(): Promise<PetApplication[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM pet_applications ORDER BY created_at DESC, id DESC")
    .all<PetApplication>();
  return result.results || [];
}

export async function getPetApplicationById(id: number): Promise<PetApplication | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM pet_applications WHERE id = ?")
    .bind(id)
    .first<PetApplication>();
  return result || null;
}

export async function updatePetApplication(
  id: number,
  data: {
    status?: PetApplicationStatus;
    internal_notes?: string | null;
    converted_animal_id?: number | null;
  },
): Promise<PetApplication> {
  const db = await getDB();
  const existing = await getPetApplicationById(id);
  if (!existing) throw new Error("Pet application not found");
  const status = data.status ?? existing.status;
  const internalNotes = data.internal_notes === undefined ? existing.internal_notes : data.internal_notes;
  const convertedAnimalId = data.converted_animal_id === undefined ? existing.converted_animal_id : data.converted_animal_id;
  const result = await db
    .prepare(
      `UPDATE pet_applications
       SET status = ?, internal_notes = ?, converted_animal_id = ?, updated_at = datetime('now')
       WHERE id = ?
       RETURNING *`
    )
    .bind(status, internalNotes, convertedAnimalId, id)
    .first<PetApplication>();
  if (!result) throw new Error("Pet application not found");
  return result;
}


// ---- Donations (Winter Food Drive) ----

export async function getDonationRequests(): Promise<DonationRequest[]> {
  const db = await getDB();
  const { results } = await db
    .prepare("SELECT * FROM donation_requests ORDER BY id ASC")
    .all<DonationRequest>();
  return results || [];
}

export async function getDonationRequest(id: number): Promise<DonationRequest | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM donation_requests WHERE id = ?")
    .bind(id)
    .first<DonationRequest>();
  return result || null;
}

export async function createDonationRequest(data: {
  item_name: string;
  requested_qty: number;
  unit?: string | null;
  notes?: string | null;
}): Promise<DonationRequest> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO donation_requests (item_name, requested_qty, unit, notes, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       RETURNING *`
    )
    .bind(data.item_name, data.requested_qty, data.unit ?? "items", data.notes ?? null)
    .first<DonationRequest>();
  if (!result) throw new Error("Failed to create donation request");
  return result;
}

export async function updateDonationRequest(
  id: number,
  data: { item_name?: string; requested_qty?: number; unit?: string | null; notes?: string | null; received_qty?: number }
): Promise<DonationRequest> {
  const db = await getDB();
  const sets: string[] = [];
  const values: unknown[] = [];
  if (data.item_name !== undefined) { sets.push("item_name = ?"); values.push(data.item_name); }
  if (data.requested_qty !== undefined) { sets.push("requested_qty = ?"); values.push(data.requested_qty); }
  if (data.unit !== undefined) { sets.push("unit = ?"); values.push(data.unit); }
  if (data.notes !== undefined) { sets.push("notes = ?"); values.push(data.notes); }
  if (data.received_qty !== undefined) { sets.push("received_qty = ?"); values.push(data.received_qty); }
  sets.push("updated_at = datetime('now')");
  values.push(id);
  const result = await db
    .prepare(`UPDATE donation_requests SET ${sets.join(", ")} WHERE id = ? RETURNING *`)
    .bind(...values)
    .first<DonationRequest>();
  if (!result) throw new Error("Donation request not found");
  return result;
}

export async function deleteDonationRequest(id: number): Promise<void> {
  const db = await getDB();
  await db.prepare("DELETE FROM donation_requests WHERE id = ?").bind(id).run();
}

// pledged total counts active pledge signups; received_qty (walk-in/extras) is
// tracked separately on donation_requests. Remaining = requested - pledged - received.
export async function getPledgedTotalByRequest(requestId: number): Promise<number> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT COALESCE(SUM(quantity_pledged), 0) as total FROM donation_signups WHERE request_id = ? AND status = 'active'")
    .bind(requestId)
    .first<{ total: number }>();
  return result?.total ?? 0;
}

// received_qty is treated as walk-in/extras (items received outside of pledges),
// so remaining = requested_qty - pledged - received_qty. If received_qty were
// instead cumulative received, the formula would be requested_qty - received_qty.
export async function createDonationSignup(data: {
  request_id: number;
  participant_id: number;
  quantity_pledged: number;
  notes?: string | null;
}): Promise<DonationSignup | null> {
  const db = await getDB();
  // Transactional capacity enforcement: only insert if the new pledge fits the
  // remaining capacity (requested - already pledged - walk-in received).
  const result = await db
    .prepare(
      `INSERT INTO donation_signups (request_id, participant_id, quantity_pledged, notes, updated_at)
       SELECT ?, ?, ?, ?, datetime('now')
       WHERE (SELECT COALESCE(SUM(quantity_pledged), 0) FROM donation_signups WHERE request_id = ? AND status = 'active') + ? <=
             (SELECT requested_qty - received_qty FROM donation_requests WHERE id = ?)
       RETURNING *`
    )
    .bind(
      data.request_id,
      data.participant_id,
      data.quantity_pledged,
      data.notes ?? null,
      data.request_id,
      data.quantity_pledged,
      data.request_id,
    )
    .first<DonationSignup>();
  return result || null;
}

export async function createDonationSignupsTransactional(
  lines: { request_id: number; participant_id: number; quantity_pledged: number; notes?: string | null }[],
): Promise<DonationSignup[]> {
  const db = await getDB();
  const stmts = lines.map((l) =>
    db
      .prepare(
        `INSERT INTO donation_signups (request_id, participant_id, quantity_pledged, notes, updated_at)
         SELECT ?, ?, ?, ?, datetime('now')
         WHERE (SELECT COALESCE(SUM(quantity_pledged), 0) FROM donation_signups WHERE request_id = ? AND status = 'active') + ? <=
               (SELECT requested_qty - received_qty FROM donation_requests WHERE id = ?)
         RETURNING *`,
      )
      .bind(
        l.request_id,
        l.participant_id,
        l.quantity_pledged,
        l.notes ?? null,
        l.request_id,
        l.quantity_pledged,
        l.request_id,
      ),
  );
  const batchResults = await db.batch(stmts);
  const signups: (DonationSignup | null)[] = batchResults.map(
    (r) => (r.results?.[0] as DonationSignup | undefined) || null,
  );
  if (signups.some((s) => !s)) {
    const ids = signups.filter(Boolean).map((s) => s!.id);
    if (ids.length) {
      await db.batch(
        ids.map((id) =>
          db.prepare("UPDATE donation_signups SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").bind(id),
        ),
      );
    }
    throw new Error("CAPACITY_EXCEEDED");
  }
  return signups as DonationSignup[];
}

export async function getDonationSignupsByEmail(email: string): Promise<DonationSignupWithParticipant[]> {
  const db = await getDB();
  const { results } = await db
    .prepare(
      `SELECT ds.*, p.name as participant_name, p.email as participant_email, p.phone as participant_phone,
              dr.item_name as item_name, dr.unit as unit
       FROM donation_signups ds
       JOIN participants p ON p.id = ds.participant_id
       JOIN donation_requests dr ON dr.id = ds.request_id
       WHERE LOWER(p.email) = LOWER(?)
       ORDER BY ds.created_at DESC`
    )
    .bind(email)
    .all<DonationSignupWithParticipant>();
  return results || [];
}

export async function getAllDonationSignups(): Promise<DonationSignupWithParticipant[]> {
  const db = await getDB();
  const { results } = await db
    .prepare(
      `SELECT ds.*, p.name as participant_name, p.email as participant_email, p.phone as participant_phone,
              dr.item_name as item_name, dr.unit as unit
       FROM donation_signups ds
       JOIN participants p ON p.id = ds.participant_id
       JOIN donation_requests dr ON dr.id = ds.request_id
       ORDER BY ds.created_at DESC`
    )
    .all<DonationSignupWithParticipant>();
  return results || [];
}

export async function updateDonationSignup(
  id: number,
  data: { quantity_pledged?: number; status?: "active" | "cancelled"; notes?: string | null }
): Promise<DonationSignup> {
  const db = await getDB();
  const sets: string[] = [];
  const values: unknown[] = [];
  if (data.quantity_pledged !== undefined) { sets.push("quantity_pledged = ?"); values.push(data.quantity_pledged); }
  if (data.status !== undefined) { sets.push("status = ?"); values.push(data.status); }
  if (data.notes !== undefined) { sets.push("notes = ?"); values.push(data.notes); }
  sets.push("updated_at = datetime('now')");
  values.push(id);
  const result = await db
    .prepare(`UPDATE donation_signups SET ${sets.join(", ")} WHERE id = ? RETURNING *`)
    .bind(...values)
    .first<DonationSignup>();
  if (!result) throw new Error("Donation signup not found");
  return result;
}

export async function cancelDonationSignup(id: number): Promise<void> {
  const db = await getDB();
  await db.prepare("UPDATE donation_signups SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").bind(id).run();
}

export async function upsertParticipantProgram(participantId: number, program: string): Promise<void> {
  const db = await getDB();
  await db
    .prepare("INSERT OR IGNORE INTO participant_programs (participant_id, program) VALUES (?, ?)")
    .bind(participantId, program)
    .run();
}

// ---- Christmas Dinner RSVPs (Winter Food Drive) ----

export async function createChristmasDinnerRsvp(data: {
  email: string;
  adults: number;
  children: number;
  bringing_donations: number;
}): Promise<ChristmasDinnerRsvp> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO christmas_dinner_rsvps (email, adults, children, bringing_donations)
       VALUES (?, ?, ?, ?)
       RETURNING *`
    )
    .bind(data.email, data.adults, data.children, data.bringing_donations ? 1 : 0)
    .first<ChristmasDinnerRsvp>();
  if (!result) throw new Error("Failed to create Christmas Dinner RSVP");
  return result;
}

export async function getChristmasDinnerRsvps(): Promise<ChristmasDinnerRsvp[]> {
  const db = await getDB();
  const res = await db
    .prepare("SELECT * FROM christmas_dinner_rsvps ORDER BY created_at DESC, id DESC")
    .all<ChristmasDinnerRsvp>();
  return res.results || [];
}

export async function getChristmasDinnerRsvpsByEmail(email: string): Promise<ChristmasDinnerRsvp[]> {
  const db = await getDB();
  const res = await db
    .prepare("SELECT * FROM christmas_dinner_rsvps WHERE LOWER(email) = LOWER(?) ORDER BY created_at DESC, id DESC")
    .bind(email)
    .all<ChristmasDinnerRsvp>();
  return res.results || [];
}

export async function createChristmasDinnerDonation(data: {
  email: string;
  phone: string;
  method: string;
  address?: string | null;
}): Promise<ChristmasDinnerDonation> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO christmas_dinner_donations (email, phone, method, address)
       VALUES (?, ?, ?, ?)
       RETURNING *`
    )
    .bind(data.email, data.phone, data.method, data.address ?? null)
    .first<ChristmasDinnerDonation>();
  if (!result) throw new Error("Failed to create Christmas Dinner donation");
  return result;
}

export async function getChristmasDinnerDonations(): Promise<ChristmasDinnerDonation[]> {
  const db = await getDB();
  const res = await db
    .prepare("SELECT * FROM christmas_dinner_donations ORDER BY created_at DESC, id DESC")
    .all<ChristmasDinnerDonation>();
  return res.results || [];
}

export async function getChristmasDinnerDonationsByEmail(email: string): Promise<ChristmasDinnerDonation[]> {
  const db = await getDB();
  const res = await db
    .prepare("SELECT * FROM christmas_dinner_donations WHERE LOWER(email) = LOWER(?) ORDER BY created_at DESC, id DESC")
    .bind(email)
    .all<ChristmasDinnerDonation>();
  return res.results || [];
}

// ---- Volunteer Days / Kitchen Volunteers (Winter Food Drive) ----

export async function closePastVolunteerDays(): Promise<void> {
  const db = await getDB();
  await db
    .prepare("UPDATE volunteer_days SET status = 'closed', updated_at = datetime('now') WHERE date < date('now') AND status = 'open'")
    .run();
}

export async function getVolunteerDays(): Promise<VolunteerDay[]> {
  await closePastVolunteerDays();
  const db = await getDB();
  const res = await db
    .prepare("SELECT * FROM volunteer_days ORDER BY date ASC")
    .all<VolunteerDay>();
  return res.results || [];
}

export async function getOpenVolunteerDays(): Promise<VolunteerDay[]> {
  await closePastVolunteerDays();
  const db = await getDB();
  const res = await db
    .prepare("SELECT * FROM volunteer_days WHERE status = 'open' ORDER BY date ASC")
    .all<VolunteerDay>();
  return res.results || [];
}

export async function getVolunteerDay(id: number): Promise<VolunteerDay | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM volunteer_days WHERE id = ?")
    .bind(id)
    .first<VolunteerDay>();
  return result || null;
}

export async function getVolunteerDayByDate(date: string): Promise<VolunteerDay | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM volunteer_days WHERE date = ?")
    .bind(date)
    .first<VolunteerDay>();
  return result || null;
}

export async function createVolunteerDay(data: {
  date: string;
  title?: string | null;
  notes?: string | null;
  arrival_time?: string | null;
  location?: string | null;
}): Promise<VolunteerDay> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO volunteer_days (date, title, notes, arrival_time, location, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now')) RETURNING *`
    )
    .bind(
      data.date,
      data.title ?? null,
      data.notes ?? null,
      data.arrival_time ?? null,
      data.location ?? null
    )
    .first<VolunteerDay>();
  if (!result) throw new Error("Failed to create volunteer day");
  return result;
}

export async function updateVolunteerDay(
  id: number,
  data: {
    title?: string | null;
    notes?: string | null;
    status?: "open" | "closed";
    date?: string;
    arrival_time?: string | null;
    location?: string | null;
  }
): Promise<VolunteerDay> {
  const db = await getDB();
  const sets: string[] = [];
  const values: (string | number | null)[] = [];
  if (data.title !== undefined) { sets.push("title = ?"); values.push(data.title); }
  if (data.notes !== undefined) { sets.push("notes = ?"); values.push(data.notes); }
  if (data.status !== undefined) { sets.push("status = ?"); values.push(data.status); }
  if (data.date !== undefined) { sets.push("date = ?"); values.push(data.date); }
  if (data.arrival_time !== undefined) { sets.push("arrival_time = ?"); values.push(data.arrival_time); }
  if (data.location !== undefined) { sets.push("location = ?"); values.push(data.location); }
  if (sets.length === 0) {
    const existing = await getVolunteerDay(id);
    if (!existing) throw new Error("Volunteer day not found");
    return existing;
  }
  sets.push("updated_at = datetime('now')");
  values.push(id);
  const result = await db
    .prepare(`UPDATE volunteer_days SET ${sets.join(", ")} WHERE id = ? RETURNING *`)
    .bind(...values)
    .first<VolunteerDay>();
  if (!result) throw new Error("Volunteer day not found");
  return result;
}

export async function closeVolunteerDay(id: number): Promise<void> {
  await updateVolunteerDay(id, { status: "closed" });
}

export async function reopenVolunteerDay(id: number): Promise<void> {
  await updateVolunteerDay(id, { status: "open" });
}

export async function deleteVolunteerDay(id: number): Promise<void> {
  const db = await getDB();
  await db.prepare("DELETE FROM volunteer_days WHERE id = ?").bind(id).run();
}

export async function getSlotUsageForDayRole(dayId: number, role: string): Promise<number> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT COALESCE(SUM(headcount), 0) as total FROM volunteer_signups WHERE day_id = ? AND role = ? AND status = 'active'")
    .bind(dayId, role)
    .first<{ total: number }>();
  return result?.total ?? 0;
}

export async function getSlotUsageForDay(dayId: number): Promise<Record<string, number>> {
  const db = await getDB();
  const res = await db
    .prepare("SELECT role, COALESCE(SUM(headcount), 0) as total FROM volunteer_signups WHERE day_id = ? AND status = 'active' GROUP BY role")
    .bind(dayId)
    .all<{ role: string; total: number }>();
  const out: Record<string, number> = { cooking: 0, cleaning: 0, packing: 0 };
  for (const r of res.results || []) out[r.role] = r.total;
  return out;
}

export async function createVolunteerSignup(data: {
  day_id: number;
  participant_id: number;
  role: string;
  is_group: boolean;
  group_name?: string | null;
  headcount: number;
  notes?: string | null;
}): Promise<VolunteerSignup | null> {
  const db = await getDB();
  // Transactional capacity enforcement: only insert if the day is open and the
  // new headcount fits the remaining slots (5 per role per day).
  const result = await db
    .prepare(
      `INSERT INTO volunteer_signups (day_id, participant_id, role, is_group, group_name, headcount, notes, updated_at)
       SELECT ?, ?, ?, ?, ?, ?, ?, datetime('now')
       WHERE (SELECT status FROM volunteer_days WHERE id = ?) = 'open'
         AND (SELECT COALESCE(SUM(headcount), 0) FROM volunteer_signups WHERE day_id = ? AND role = ? AND status = 'active') + ? <= 5
       RETURNING *`
    )
    .bind(
      data.day_id,
      data.participant_id,
      data.role,
      data.is_group ? 1 : 0,
      data.group_name ?? null,
      data.headcount,
      data.notes ?? null,
      data.day_id,
      data.day_id,
      data.role,
      data.headcount,
    )
    .first<VolunteerSignup>();
  return result || null;
}

export async function getAllVolunteerSignups(): Promise<VolunteerSignupWithParticipant[]> {
  const db = await getDB();
  const res = await db
    .prepare(
      `SELECT vs.*, vd.date as day_date,
              p.name as participant_name, p.email as participant_email, p.phone as participant_phone
       FROM volunteer_signups vs
       JOIN volunteer_days vd ON vd.id = vs.day_id
       JOIN participants p ON p.id = vs.participant_id
       ORDER BY vd.date ASC, vs.role ASC, vs.created_at ASC`
    )
    .all<VolunteerSignupWithParticipant>();
  return res.results || [];
}

export async function getVolunteerSignupsByDay(dayId: number): Promise<VolunteerSignupWithParticipant[]> {
  const db = await getDB();
  const res = await db
    .prepare(
      `SELECT vs.*, vd.date as day_date,
              p.name as participant_name, p.email as participant_email, p.phone as participant_phone
       FROM volunteer_signups vs
       JOIN volunteer_days vd ON vd.id = vs.day_id
       JOIN participants p ON p.id = vs.participant_id
       WHERE vs.day_id = ?
       ORDER BY vs.role ASC, vs.created_at ASC`
    )
    .bind(dayId)
    .all<VolunteerSignupWithParticipant>();
  return res.results || [];
}

export async function getVolunteerSignupsByEmail(email: string): Promise<VolunteerSignupWithDay[]> {
  const db = await getDB();
  const res = await db
    .prepare(
      `SELECT vs.*, vd.date as day_date, vd.title as day_title, vd.notes as day_notes,
              vd.arrival_time as day_arrival_time, vd.location as day_location, vd.status as day_status
       FROM volunteer_signups vs
       JOIN volunteer_days vd ON vd.id = vs.day_id
       JOIN participants p ON p.id = vs.participant_id
       WHERE LOWER(p.email) = LOWER(?)
       ORDER BY vd.date ASC`
    )
    .bind(email)
    .all<VolunteerSignupWithDay>();
  return res.results || [];
}

export async function getVolunteerSignupsByParticipant(participantId: number): Promise<VolunteerSignupWithDay[]> {
  const db = await getDB();
  const res = await db
    .prepare(
      `SELECT vs.*, vd.date as day_date, vd.title as day_title, vd.notes as day_notes,
              vd.arrival_time as day_arrival_time, vd.location as day_location, vd.status as day_status
       FROM volunteer_signups vs
       JOIN volunteer_days vd ON vd.id = vs.day_id
       WHERE vs.participant_id = ?
       ORDER BY vd.date ASC`
    )
    .bind(participantId)
    .all<VolunteerSignupWithDay>();
  return res.results || [];
}

export async function updateVolunteerSignup(
  id: number,
  data: { role?: string; is_group?: boolean; group_name?: string | null; headcount?: number; status?: "active" | "cancelled"; notes?: string | null }
): Promise<VolunteerSignup> {
  const db = await getDB();
  const sets: string[] = [];
  const values: (string | number | null)[] = [];
  if (data.role !== undefined) { sets.push("role = ?"); values.push(data.role); }
  if (data.is_group !== undefined) { sets.push("is_group = ?"); values.push(data.is_group ? 1 : 0); }
  if (data.group_name !== undefined) { sets.push("group_name = ?"); values.push(data.group_name); }
  if (data.headcount !== undefined) { sets.push("headcount = ?"); values.push(data.headcount); }
  if (data.status !== undefined) { sets.push("status = ?"); values.push(data.status); }
  if (data.notes !== undefined) { sets.push("notes = ?"); values.push(data.notes); }
  if (sets.length === 0) {
    const existing = await db.prepare("SELECT * FROM volunteer_signups WHERE id = ?").bind(id).first<VolunteerSignup>();
    if (!existing) throw new Error("Volunteer signup not found");
    return existing;
  }
  sets.push("updated_at = datetime('now')");
  values.push(id);
  const result = await db
    .prepare(`UPDATE volunteer_signups SET ${sets.join(", ")} WHERE id = ? RETURNING *`)
    .bind(...values)
    .first<VolunteerSignup>();
  if (!result) throw new Error("Volunteer signup not found");
  return result;
}

export async function cancelVolunteerSignup(id: number): Promise<void> {
  const db = await getDB();
  await db.prepare("UPDATE volunteer_signups SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").bind(id).run();
}
