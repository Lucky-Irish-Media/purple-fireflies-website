import "server-only";

import { cache } from "react";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const PROGRAM_SLUGS = [
  "meal-delivery",
  "legal-observers",
  "community-pets",
  "winter-food-drive",
] as const;

export type ProgramSlug = (typeof PROGRAM_SLUGS)[number];
export type ProgramStatus = "active" | "archived";
export type ProgramType = "long-term" | "seasonal";

export interface ProgramDefinition {
  slug: ProgramSlug;
  /** Label used in the admin nav and admin tables. */
  adminLabel: string;
  /** Label used on the public site. */
  publicLabel: string;
  type: ProgramType;
  typeLabel: string;
  icon: string;
  /** Public landing page route. */
  href: string;
  /** Admin program page route. */
  adminHref: string;
  /** Description shown on the public /programs cards. */
  publicDescription: string;
  /** Shorter description shown on the home page cards. */
  homeDescription: string;
  /** CTA label on the home page card. */
  homeCta: string;
}

export interface ProgramWithStatus extends ProgramDefinition {
  status: ProgramStatus;
  archivedAt: string | null;
}

export interface ProgramNavItem {
  slug: ProgramSlug;
  label: string;
  href: string;
  status: ProgramStatus;
}

export const PROGRAMS: readonly ProgramDefinition[] = [
  {
    slug: "meal-delivery",
    adminLabel: "Meal Delivery",
    publicLabel: "Meal Delivery",
    type: "long-term",
    typeLabel: "Long-term",
    icon: "🍲",
    href: "/programs/meal-delivery",
    adminHref: "/admin/programs/meal-delivery",
    publicDescription:
      "Hot, nutritious meals delivered to neighbors in need every week. Our volunteers pick up meals from local organizations and deliver them directly to those who can't get to town.",
    homeDescription: "Hot, nutritious meals delivered to neighbors in need every week.",
    homeCta: "Sign up",
  },
  {
    slug: "legal-observers",
    adminLabel: "Legal Observers",
    publicLabel: "Legal Observers",
    type: "long-term",
    typeLabel: "Long-term",
    icon: "👁️",
    href: "/programs/legal-observers",
    adminHref: "/admin/programs/legal-observers",
    publicDescription:
      "Trained volunteers who document government conduct at protests and support First Amendment activity. Join the legal support network.",
    homeDescription: "Trained volunteers documenting government conduct at protests.",
    homeCta: "Learn more",
  },
  {
    slug: "community-pets",
    adminLabel: "Community Pets",
    publicLabel: "Sponsor a Pet Program",
    type: "long-term",
    typeLabel: "Long-term",
    icon: "🐾",
    href: "/programs/sponsor-a-pet",
    adminHref: "/admin/programs/community-pets",
    publicDescription:
      "Help Athens County neighbors keep their pets. Money is paid through agreements with vets in the area, and food is purchased by Purple Fireflies and distributed to the pets that are sponsored.",
    homeDescription: "Help neighbors keep their pets by covering vet and supply costs.",
    homeCta: "Learn more",
  },
  {
    slug: "winter-food-drive",
    adminLabel: "Winter Food Drive",
    publicLabel: "Winter Food Drive",
    type: "seasonal",
    typeLabel: "Seasonal",
    icon: "🥫",
    href: "/programs/winter-food-drive",
    adminHref: "/admin/programs/winter-food-drive",
    publicDescription:
      "Partnering with Love Light Movement to collect pantry items for the season. View the donation list and pledge items to help stock the pantry.",
    homeDescription:
      "Partnering with Love Light Movement to collect pantry items for the season.",
    homeCta: "Learn more",
  },
];

const ROLE_PROGRAM_ACCESS: Record<string, ProgramSlug[]> = {
  meal_coordinator: ["meal-delivery"],
  pet_coordinator: ["community-pets"],
  winter_meals_coordinator: ["winter-food-drive"],
};

export const ARCHIVED_PROGRAM_MESSAGE =
  "This program has ended and is no longer accepting submissions.";

export function getProgramDefinition(slug: ProgramSlug): ProgramDefinition {
  const program = PROGRAMS.find((entry) => entry.slug === slug);
  if (!program) {
    throw new Error(`Unknown program slug: ${slug}`);
  }
  return program;
}

export function canRoleAccessProgram(role: string, slug: ProgramSlug): boolean {
  if (role === "admin") return true;
  return ROLE_PROGRAM_ACCESS[role]?.includes(slug) ?? false;
}

export function filterProgramsForRole(
  programs: ProgramDefinition[],
  role: string,
): ProgramDefinition[] {
  return programs.filter((program) => canRoleAccessProgram(role, program.slug));
}

async function getDB(): Promise<D1Database> {
  const { env } = await getCloudflareContext({ async: true });
  return env.purple_fireflies_db;
}

interface ProgramRow {
  slug: string;
  status: string;
  archived_at: string | null;
}

const loadProgramRows = cache(async (): Promise<Map<string, ProgramRow>> => {
  try {
    const db = await getDB();
    const { results } = await db
      .prepare("SELECT slug, status, archived_at FROM programs")
      .all<ProgramRow>();
    return new Map((results ?? []).map((row) => [row.slug, row]));
  } catch (error) {
    // Keep the public site working if the code deploys before the 0057
    // migration is applied. Programs default to active until the table exists.
    console.error("Failed to load program statuses, defaulting to active:", error);
    return new Map();
  }
});

export async function getProgramsWithStatus(): Promise<ProgramWithStatus[]> {
  const rows = await loadProgramRows();
  return PROGRAMS.map((program) => {
    const row = rows.get(program.slug);
    const status: ProgramStatus = row?.status === "archived" ? "archived" : "active";
    return {
      ...program,
      status,
      archivedAt: status === "archived" ? row?.archived_at ?? null : null,
    };
  });
}

export async function getActivePrograms(): Promise<ProgramWithStatus[]> {
  return (await getProgramsWithStatus()).filter((program) => program.status === "active");
}

export async function getArchivedPrograms(): Promise<ProgramWithStatus[]> {
  return (await getProgramsWithStatus()).filter((program) => program.status === "archived");
}

export async function getProgramWithStatus(slug: ProgramSlug): Promise<ProgramWithStatus> {
  const programs = await getProgramsWithStatus();
  const program = programs.find((entry) => entry.slug === slug);
  if (!program) {
    throw new Error(`Unknown program slug: ${slug}`);
  }
  return program;
}

export async function getProgramStatus(slug: ProgramSlug): Promise<ProgramStatus> {
  const rows = await loadProgramRows();
  return rows.get(slug)?.status === "archived" ? "archived" : "active";
}

export async function isProgramActive(slug: ProgramSlug): Promise<boolean> {
  return (await getProgramStatus(slug)) === "active";
}

export async function setProgramStatus(
  slug: ProgramSlug,
  status: ProgramStatus,
): Promise<void> {
  const db = await getDB();
  await db
    .prepare(
      `INSERT INTO programs (slug, status, archived_at, updated_at)
       VALUES (?, ?, CASE WHEN ? = 'archived' THEN datetime('now') ELSE NULL END, datetime('now'))
       ON CONFLICT(slug) DO UPDATE SET
         status = excluded.status,
         archived_at = excluded.archived_at,
         updated_at = datetime('now')`,
    )
    .bind(slug, status, status)
    .run();
}
