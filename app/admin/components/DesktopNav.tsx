"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navLinks = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/programs/meal-delivery", label: "Meal Delivery" },
  { href: "/admin/programs/legal-observers", label: "Legal Observers" },
  { href: "/admin/programs/community-pets", label: "Community Pets" },
  { href: "/admin/programs/winter-food-drive", label: "Winter Food Drive" },
  { href: "/admin/events", label: "Events" },
  { href: "/admin/news", label: "News" },
  { href: "/admin/newsletters", label: "Newsletters" },
  { href: "/admin/volunteer-interests", label: "Volunteer Interests" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/users", label: "Users" },
];

export function DesktopNav({ role }: { role?: string }) {
  const pathname = usePathname();

  let visibleLinks = navLinks;
  if (role === "meal_coordinator") {
    visibleLinks = navLinks.filter((link) => link.href === "/admin/programs/meal-delivery");
  } else if (role === "content_editor") {
    visibleLinks = navLinks.filter(
      (link) => link.href === "/admin/events" || link.href === "/admin/news" || link.href === "/admin/newsletters",
    );
  } else if (role === "reports_viewer") {
    visibleLinks = navLinks.filter((link) => link.href === "/admin/reports");
  } else if (role === "pet_coordinator") {
    visibleLinks = navLinks.filter((link) => link.href === "/admin/programs/community-pets");
  } else if (role === "winter_meals_coordinator") {
    visibleLinks = navLinks.filter((link) => link.href === "/admin/programs/winter-food-drive");
  }

  return (
    <nav className="hidden sm:flex items-center gap-1 px-4 sm:px-6 lg:px-8 py-2 bg-card border-b border-primary/10">
      {visibleLinks.map((link, i) => {
        const isActive = pathname === link.href || (link.href !== "/admin" && pathname.startsWith(link.href + "/"));
        return (
          <span key={link.href} className="flex items-center gap-1">
            {i > 0 && <span className="text-text-secondary text-xs mx-1">|</span>}
            <Link
              href={link.href}
              className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
                isActive
                  ? "bg-primary text-white font-semibold"
                  : "text-foreground font-medium hover:bg-primary/10"
              }`}
            >
              {link.label}
            </Link>
          </span>
        );
      })}
    </nav>
  );
}
