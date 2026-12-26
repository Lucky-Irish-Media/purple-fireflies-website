"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import type { ProgramNavItem } from "@/app/lib/programs";
import {
  ADMIN_DESKTOP_LINKS,
  ADMIN_MOBILE_SECTIONS,
  filterAdminLinksForRole,
  splitPrograms,
} from "./nav-utils";

export function MobileSidebar({
  role,
  programs,
  showAllPrograms,
}: {
  role?: string;
  programs: ProgramNavItem[];
  showAllPrograms: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [programsOpen, setProgramsOpen] = useState(true);
  const pathname = usePathname();
  const isRestricted = Boolean(role && role !== "admin");
  const visibleLinks = filterAdminLinksForRole(ADMIN_DESKTOP_LINKS, role);
  const { active: activePrograms, archived: archivedPrograms } = splitPrograms(programs);
  const showPrograms = showAllPrograms || programs.length > 0;

  function renderProgramGroup() {
    if (!showPrograms) return null;
    const itemClass = (href: string, exact = false) => {
      const isActive = exact
        ? pathname === href
        : pathname === href || pathname.startsWith(href + "/");
      return `block rounded-lg px-3 py-2 text-sm transition-colors ${
        isActive
          ? "bg-primary text-white font-semibold"
          : "font-medium text-foreground hover:bg-primary/10"
      }`;
    };
    return (
      <div>
        <button
          type="button"
          onClick={() => setProgramsOpen((open) => !open)}
          aria-expanded={programsOpen}
          className="mt-4 mb-1 flex w-full items-center justify-between px-3 text-xs font-semibold uppercase tracking-wider text-text-secondary"
        >
          <span>Programs</span>
          <svg
            className={`h-3.5 w-3.5 transition-transform ${programsOpen ? "rotate-180" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        {programsOpen && (
          <div className="space-y-1 border-l border-primary/10 pl-2">
            {showAllPrograms && (
              <Link
                href="/admin/programs"
                onClick={() => setOpen(false)}
                className={itemClass("/admin/programs", true)}
              >
                All Programs
              </Link>
            )}
            {activePrograms.length > 0 && (
              <>
                <div className="px-3 pt-1 text-[10px] font-semibold uppercase tracking-wider text-text-secondary">
                  Active
                </div>
                {activePrograms.map((program) => (
                  <Link
                    key={program.slug}
                    href={program.href}
                    onClick={() => setOpen(false)}
                    className={itemClass(program.href)}
                  >
                    {program.label}
                  </Link>
                ))}
              </>
            )}
            {archivedPrograms.length > 0 && (
              <>
                <div className="mt-2 px-3 pt-1 text-[10px] font-semibold uppercase tracking-wider text-text-secondary">
                  Archived
                </div>
                {archivedPrograms.map((program) => (
                  <Link
                    key={program.slug}
                    href={program.href}
                    onClick={() => setOpen(false)}
                    className={`${itemClass(program.href)} text-text-secondary`}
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
        )}
      </div>
    );
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="sm:hidden rounded-lg p-1.5 text-white/70 hover:text-white hover:bg-white/10 transition-colors"
        aria-label="Open navigation menu"
      >
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 sm:hidden"
          onClick={() => setOpen(false)}
        >
          <div className="absolute inset-0 bg-black/50" />

          <div
            className="absolute left-0 top-0 bottom-0 w-64 bg-card border-r border-primary/10 shadow-xl p-4 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold text-foreground">Navigation</span>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-text-secondary hover:text-foreground hover:bg-primary/5 transition-colors"
                aria-label="Close navigation menu"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <nav className="flex flex-col gap-1">
              {isRestricted ? (
                <>
                  {renderProgramGroup()}
                  {visibleLinks.map((link) => {
                    const isActive =
                      pathname === link.href ||
                      (link.href !== "/admin" && pathname.startsWith(link.href + "/"));
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setOpen(false)}
                        className={`rounded-lg px-3 py-2 text-sm transition-colors ${
                          isActive
                            ? "bg-primary text-white font-semibold"
                            : "font-medium text-foreground hover:bg-primary/10"
                        }`}
                      >
                        {link.label}
                      </Link>
                    );
                  })}
                </>
              ) : (
                <>
                  <Link
                    href="/admin"
                    onClick={() => setOpen(false)}
                    className={`rounded-lg px-3 py-2 text-sm transition-colors ${
                      pathname === "/admin"
                        ? "bg-primary text-white font-semibold"
                        : "font-medium text-foreground hover:bg-primary/10"
                    }`}
                  >
                    Dashboard
                  </Link>
                  {renderProgramGroup()}
                  {ADMIN_MOBILE_SECTIONS.map((section) => (
                    <div key={section.heading}>
                      <span className="mt-4 mb-1 block px-3 text-xs font-semibold uppercase tracking-wider text-text-secondary">
                        {section.heading}
                      </span>
                      {section.links.map((link) => {
                        const isActive =
                          pathname === link.href ||
                          (link.href !== "/admin" && pathname.startsWith(link.href + "/"));
                        return (
                          <Link
                            key={link.href}
                            href={link.href}
                            onClick={() => setOpen(false)}
                            className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                              isActive
                                ? "bg-primary text-white font-semibold"
                                : "font-medium text-foreground hover:bg-primary/10"
                            }`}
                          >
                            {link.label}
                          </Link>
                        );
                      })}
                    </div>
                  ))}
                </>
              )}
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
