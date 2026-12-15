"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { VolunteerDay } from "@/app/lib/definitions";
import { formatArrivalDetails } from "@/app/lib/volunteer-day";
import VolunteerDaysCalendarModal from "@/components/VolunteerDaysCalendarModal";
import {
  createVolunteerDayAction,
  updateVolunteerDayAction,
  closeVolunteerDayAction,
  reopenVolunteerDayAction,
  deleteVolunteerDayAction,
} from "@/app/actions/volunteer-meals";

export default function VolunteerDaysTable({
  days,
  slotUsage,
}: {
  days: VolunteerDay[];
  slotUsage: Record<number, Record<string, number>>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<{ message: string; success: boolean } | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(days[0]?.date ?? null);
  const [editing, setEditing] = useState(false);

  const selectedDay = days.find((d) => d.date === selectedDate) || null;

  function run(fd: FormData, action: (f: FormData) => Promise<{ success: boolean; message: string }>) {
    startTransition(async () => {
      const res = await action(fd);
      setStatus(res);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {status && <p className={`text-sm ${status.success ? "text-green-600" : "text-red-500"}`}>{status.message}</p>}

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">Add volunteer day</h2>
        <form
          action={(fd) => run(fd, createVolunteerDayAction)}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-primary/10 rounded-lg p-4"
        >
          <input name="date" type="date" aria-label="Date" required className="rounded border border-primary/10 bg-background px-2 py-1 text-sm" />
          <input name="arrival_time" type="time" aria-label="Arrival time" required className="rounded border border-primary/10 bg-background px-2 py-1 text-sm" />
          <input name="location" placeholder="Location / address" aria-label="Location" required className="sm:col-span-2 rounded border border-primary/10 bg-background px-2 py-1 text-sm" />
          <input name="title" placeholder="Title (optional)" aria-label="Title" className="rounded border border-primary/10 bg-background px-2 py-1 text-sm" />
          <input name="notes" placeholder="Notes (optional)" aria-label="Notes" className="rounded border border-primary/10 bg-background px-2 py-1 text-sm" />
          <button type="submit" disabled={pending} className="sm:col-span-2 rounded-lg bg-primary text-white px-4 py-2 text-sm font-medium disabled:opacity-50">
            Add Day
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Volunteer days</h2>
          <p className="text-sm text-text-secondary">Select a day to manage it.</p>
        </div>
        {days.length === 0 ? (
          <p className="text-sm text-text-secondary">No volunteer days have been added yet.</p>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {days.map((day) => {
              const slots = slotUsage[day.id] || { cooking: 0, cleaning: 0, packing: 0 };
              const isSelected = day.date === selectedDate;
              return (
                <li key={day.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(day.date);
                      setEditing(false);
                    }}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-primary/10 hover:bg-primary/5"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {new Date(day.date + "T00:00:00").toLocaleDateString("en-US", {
                          weekday: "long",
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          day.status === "open"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {day.status}
                      </span>
                    </div>
                    {day.title && <p className="mt-1 text-xs text-foreground">{day.title}</p>}
                    {formatArrivalDetails(day) && (
                      <p className="mt-1 text-xs text-text-secondary">{formatArrivalDetails(day)}</p>
                    )}
                    {day.notes && <p className="mt-1 text-xs text-text-secondary">{day.notes}</p>}
                    <p className="mt-1 text-xs text-text-secondary">
                      Cook {Math.max(0, 5 - (slots.cooking || 0))} / Clean {Math.max(0, 5 - (slots.cleaning || 0))} / Pack {Math.max(0, 5 - (slots.packing || 0))} remaining
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <VolunteerDaysCalendarModal
        days={days}
        slotUsage={slotUsage}
        selectedDate={selectedDate}
        onSelect={setSelectedDate}
        buttonLabel="Show Calendar"
      />

      {selectedDay && (
        <section className="border border-primary/10 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-medium text-foreground">
                {new Date(selectedDay.date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
              </p>
              <p className="text-xs text-text-secondary">
                Status: {selectedDay.status}
                {selectedDay.title ? ` · ${selectedDay.title}` : ""}
              </p>
              {formatArrivalDetails(selectedDay) && (
                <p className="text-xs text-text-secondary">{formatArrivalDetails(selectedDay)}</p>
              )}
              {selectedDay.notes && <p className="text-xs text-text-secondary">{selectedDay.notes}</p>}
            </div>
            <div className="flex gap-2 flex-wrap">
              {selectedDay.status === "open" ? (
                <form action={(fd) => run(fd, closeVolunteerDayAction)}>
                  <input type="hidden" name="id" value={selectedDay.id} />
                  <button type="submit" disabled={pending} className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium">Close</button>
                </form>
              ) : (
                <form action={(fd) => run(fd, reopenVolunteerDayAction)}>
                  <input type="hidden" name="id" value={selectedDay.id} />
                  <button type="submit" disabled={pending} className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium">Reopen</button>
                </form>
              )}
              <button
                onClick={() => setEditing((v) => !v)}
                className="rounded-lg border border-primary/10 px-3 py-1.5 text-xs font-medium"
              >
                Edit
              </button>
              <form action={(fd) => run(fd, deleteVolunteerDayAction)}>
                <input type="hidden" name="id" value={selectedDay.id} />
                <button type="submit" disabled={pending} className="rounded-lg border border-red-200 text-red-600 px-3 py-1.5 text-xs font-medium">
                  Delete
                </button>
              </form>
            </div>
          </div>

          {editing && (
            <form
              action={(fd) => run(fd, updateVolunteerDayAction)}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-primary/10 pt-3"
            >
              <input type="hidden" name="id" value={selectedDay.id} />
              <input name="date" type="date" aria-label="Date" defaultValue={selectedDay.date} required className="rounded border border-primary/10 bg-background px-2 py-1 text-sm" />
              <input name="arrival_time" type="time" aria-label="Arrival time" defaultValue={selectedDay.arrival_time || ""} required className="rounded border border-primary/10 bg-background px-2 py-1 text-sm" />
              <input name="location" aria-label="Location" defaultValue={selectedDay.location || ""} placeholder="Location / address" required className="sm:col-span-2 rounded border border-primary/10 bg-background px-2 py-1 text-sm" />
              <input name="title" aria-label="Title" defaultValue={selectedDay.title || ""} placeholder="Title" className="rounded border border-primary/10 bg-background px-2 py-1 text-sm" />
              <input name="notes" aria-label="Notes" defaultValue={selectedDay.notes || ""} placeholder="Notes" className="rounded border border-primary/10 bg-background px-2 py-1 text-sm" />
              <select name="status" aria-label="Status" defaultValue={selectedDay.status} className="rounded border border-primary/10 bg-background px-2 py-1 text-sm">
                <option value="open">open</option>
                <option value="closed">closed</option>
              </select>
              <button type="submit" disabled={pending} className="sm:col-span-2 rounded-lg bg-primary text-white px-4 py-2 text-sm font-medium disabled:opacity-50">
                Save
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
