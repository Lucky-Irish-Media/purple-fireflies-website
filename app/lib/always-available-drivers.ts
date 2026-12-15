export interface AlwaysAvailableDriver {
  email: string;
  name: string;
}

export interface AlwaysAvailableDriverOption {
  email: string;
  name: string;
  phone: string;
}

export const ALWAYS_AVAILABLE_DRIVERS: AlwaysAvailableDriver[] = [
  { email: "admin@purplefireflies.org", name: "Mel" },
  { email: "qwexer@purplefireflies.org", name: "Michael" },
];

const ALWAYS_AVAILABLE_PREFIX = "always:";

export function alwaysAvailableDriverOptionValue(email: string): string {
  return `${ALWAYS_AVAILABLE_PREFIX}${email.toLowerCase()}`;
}

export function getAlwaysAvailableDriverByOptionValue(value: string): AlwaysAvailableDriver | null {
  if (!value.startsWith(ALWAYS_AVAILABLE_PREFIX)) return null;
  const email = value.slice(ALWAYS_AVAILABLE_PREFIX.length).trim().toLowerCase();
  return ALWAYS_AVAILABLE_DRIVERS.find((driver) => driver.email.toLowerCase() === email) ?? null;
}

export function getAlwaysAvailableDriverByEmail(email: string | null | undefined): AlwaysAvailableDriver | null {
  if (!email) return null;
  const normalized = email.trim().toLowerCase();
  return ALWAYS_AVAILABLE_DRIVERS.find((driver) => driver.email.toLowerCase() === normalized) ?? null;
}
