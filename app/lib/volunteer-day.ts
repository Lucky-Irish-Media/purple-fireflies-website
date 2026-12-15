export function formatArrivalTime(time: string | null | undefined): string | null {
  if (!time) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return time;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time;
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
}

export function formatArrivalDetails(day: {
  arrival_time?: string | null;
  location?: string | null;
}): string | null {
  const time = formatArrivalTime(day.arrival_time);
  const location = day.location?.trim();
  const parts = [time ? `Arrival time: ${time}` : null, location ? `Location: ${location}` : null].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}
