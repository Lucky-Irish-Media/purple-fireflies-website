import type { ReactNode } from "react";

export function formatDate(isoDate: string): string {
  if (!isoDate) return "—";
  const [year, month, day] = isoDate.split("-");
  return `${month}/${day}/${year}`;
}

export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11 && digits.startsWith("1")) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return phone;
}

export function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function deliveryDateFilterFn(row: any, columnId: string, value: string): boolean {
  if (!value) return true;
  const date = row.getValue(columnId);
  if (ISO_DATE_RE.test(value)) return date === value;
  const today = todayLocal();
  switch (value) {
    case "future":
      return date >= today;
    case "past":
      return date < today;
    case "today":
      return date === today;
    case "thisWeek": {
      const now = new Date();
      const day = now.getDay();
      const diffToMonday = day === 0 ? -6 : 1 - day;
      const monday = new Date(now);
      monday.setDate(now.getDate() + diffToMonday);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      const mondayStr = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
      const sundayStr = `${sunday.getFullYear()}-${String(sunday.getMonth() + 1).padStart(2, "0")}-${String(sunday.getDate()).padStart(2, "0")}`;
      return date >= mondayStr && date <= sundayStr;
    }
    case "nextWeek": {
      const now = new Date();
      const day = now.getDay();
      const diffToMonday = day === 0 ? 1 : 8 - day;
      const monday = new Date(now);
      monday.setDate(now.getDate() + diffToMonday);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      const mondayStr = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
      const sundayStr = `${sunday.getFullYear()}-${String(sunday.getMonth() + 1).padStart(2, "0")}-${String(sunday.getDate()).padStart(2, "0")}`;
      return date >= mondayStr && date <= sundayStr;
    }
    default:
      return true;
  }
}

export function formatDateTime(isoDate: string): string {
  return new Date(isoDate).toLocaleString();
}

export function formatDateOnly(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString();
}

export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

const ANIMAL_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  accepting: "Accepting",
  funded: "Funded",
  closed: "Closed",
};

export function getAnimalStatusBadge(status: string) {
  const styles: Record<string, string> = {
    draft: "bg-gray-100 text-gray-800",
    accepting: "bg-green-100 text-green-800",
    funded: "bg-blue-100 text-blue-800",
    closed: "bg-gray-100 text-gray-600",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[status] || "bg-gray-100 text-gray-800"}`}
    >
      {ANIMAL_STATUS_LABELS[status] || status}
    </span>
  );
}

const SPONSORSHIP_STATUS_LABELS: Record<string, string> = {
  succeeded: "Succeeded",
  refunded: "Refunded",
  failed: "Failed",
};

export function getSponsorshipStatusBadge(status: string) {
  const styles: Record<string, string> = {
    succeeded: "bg-green-100 text-green-800",
    refunded: "bg-amber-100 text-amber-800",
    failed: "bg-red-100 text-red-800",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[status] || "bg-gray-100 text-gray-800"}`}
    >
      {SPONSORSHIP_STATUS_LABELS[status] || status}
    </span>
  );
}

export function getSignalBadge(signal: string) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
        signal === "yes"
          ? "bg-green-100 text-green-800"
          : signal === "willing"
          ? "bg-yellow-100 text-yellow-800"
          : "bg-gray-100 text-gray-800"
      }`}
    >
      {signal}
    </span>
  );
}

export function getMealTypeBadge(mealType: string) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        mealType === "vegan"
          ? "bg-green-100 text-green-800"
          : mealType === "regular + vegan"
          ? "bg-purple-100 text-purple-800"
          : "bg-blue-100 text-blue-800"
      }`}
    >
      {mealType}
    </span>
  );
}

export function getMealTypeLabel(
  regular_quantity: number,
  vegan_quantity: number
): string {
  if (regular_quantity > 0 && vegan_quantity > 0) return "regular + vegan";
  if (vegan_quantity > 0) return "vegan";
  return "regular";
}

