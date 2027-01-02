import { NICHE } from "./niche";
import { isEnrollment, storageKey, useStored, type Enrollment } from "./storage";

/** Local browser preview enrollment. No payment is taken and nothing leaves this device. */
export const ENROLL_KEY = storageKey(NICHE.id, "enrollment");

export function useEnrollment() {
  return useStored<Enrollment | null>(ENROLL_KEY, null, isEnrollment);
}
