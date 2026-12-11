import type { Me } from "./api";

const STAFF = new Set(["lender", "agency", "federation", "admin"]);

/** Where a signed-in person belongs: each staff role to its own work, applicants to the notice until they agree, then home. */
export function nextScreen(me: Me) {
  // Each staff role opens on its own work: a federation on its tabs, a lender or agency on its files, an admin on the overview.
  if (me.user.role === "federation") return "/federation";
  if (me.user.role === "lender" || me.user.role === "agency") return "/desk";
  if (STAFF.has(me.user.role)) return "/staff";
  // Helpers (Phase 6) agree to the notice too, then work from their own page.
  if (me.user.role === "helper") return me.consent.given ? "/helper" : "/notice";
  return me.consent.given ? "/home" : "/notice";
}

/** A mobile number typed on the front page, kept for the sign-in page so it isn't typed twice. */
export const PREFILL_PHONE_KEY = "saathi.signInPhone";
