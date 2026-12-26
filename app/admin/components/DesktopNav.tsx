"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { ProgramNavItem } from "@/app/lib/programs";
import {
  ADMIN_DESKTOP_LINKS,
  filterAdminLinksForRole,
  splitPrograms,
} from "./nav-utils";

export function DesktopNav({
  role,
  programs,
  showAllPrograms,
}: {
  role?: string;
  programs: ProgramNavItem[];
  showAllPrograms: boolean;
}) {
  const pathname = usePathname();
  const [programsOpen, setProgramsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProgramsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const visibleLinks = filterAdminLinksForRole(ADMIN_DESKTOP_LINKS, role);
  const { active: activePrograms, archived: archivedPrograms } = splitPrograms(programs);
  const showPrograms = showAllPrograms || programs.length > 0;
  const isProgramsActive = pathname === "/admin/programs" || pathname.startsWith("/admin/programs/");

  type NavItem =
    | { type: "link"; href: string; label: string }
    | { type: "programs" };

  const items: NavItem[] = [];
  if (visibleLinks.some((link) => link.href === "/admin")) {
    items.push({ type: "link", href: "/admin", label: "Dashboard" });
  }
  if (showPrograms) {
    items.push({ type: "programs" });
  }
  for (const link of visibleLinks) {
    if (link.href === "/admin") continue;
    items.push({ type: "link", href: link.href, label: link.label });
  }

  const dropdownItemClass = (href: string, exact = false) => {
    const isActive = exact
      ? pathname === href
      : pathname === href || pathname.startsWith(href + "/");
    return `block rounded-md px-3 py-1.5 text-sm transition-colors ${
      isActive
        ? "bg-primary text-white font-semibold"
        : "text-foreground font-medium hover:bg-primary/10"
    }`;
  };

  return (
    <nav className="hidden sm:flex flex-wrap items-center gap-1 px-4 sm:px-6 lg:px-8 py-2 bg-card border-b border-primary/10">
      {items.map((item, i) => (
        <span key={item.type === "programs" ? "programs" : item.href} className="flex items-center gap-1">
          {i > 0 && <span className="text-text-secondary text-xs mx-1">|</span>}
          {item.type === "link" ? (
            <Link
              href={item.href}
              className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
                (pathname === item.href ||
                  (item.href !== "/admin" && pathname.startsWith(item.href + "/")))
                  ? "bg-primary text-white font-semibold"
                  : "text-foreground font-medium hover:bg-primary/10"
              }`}
            >
              {item.label}
            </Link>
          ) : (
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setProgramsOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={programsOpen}
                className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                  isProgramsActive
                    ? "bg-primary text-white font-semibold"
                    : "text-foreground font-medium hover:bg-primary/10"
                }`}
              >
                Programs
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {programsOpen && (
                <div className="absolute left-0 top-full z-50 pt-1">
                  <div
                    role="menu"
                    className="min-w-56 rounded-lg border border-primary/10 bg-card py-1 shadow-lg"
                  >
                    {showAllPrograms && (
                      <>
                        <Link
                          href="/admin/programs"
                          role="menuitem"
                          onClick={() => setProgramsOpen(false)}
                          className={dropdownItemClass("/admin/programs", true)}
                        >
                          All Programs
                        </Link>
                        <div className="my-1 border-t border-primary/10" />
                      </>
                    )}
                    {activePrograms.length > 0 && (
                      <>
                        <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-text-secondary">
                          Active
                        </div>
                        {activePrograms.map((program) => (
                          <Link
                            key={program.slug}
                            href={program.href}
                            role="menuitem"
                            onClick={() => setProgramsOpen(false)}
                            className={dropdownItemClass(program.href)}
                          >
                            {program.label}
                          </Link>
                        ))}
                      </>
                    )}
                    {archivedPrograms.length > 0 && (
                      <>
                        <div className="mt-1 border-t border-primary/10" />
                        <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-text-secondary">
                          Archived
                        </div>
                        {archivedPrograms.map((program) => (
                          <Link
                            key={program.slug}
                            href={program.href}
                            role="menuitem"
                            onClick={() => setProgramsOpen(false)}
                            className={`${dropdownItemClass(program.href)} text-text-secondary`}
                          >
                            {program.label}
                          </Link>
                        ))}
                      </>
                    )}
                    {activePrograms.length === 0 && archivedPrograms.length === 0 && (
                      <p className="px-3 py-2 text-sm text-text-secondary">No programs</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </span>
      ))}
    </nav>
  );
}
