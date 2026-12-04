export const NAME_MAX = 60;
export const EMAIL_MAX = 254;
export const PHONE_MAX = 20;
export const NOTE_MAX = 200;

export function isValidEmail(value: string): boolean {
  const email = value.trim();
  if (!email || email.length > EMAIL_MAX) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** Keep a leading plus and common phone punctuation. Digits are validated separately. */
export function sanitizePhone(value: string): string {
  const cleaned = value.replace(/[^\d+\s()-]/g, "");
  const plus = cleaned.trimStart().startsWith("+") ? "+" : "";
  const rest = cleaned.replace(/\+/g, "");
  return `${plus}${rest}`.slice(0, PHONE_MAX);
}

export function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
}
