import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, eq, inArray, isNull } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import { requireRole } from '../auth/require-role.js';
import type { Database } from '../db/database.js';
import { applications, federationStaff, federations, groupMembers, groups, helperLinks, helperProfiles, profiles, users, HELPER_KINDS } from '../db/schema.js';
import type { User } from '../users/user.js';
import { stuckFirst, summariesFor, type ApplicationSummary } from './summary.js';
import { federationOf } from './visibility.js';

type HelperKind = (typeof HELPER_KINDS)[number];

export interface OverviewItem {
  kind: 'group' | 'person';
  /** The applicant account (a person's, or the group's own). */
  applicantId: string;
  groupId: string | null;
  name: string | null;
  groupKind: 'shg' | 'enterprise' | null;
  members: number | null;
  district: string | null;
  /** Who works on it: the group's leader, or the helper who applied for the person. */
  leaderName: string | null;
  helperName: string | null;
  summary: ApplicationSummary | null;
}

/** An SHG federation's view: its member groups and its helpers' applications, stuck ones first. */
@Injectable()
export class FederationService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly audit: AuditService,
  ) {}

  private async myFederation(user: User, code?: string): Promise<typeof federations.$inferSelect> {
    requireRole(user, 'federation', 'admin');
    if (user.role === 'admin') {
      if (!code) throw new BadRequestException('Which federation?');
      const [f] = await this.db.select().from(federations).where(eq(federations.code, code));
      if (!f) throw new NotFoundException('No such federation.');
      return f;
    }
    const id = await federationOf(this.db, user.id);
    if (!id) throw new ForbiddenException('not-in-a-federation');
    const [f] = await this.db.select().from(federations).where(eq(federations.id, id));
    return f;
  }

  async overview(user: User, code?: string) {
    const federation = await this.myFederation(user, code);
    const groupRows = await this.db
      .select({ group: groups, leaderName: users.name })
      .from(groups)
      .innerJoin(users, eq(users.id, groups.leaderId))
      .where(and(eq(groups.federationId, federation.id), isNull(groups.deletedAt)));
    const memberCounts = groupRows.length
      ? await this.db
          .select({ groupId: groupMembers.groupId, n: count() })
          .from(groupMembers)
          .where(
            inArray(
              groupMembers.groupId,
              groupRows.map((g) => g.group.id),
            ),
          )
          .groupBy(groupMembers.groupId)
      : [];
    const helperRows = await this.db
      .select({ helperId: helperProfiles.userId, name: users.name })
      .from(helperProfiles)
      .innerJoin(users, eq(users.id, helperProfiles.userId))
      .where(eq(helperProfiles.federationId, federation.id));
    const groupApplicants = new Set(groupRows.map((g) => g.group.applicantId));
    const links = helperRows.length
      ? await this.db
          .select({ applicantId: helperLinks.applicantId, helperId: helperLinks.helperId, name: users.name })
          .from(helperLinks)
          .innerJoin(users, eq(users.id, helperLinks.applicantId))
          .where(
            and(
              inArray(
                helperLinks.helperId,
                helperRows.map((h) => h.helperId),
              ),
              eq(helperLinks.status, 'active'),
            ),
          )
      : [];
    // People its helpers applied for (a group a helper works on is already listed as a group).
    const people = links.filter((l) => !groupApplicants.has(l.applicantId));
    const ids = [...groupApplicants, ...people.map((p) => p.applicantId)];
    const [summaries, districts] = await Promise.all([summariesFor(this.db, ids), this.districts(people.map((p) => p.applicantId))]);
    const helperName = new Map(helperRows.map((h) => [h.helperId, h.name]));
    const groupHelpers = new Map<string, string | null>();
    for (const l of links) if (groupApplicants.has(l.applicantId)) groupHelpers.set(l.applicantId, helperName.get(l.helperId) ?? null);

    const items: OverviewItem[] = [
      ...groupRows.map(
        ({ group, leaderName }): OverviewItem => ({
          kind: 'group',
          applicantId: group.applicantId,
          groupId: group.id,
          name: group.name,
          groupKind: group.kind,
          members: memberCounts.find((m) => m.groupId === group.id)?.n ?? 0,
          district: group.district,
          leaderName,
          helperName: groupHelpers.get(group.applicantId) ?? null,
          summary: summaries.get(group.applicantId) ?? null,
        }),
      ),
      // One row per person, even if two of its helpers work with them.
      ...[...new Map(people.map((p) => [p.applicantId, p])).values()].map(
        (p): OverviewItem => ({
          kind: 'person',
          applicantId: p.applicantId,
          groupId: null,
          name: p.name,
          groupKind: null,
          members: null,
          district: districts.get(p.applicantId) ?? null,
          leaderName: null,
          helperName: helperName.get(p.helperId) ?? null,
          summary: summaries.get(p.applicantId) ?? null,
        }),
      ),
    ];
    const sorted = stuckFirst(items);
    return {
      federation: { code: federation.code, name: federation.name, district: federation.district },
      counts: {
        groups: groupRows.length,
        people: sorted.filter((i) => i.kind === 'person').length,
        stuck: sorted.filter((i) => i.summary?.stuck).length,
        sent: sorted.filter((i) => i.summary?.fileStatus).length,
      },
      helpers: helperRows.map((h) => ({ id: h.helperId, name: h.name, clients: links.filter((l) => l.helperId === h.helperId).length })),
      items: sorted,
    };
  }

  private async districts(applicantIds: string[]) {
    if (!applicantIds.length) return new Map<string, string>();
    const rows = await this.db.select({ id: profiles.userId, facts: profiles.facts }).from(profiles).where(inArray(profiles.userId, applicantIds));
    return new Map(rows.filter((r) => typeof r.facts.district === 'string').map((r) => [r.id, r.facts.district as string]));
  }

  /**
   * A federation (or an admin) registers a helper by phone. The helper then signs in with that phone. A person who
   * already has applications of their own can't become a helper on the same number.
   */
  async addHelper(user: User, input: { phone: string; name: string; kind: HelperKind; federationCode?: string }) {
    const federation = user.role === 'admin' && !input.federationCode ? null : await this.myFederation(user, input.federationCode);
    requireRole(user, 'federation', 'admin');
    const [existing] = await this.db.select().from(users).where(and(eq(users.phone, input.phone), isNull(users.deletedAt)));
    let helperId: string;
    if (!existing) {
      const [created] = await this.db.insert(users).values({ role: 'helper', phone: input.phone, name: input.name.trim(), language: 'en' }).returning();
      helperId = created.id;
    } else if (existing.role === 'helper') {
      // A helper registered by one federation can't be moved by another (it would show that federation their clients).
      const [profile] = await this.db.select({ federationId: helperProfiles.federationId }).from(helperProfiles).where(eq(helperProfiles.userId, existing.id));
      if (user.role !== 'admin' && profile?.federationId && profile.federationId !== federation?.id) throw new ConflictException('helper-registered-elsewhere');
      helperId = existing.id;
    } else if (existing.role === 'applicant') {
      // Turning a person's own account into a helper account is for an admin, after asking that person.
      if (user.role !== 'admin') throw new ConflictException('already-registered');
      const [{ n }] = await this.db.select({ n: count() }).from(applications).where(eq(applications.userId, existing.id));
      const [{ g }] = await this.db.select({ g: count() }).from(groups).where(eq(groups.leaderId, existing.id));
      if (n > 0 || g > 0) throw new ConflictException('has-own-applications');
      await this.db.update(users).set({ role: 'helper', name: existing.name ?? input.name.trim() }).where(eq(users.id, existing.id));
      helperId = existing.id;
    } else {
      throw new ConflictException('staff-account');
    }
    await this.db
      .insert(helperProfiles)
      .values({ userId: helperId, kind: input.kind, federationId: federation?.id ?? null, addedBy: user.id })
      .onConflictDoUpdate({ target: helperProfiles.userId, set: { kind: input.kind, federationId: federation?.id ?? null } });
    await this.audit.record('federation.helper-added', { actorId: user.id, subjectId: helperId, details: { kind: input.kind, federationId: federation?.id ?? null } });
    return { helperId };
  }

  async listHelpers(user: User, code?: string) {
    const federation = await this.myFederation(user, code);
    const rows = await this.db
      .select({ id: helperProfiles.userId, kind: helperProfiles.kind, name: users.name, phone: users.phone })
      .from(helperProfiles)
      .innerJoin(users, eq(users.id, helperProfiles.userId))
      .where(eq(helperProfiles.federationId, federation.id))
      .orderBy(asc(users.name));
    return { helpers: rows.map((r) => ({ ...r, phone: r.phone ? `••••••${r.phone.slice(-4)}` : null })) };
  }

  // --- Admin set-up -------------------------------------------------------------------------------------------------

  listFederations(user: User) {
    requireRole(user, 'admin');
    return this.db.select().from(federations).orderBy(asc(federations.name));
  }

  async addFederation(user: User, input: { code: string; name: string; district?: string | null }) {
    requireRole(user, 'admin');
    const [row] = await this.db
      .insert(federations)
      .values({ code: input.code, name: input.name, district: input.district ?? null })
      .onConflictDoNothing()
      .returning();
    if (!row) throw new ConflictException('code-taken');
    await this.audit.record('federation.added', { actorId: user.id, details: { federationId: row.id, code: row.code } });
    return row;
  }

  /** Links a federation login (created with `pnpm staff:create … federation`) to its federation. */
  async addMember(user: User, input: { email: string; federationCode: string }) {
    requireRole(user, 'admin');
    const [staff] = await this.db.select().from(users).where(and(eq(users.email, input.email.trim().toLowerCase()), isNull(users.deletedAt)));
    if (!staff || staff.role !== 'federation') throw new NotFoundException('No federation login with that email.');
    const [federation] = await this.db.select().from(federations).where(eq(federations.code, input.federationCode));
    if (!federation) throw new NotFoundException('No such federation.');
    await this.db
      .insert(federationStaff)
      .values({ userId: staff.id, federationId: federation.id })
      .onConflictDoUpdate({ target: federationStaff.userId, set: { federationId: federation.id } });
    await this.audit.record('federation.member-added', { actorId: user.id, subjectId: staff.id, details: { federationId: federation.id } });
    return { ok: true };
  }
}
