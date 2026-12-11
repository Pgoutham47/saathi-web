import type { ApplicationChoice, OrganisationKind } from '../db/schema.js';

/**
 * Which desk decides each scheme. Bank-routed schemes (the bank lends and the scheme adds a benefit) go to a lender branch;
 * schemes run by an agency (PMEGP and CMEGP through the District Industries Centre or KVIB, the Karnataka development
 * corporations, the national finance corporations through their state agencies) go to that agency.
 * A scheme not listed here goes to an agency: the scheme's own office is the safer first stop.
 */
export const LENDER_SCHEMES: ReadonlySet<string> = new Set(['mudra', 'stand-up-india', 'pm-svanidhi', 'pm-vishwakarma', 'shg-bank-linkage']);

export function deskFor(choice: Pick<ApplicationChoice, 'path' | 'schemeId'>): OrganisationKind {
  if (choice.path === 'bank_loan') return 'lender';
  return choice.schemeId && LENDER_SCHEMES.has(choice.schemeId) ? 'lender' : 'agency';
}

/** The routing keys to try, most specific first: the scheme (or "bank_loan") itself, then the desk's default. */
export function routeKeys(choice: Pick<ApplicationChoice, 'path' | 'schemeId'>): string[] {
  const own = choice.path === 'bank_loan' ? 'bank_loan' : (choice.schemeId ?? '');
  return [own, `@${deskFor(choice)}`].filter(Boolean);
}

export interface RouteRule {
  routeKey: string;
  district: string | null;
  organisationId: string;
}

/**
 * Picks the rule for this file: the scheme in this district, the scheme anywhere, the desk default in this district,
 * then the desk default anywhere. Returns null when nothing matches (the file waits as "unrouted").
 */
export function pickRoute(rules: RouteRule[], keys: string[], district: string | null): RouteRule | null {
  for (const key of keys) {
    const exact = district ? rules.find((r) => r.routeKey === key && r.district === district) : undefined;
    if (exact) return exact;
    const anywhere = rules.find((r) => r.routeKey === key && r.district === null);
    if (anywhere) return anywhere;
  }
  return null;
}