export function getRoleBadge(role: string) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        role === "admin"
          ? "bg-purple-100 text-purple-800"
          : role === "volunteer"
          ? "bg-green-100 text-green-800"
          : role === "meal_coordinator"
          ? "bg-orange-100 text-orange-800"
          : role === "content_editor"
          ? "bg-indigo-100 text-indigo-800"
          : role === "reports_viewer"
          ? "bg-teal-100 text-teal-800"
          : role === "pet_coordinator"
          ? "bg-pink-100 text-pink-800"
          : role === "winter_meals_coordinator"
          ? "bg-cyan-100 text-cyan-800"
          : "bg-blue-100 text-blue-800"
      }`}
    >
      {role}
    </span>
  );
}

export function getStatusBadge(status: string) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        status === "active"
          ? "bg-green-100 text-green-800"
          : "bg-amber-100 text-amber-800"
      }`}
    >
      {status}
    </span>
  );
}

export function getProgramStatusBadge(status: string) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        status === "active"
          ? "bg-green-100 text-green-800"
          : "bg-gray-100 text-gray-700"
      }`}
    >
      {status === "active" ? "Active" : "Archived"}
    </span>
  );
}

export function getDriverStatusBadge(status: string) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
        status === "active"
          ? "bg-green-100 text-green-800"
          : "bg-gray-100 text-gray-800"
      }`}
    >
      {status === "active" ? "Active" : "Inactive"}
    </span>
  );
}

export function getLiabilityBadge(liability: number) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        liability
          ? "bg-green-100 text-green-800"
          : "bg-red-100 text-red-800"
      }`}
    >
      {liability ? "Signed" : "Not Signed"}
    </span>
  );
}

export function getDeliveryDayBadge(day: string) {
  return (
    <span className="capitalize text-text-secondary">{day}</span>
  );
}

export function getContactMethodBadge(method: string) {
  return (
    <span className="capitalize text-text-secondary">{method}</span>
  );
}

export function getDeliveryStatusBadge(status: string) {
  const styles: Record<string, string> = {
    active: "bg-green-100 text-green-800",
    out_of_range: "bg-red-100 text-red-800",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${styles[status] || "bg-gray-100 text-gray-800"}`}>
      {status === "out_of_range" ? "Out of Range" : status}
    </span>
  );
}

export function getMealKindBadge(mealKind: string | null | undefined) {
  if (mealKind !== "frozen") return null;
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
      Frozen
    </span>
  );
}

export function getMealCountBadge(label: string, quantity: number, color: "teal" | "green" | "indigo") {
  const styles = {
    teal: "bg-teal-100 text-teal-800",
    green: "bg-green-100 text-green-800",
    indigo: "bg-indigo-100 text-indigo-800",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[color]}`}>
      {label} {quantity}
    </span>
  );
}

export function getMealQuantityBadges(
  mealKind: string | null | undefined,
  regularQuantity: number,
  veganQuantity: number
) {
  if (mealKind === "frozen") {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {getMealCountBadge("Frozen", regularQuantity, "indigo")}
      </div>
    );
  }
  const badges: ReactNode[] = [];
  if (regularQuantity > 0) badges.push(getMealCountBadge("Regular", regularQuantity, "teal"));
  if (veganQuantity > 0) badges.push(getMealCountBadge("Vegan / GF", veganQuantity, "green"));
  if (badges.length === 0) return <span className="text-foreground font-medium">—</span>;
  return <div className="flex flex-wrap items-center gap-1.5">{badges}</div>;
}

export function getFrozenRequestStatusBadge(status: string) {
  const styles: Record<string, string> = {
    pending: "bg-yellow-100 text-yellow-800",
    scheduled: "bg-green-100 text-green-800",
    cancelled: "bg-gray-100 text-gray-600",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${styles[status] || "bg-gray-100 text-gray-800"}`}>
      {status}
    </span>
  );
}

