import type { Language, Role } from '../db/schema.js';

/** A signed-in person, as the rest of the API sees them. Never carries the password hash. */
export interface User {
  id: string;
  role: Role;
  /** Only the last 4 digits leave the API (see `publicUser`). */
  phone: string | null;
  email: string | null;
  name: string | null;
  language: Language;
  /** Phase 6: set while a helper or a group's leader acts for this applicant (see helpers/acting.ts). */
  actingBy?: { id: string; role: Role; as: ActingAs; name: string | null };
}

/** Phase 6: who is acting for an applicant. */
export type ActingAs = 'helper' | 'group_leader';

export const STAFF_ROLES: readonly Role[] = ['lender', 'agency', 'federation', 'admin'];

/** What the API returns about a user: the phone number masked to its last 4 digits. */
export function publicUser(user: User) {
  return {
    id: user.id,
    role: user.role,
    phone: user.phone ? `••••••${user.phone.slice(-4)}` : null,
    email: user.email,
    name: user.name,
    language: user.language,
    ...(user.actingBy ? { actingBy: { as: user.actingBy.as, name: user.actingBy.name } } : {}),
  };
}
