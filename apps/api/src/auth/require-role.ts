import { ForbiddenException } from '@nestjs/common';
import type { Role } from '../db/schema.js';
import type { User } from '../users/user.js';

/** Refuses the request unless the signed-in person has one of these roles. */
export function requireRole(user: User, ...roles: Role[]): void {
  if (!roles.includes(user.role)) throw new ForbiddenException('Not allowed for your role.');
}
