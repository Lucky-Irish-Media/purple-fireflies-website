import type { ProgramNavItem } from "@/app/lib/programs";

export const ADMIN_DESKTOP_LINKS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/events", label: "Events" },
  { href: "/admin/news", label: "News" },
  { href: "/admin/newsletters", label: "Newsletters" },
  { href: "/admin/volunteer-interests", label: "Volunteer Interests" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/users", label: "Users" },
];

export const ADMIN_MOBILE_SECTIONS = [
  {
    heading: "Community",
    links: [
      { href: "/admin/events", label: "Events" },
      { href: "/admin/news", label: "News" },
      { href: "/admin/newsletters", label: "Newsletters" },
      { href: "/admin/volunteer-interests", label: "Volunteer Interests" },
    ],
  },
  {
    heading: "Reports",
    links: [{ href: "/admin/reports", label: "Meal Delivery Reports" }],
  },
  {
    heading: "Administration",
    links: [{ href: "/admin/users", label: "Users" }],
  },
];

export function filterAdminLinksForRole<T extends { href: string }>(
  links: T[],
  role?: string,
): T[] {
  if (!role || role === "admin") return links;
  if (role === "content_editor") {
    return links.filter((link) =>
      ["/admin/events", "/admin/news", "/admin/newsletters"].includes(link.href),
    );
  }
  if (role === "reports_viewer") {
    return links.filter((link) => link.href === "/admin/reports");
  }
  if (
    role === "meal_coordinator" ||
    role === "pet_coordinator" ||
    role === "winter_meals_coordinator"
  ) {
    return [];
  }
  return links;
}

export function splitPrograms(programs: ProgramNavItem[]) {
  return {
    active: programs.filter((program) => program.status === "active"),
    archived: programs.filter((program) => program.status === "archived"),
  };
}
