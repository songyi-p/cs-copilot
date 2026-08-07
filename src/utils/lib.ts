import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

const hasValidDateParts = (year: string, month: string, day: string) => {
  const yearValue = Number(year);
  const monthValue = Number(month);
  const dayValue = Number(day);
  const date = new Date(Date.UTC(yearValue, monthValue - 1, dayValue));

  return (
    date.getUTCFullYear() === yearValue &&
    date.getUTCMonth() === monthValue - 1 &&
    date.getUTCDate() === dayValue
  );
};

export function formatDate(value: string | null | undefined) {
  if (!value) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return "-";

  const [, year, month, day] = match;
  if (!hasValidDateParts(year, month, day)) return "-";

  return `${Number(month)}월 ${Number(day)}일`;
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return "-";

  const [, year, month, day, hour, minute] = match;
  if (
    !hasValidDateParts(year, month, day) ||
    Number(hour) > 23 ||
    Number(minute) > 59
  ) {
    return "-";
  }

  return `${year}. ${Number(month)}. ${Number(day)}. ${hour}:${minute}`;
}

export function maskPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 7) return value;
  return `${digits.slice(0, 3)}-****-${digits.slice(-4)}`;
}

export function maskEmail(value: string) {
  const [localPart, domain] = value.split("@");
  if (!localPart || !domain) return value;
  const visible = localPart.slice(0, Math.min(2, localPart.length));
  return `${visible}***@${domain}`;
}
