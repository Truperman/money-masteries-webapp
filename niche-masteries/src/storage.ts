import { useEffect, useState } from "react";

/** Keys are per niche, so REI and Ecommerce never share progress on the same browser. */
export const storageKey = (niche: string, name: string) => `mm-${niche}-${name}`;

export function load<T>(key: string, fallback: T, valid: (value: unknown) => value is T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return valid(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage is off or full */
  }
}

export function useStored<T>(key: string, fallback: T, valid: (value: unknown) => value is T) {
  const [value, setValue] = useState<T>(() => load(key, fallback, valid));
  useEffect(() => save(key, value), [key, value]);
  return [value, setValue] as const;
}

export const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string");
export const isStringRecord = (value: unknown): value is Record<string, string> =>
  !!value && typeof value === "object" && !Array.isArray(value) && Object.values(value).every((item) => typeof item === "string");

export type Enrollment = { name: string; email: string; at: string };
export const isEnrollment = (value: unknown): value is Enrollment | null =>
  value === null || (!!value && typeof value === "object" && typeof (value as Enrollment).name === "string" && typeof (value as Enrollment).email === "string");

export type SetupPosition = { pathId: string; stepIndex: number };
export const isSetupPosition = (value: unknown): value is SetupPosition =>
  !!value && typeof value === "object" && typeof (value as SetupPosition).pathId === "string" && Number.isInteger((value as SetupPosition).stepIndex);