export function getBlackoutBadge() {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
      Blackout
    </span>
  );
}

export function getWaitlistStatusBadge(status: string) {
  const styles: Record<string, string> = {
    waiting: "bg-yellow-100 text-yellow-800",
    notified: "bg-blue-100 text-blue-800",
    converted: "bg-green-100 text-green-800",
    expired: "bg-gray-100 text-gray-800",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${styles[status] || "bg-gray-100 text-gray-800"}`}>
      {status}
    </span>
  );
}

export function getVolunteerInterestStatusBadge(status: string) {
  const styles: Record<string, string> = {
    new: "bg-yellow-100 text-yellow-800",
    contacted: "bg-blue-100 text-blue-800",
    matched: "bg-green-100 text-green-800",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${styles[status] || "bg-gray-100 text-gray-800"}`}>
      {status}
    </span>
  );
}

export function getDeliveryDateStatusBadge(closed: boolean) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        closed ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"
      }`}
    >
      {closed ? "Closed" : "Open"}
    </span>
  );
}

export function getRequestStatusBadge(status: string) {
  const styles: Record<string, string> = {
    pending: "bg-gray-100 text-gray-800",
    working: "bg-yellow-100 text-yellow-800",
    fulfilled: "bg-green-100 text-green-800",
    partial: "bg-blue-100 text-blue-800",
    unable: "bg-red-100 text-red-800",
    cancelled: "bg-gray-100 text-gray-600",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${styles[status] || "bg-gray-100 text-gray-800"}`}>
      {status}
    </span>
  );
}

export function DeliveryDateFilter({ column }: { column: any }) {
  const value = (column.getFilterValue() as string | undefined) ?? "";
  const exactDate = ISO_DATE_RE.test(value) ? value : "";
  return (
    <div className="w-full space-y-1">
      <input
        type="date"
        aria-label="Exact delivery date"
        value={exactDate}
        onChange={(e) => {
          e.stopPropagation();
          column.setFilterValue(e.target.value || undefined);
        }}
        className="w-full rounded border border-primary/10 bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
      />
      <select
        aria-label="Delivery date preset"
        value={exactDate ? "" : value}
        onChange={(e) => {
          e.stopPropagation();
          column.setFilterValue(e.target.value || undefined);
        }}
        className="w-full rounded border border-primary/10 bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
      >
        <option value="">All dates</option>
        <option value="today">Today</option>
        <option value="thisWeek">This Week</option>
        <option value="nextWeek">Next Week</option>
        <option value="future">Future Dates Only</option>
        <option value="past">Past Dates Only</option>
      </select>
      {value ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            column.setFilterValue(undefined);
          }}
          className="text-xs text-red-500 hover:text-red-700"
        >
          Clear delivery filter
        </button>
      ) : null}
    </div>
  );
}

export function requesterFilterFn(row: any, _columnId: string, filterValue: string): boolean {
  if (!filterValue) return true;
  const r = row.original;
  const search = String(filterValue).toLowerCase();
  return (
    r.participant_name?.toLowerCase().includes(search) ||
    r.participant_email?.toLowerCase().includes(search) ||
    r.participant_phone?.includes(search) ||
    r.participant_address1?.toLowerCase().includes(search) ||
    r.participant_address2?.toLowerCase().includes(search) ||
    r.participant_city?.toLowerCase().includes(search)
  );
}

export function mealsFilterFn(row: any, _columnId: string, filterValue: string): boolean {
  if (!filterValue) return true;
  const r = row.original;
  if (r.meal_kind === "frozen") return filterValue === "frozen";
  switch (filterValue) {
    case "frozen": return false;
    case "regular": return r.regular_quantity > 0 && r.vegan_quantity === 0;
    case "vegan": return r.vegan_quantity > 0 && r.regular_quantity === 0;
    case "both": return r.regular_quantity > 0 && r.vegan_quantity > 0;
    default: return true;
  }
}
