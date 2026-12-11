import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNull, ne, or, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { helperLinks, users, type Language, type Role } from '../db/schema.js';
import type { User } from './user.js';

type UserRow = typeof users.$inferSelect;

const toUser = (row: UserRow): User => ({
  id: row.id,
  role: row.role,
  phone: row.phone,
  email: row.email,
  name: row.name,
  language: row.language,
});

/** The users table. Only `User` objects leave this class: password hashes stay inside. */
@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async findById(id: string): Promise<User | null> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)));
    return row ? toUser(row) : null;
  }

  /** The applicant with this phone number, created on first sign-in. */
  async findOrCreateByPhone(phone: string, language: Language): Promise<{ user: User; created: boolean }> {
    const [inserted] = await this.db
      .insert(users)
      .values({ role: 'applicant', phone, language })
      .onConflictDoNothing({ target: users.phone, where: sql`${users.phone} is not null` })
      .returning();
    if (inserted) return { user: toUser(inserted), created: true };
    const [row] = await this.db.select().from(users).where(eq(users.phone, phone));
    return { user: toUser(row), created: false };
  }

  /** For staff password sign-in only. */
  async findStaffCredentials(email: string): Promise<{ user: User; passwordHash: string | null } | null> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)));
    return row ? { user: toUser(row), passwordHash: row.passwordHash } : null;
  }

  async createStaff(email: string, role: Role, name: string, passwordHash: string): Promise<User> {
    const [row] = await this.db.insert(users).values({ role, email, name, passwordHash }).returning();
    return toUser(row);
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, id));
  }

  async update(id: string, changes: { language?: Language; name?: string | null }): Promise<User | null> {
    const [row] = await this.db
      .update(users)
      .set(changes)
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .returning();
    return row ? toUser(row) : null;
  }

  /** Removes every personal detail and keeps the id, so history and consent records stay meaningful. */
  /** Ends every helper link this person is part of, as the helper or as the person helped. */
  async endHelperLinks(id: string): Promise<void> {
    await this.db
      .update(helperLinks)
      .set({ status: 'removed', removedAt: new Date(), removedBy: id })
      .where(and(or(eq(helperLinks.helperId, id), eq(helperLinks.applicantId, id)), ne(helperLinks.status, 'removed')));
  }

  async erase(id: string): Promise<void> {
    await this.db
      .update(users)
      .set({ phone: null, email: null, name: null, passwordHash: null, deletedAt: new Date() })
      .where(eq(users.id, id));
  }
}
