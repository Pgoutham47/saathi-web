import { BadRequestException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, inArray, isNull, ne } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import { PhoneCodeService } from '../auth/phone-code.service.js';
import { ConsentService } from '../consent/consent.service.js';
import type { Database } from '../db/database.js';
import {
  federations,
  groupMembers,
  groupRecords,
  groups,
  helperLinks,
  profiles,
  users,
  type GroupKind,
} from '../db/schema.js';
import { summariesFor } from '../federation/summary.js';
import { federationOf } from '../federation/visibility.js';
import { ActingSessions } from '../helpers/acting-session.js';
import { InterviewRepository } from '../interview/interview.repository.js';
import { DocumentsService } from '../documents/documents.service.js';
import type { User } from '../users/user.js';
import { byRole, groupFacts, groupReadiness, monthsSince } from './group-facts.js';

type GroupRow = typeof groups.$inferSelect;
type MemberRole = (typeof groupMembers.$inferSelect)['role'];

export interface MemberInput {
  id?: string;
  name: string;
  role: MemberRole;
}

export interface RecordsInput {
  savings?: number | null;
  internalLoans?: number | null;
  meetingsPerMonth?: number | null;
  meetingsLast6Months?: number | null;
  booksUpdated?: boolean | null;
  repayingOnTime?: boolean | null;
}

export interface GroupInput {
  name: string;
  kind: GroupKind;
  district: string;
  area?: 'rural' | 'urban';
  formedOn?: string;
  womenOnly: boolean;
  federationCode?: string;
  /** Most members' category, if the group wants the schemes for SC or ST groups considered. */
  socialCategory?: 'general' | 'obc' | 'sc' | 'st';
  members: MemberInput[];
  records?: RecordsInput;
}

const memberKey = (memberId: string, phone: string) => `member:${memberId}:${phone}`;

/**
 * SHGs and group enterprises. The group applies through its own account (groups.applicant_id); the leader sets it up,
 * lists the members and records, and then acts for the group in the normal application steps.
 */
@Injectable()
export class GroupsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly interview: InterviewRepository,
    private readonly consent: ConsentService,
    private readonly audit: AuditService,
    private readonly codes: PhoneCodeService,
    private readonly acting: ActingSessions,
    private readonly documents: DocumentsService,
  ) {}

  /** Federations a group can join (names and codes only). */
  listFederations() {
    return this.db.select({ code: federations.code, name: federations.name, district: federations.district }).from(federations).orderBy(asc(federations.name));
  }

  async create(leader: User, input: GroupInput) {
    if (leader.role !== 'applicant') throw new ForbiddenException('Only a group member signed in with her phone can set up a group.');
    if (!(await this.consent.current(leader.id))) throw new ForbiddenException('consent-required');
    const federationId = await this.federationId(input.federationCode);
    const members = this.cleanMembers(input.members);

    const group = await this.db.transaction(async (tx) => {
      // The group's own account: it is the applicant. No phone and no email: only the leader signs in.
      const [account] = await tx.insert(users).values({ role: 'applicant', name: input.name.trim(), language: leader.language }).returning();
      const [row] = await tx
        .insert(groups)
        .values({
          applicantId: account.id,
          kind: input.kind,
          name: input.name.trim(),
          district: input.district,
          area: input.area ?? null,
          formedOn: input.formedOn ?? null,
          womenOnly: input.womenOnly,
          federationId,
          leaderId: leader.id,
        })
        .returning();
      // The leader is a member who has said yes by setting the group up.
      const now = new Date();
      await tx.insert(groupMembers).values(members.map((m) => ({ groupId: row.id, name: m.name, role: m.role, consentedAt: m.role === 'leader' ? now : null })));
      await tx.insert(groupRecords).values({ groupId: row.id, ...this.records(input.records) });
      return row;
    });

    // The leader agrees to the notice for the group, on the group's behalf, as its resolution allows.
    await this.consent.give(group.applicantId, leader.language, 'group-leader');
    await this.syncFacts(group, input.socialCategory);
    await this.audit.record('group.created', { actorId: leader.id, subjectId: group.applicantId, details: { groupId: group.id, kind: group.kind, members: members.length } });
    return this.view(group.id, leader);
  }

  async update(user: User, groupId: string, input: Partial<GroupInput>) {
    const group = await this.editable(user, groupId);
    // Only the leader changes who is in the group or which federation sees it; a helper keeps the rest up to date.
    if (group.leaderId !== user.id && (input.federationCode !== undefined || input.members !== undefined)) throw new ForbiddenException('leader-only');
    const federationId = input.federationCode !== undefined ? await this.federationId(input.federationCode) : group.federationId;
    await this.db.transaction(async (tx) => {
      await tx
        .update(groups)
        .set({
          ...(input.name ? { name: input.name.trim() } : {}),
          ...(input.district ? { district: input.district } : {}),
          ...(input.area ? { area: input.area } : {}),
          ...(input.formedOn !== undefined ? { formedOn: input.formedOn } : {}),
          ...(input.womenOnly !== undefined ? { womenOnly: input.womenOnly } : {}),
          federationId,
          updatedAt: new Date(),
        })
        .where(eq(groups.id, group.id));
      if (input.name) await tx.update(users).set({ name: input.name.trim() }).where(eq(users.id, group.applicantId));
      if (input.members) {
        const members = this.cleanMembers(input.members);
        const existing = await tx.select().from(groupMembers).where(eq(groupMembers.groupId, group.id));
        const keep = new Set(members.filter((m) => m.id).map((m) => m.id!));
        const gone = existing.filter((e) => !keep.has(e.id)).map((e) => e.id);
        if (gone.length) await tx.delete(groupMembers).where(inArray(groupMembers.id, gone));
        for (const m of members) {
          const known = m.id ? existing.find((e) => e.id === m.id) : undefined;
          if (known) {
            // A changed name is a different person: her earlier yes no longer counts.
            await tx
              .update(groupMembers)
              .set({ name: m.name, role: m.role, ...(known.name !== m.name ? { consentedAt: null, consentPhoneTag: null, consentPhoneLast4: null } : {}) })
              .where(eq(groupMembers.id, known.id));
          } else {
            await tx.insert(groupMembers).values({ groupId: group.id, name: m.name, role: m.role });
          }
        }
      }
      if (input.records) {
        await tx
          .insert(groupRecords)
          .values({ groupId: group.id, ...this.records(input.records) })
          .onConflictDoUpdate({ target: groupRecords.groupId, set: { ...this.records(input.records), updatedAt: new Date() } });
      }
    });
    const [fresh] = await this.db.select().from(groups).where(eq(groups.id, group.id));
    await this.syncFacts(fresh, input.socialCategory);
    await this.audit.record('group.updated', { actorId: user.id, subjectId: group.applicantId, details: { groupId: group.id, members: !!input.members, records: !!input.records } });
    return this.view(group.id, user);
  }

  /** Groups this person leads, or helps (as a linked helper). */
  async listMine(user: User) {
    const led = await this.db
      .select()
      .from(groups)
      .where(and(eq(groups.leaderId, user.id), isNull(groups.deletedAt)));
    const helped =
      user.role === 'helper'
        ? await this.db
            .select({ g: groups })
            .from(groups)
            .innerJoin(helperLinks, and(eq(helperLinks.applicantId, groups.applicantId), eq(helperLinks.helperId, user.id), eq(helperLinks.status, 'active')))
            .where(isNull(groups.deletedAt))
        : [];
    const all = [...led, ...helped.map((h) => h.g)];
    const summaries = await summariesFor(
      this.db,
      all.map((g) => g.applicantId),
    );
    return {
      groups: all.map((g) => ({ id: g.id, name: g.name, kind: g.kind, role: g.leaderId === user.id ? 'leader' : 'helper', summary: summaries.get(g.applicantId) ?? null })),
    };
  }

  async get(user: User, groupId: string) {
    await this.visible(user, groupId);
    return this.view(groupId, user);
  }

  /** The leader (or a linked helper) starts working on the group's application. */
  async act(user: User, groupId: string) {
    const group = await this.editable(user, groupId);
    return this.acting.start(user, group.applicantId, group.leaderId === user.id ? 'group_leader' : 'helper');
  }

  /**
   * The leader closes the group: like "delete my data" for the group's own account. Its applications, answers,
   * documents, members' names, records and helper links are removed and its account is erased; the id stays for the
   * history log. Only the leader can do this.
   */
  async close(user: User, groupId: string) {
    const group = await this.led(user, groupId);
    await this.consent.withdraw(group.applicantId);
    await this.documents.eraseFor(group.applicantId);
    await this.interview.eraseFor(group.applicantId);
    const now = new Date();
    await this.db.transaction(async (tx) => {
      await tx.delete(groupMembers).where(eq(groupMembers.groupId, group.id));
      await tx.delete(groupRecords).where(eq(groupRecords.groupId, group.id));
      await tx
        .update(helperLinks)
        .set({ status: 'removed', removedAt: now, removedBy: user.id })
        .where(and(eq(helperLinks.applicantId, group.applicantId), ne(helperLinks.status, 'removed')));
      await tx.update(groups).set({ deletedAt: now, name: 'Closed group', area: null, updatedAt: now }).where(eq(groups.id, group.id));
      await tx.update(users).set({ phone: null, email: null, name: null, deletedAt: now }).where(eq(users.id, group.applicantId));
    });
    await this.audit.record('group.closed', { actorId: user.id, subjectId: group.applicantId, details: { groupId: group.id } });
    return { closed: true };
  }

  // --- Members' own yes -------------------------------------------------------------------------------------------

  async sendMemberCode(user: User, groupId: string, memberId: string, phone: string) {
    const group = await this.editable(user, groupId);
    const member = await this.member(group.id, memberId);
    // A member says yes on her own phone: the person entering it can't use their own number for someone else.
    if (member.role !== 'leader' && phone === user.phone) throw new BadRequestException('member-phone-is-yours');
    await this.memberPhoneFree(group, member, phone);
    const { devCode } = await this.codes.send(memberKey(memberId, phone), phone);
    return { sent: true, ...(devCode ? { devCode } : {}) };
  }

  async verifyMemberCode(user: User, groupId: string, memberId: string, phone: string, code: string) {
    const group = await this.editable(user, groupId);
    const member = await this.member(group.id, memberId);
    await this.memberPhoneFree(group, member, phone);
    if (!(await this.codes.verify(memberKey(memberId, phone), code))) throw new UnauthorizedException('Wrong or expired code. Ask for a new one.');
    const tag = this.codes.phoneTag(phone);
    try {
      await this.db.update(groupMembers).set({ consentedAt: new Date(), consentPhoneTag: tag, consentPhoneLast4: phone.slice(-4) }).where(eq(groupMembers.id, memberId));
    } catch (e) {
      // Two members' yes from one phone at the same moment: the unique index keeps only one.
      if ((e as { cause?: { code?: string }; code?: string }).cause?.code === '23505' || (e as { code?: string }).code === '23505') throw new BadRequestException('member-phone-in-use');
      throw e;
    }
    await this.audit.record('group.member-consented', { actorId: user.id, subjectId: group.applicantId, details: { groupId: group.id, memberId } });
    return this.view(group.id, user);
  }

  /**
   * One phone, one member: a member's yes can't come from the leader's or a helper's phone, or from a phone another
   * member (in this group or any other) already said yes from. A leader can still type a friend's phone once; the officer
   * confirms each member in person, with the last 4 digits shown in the file.
   */
  private async memberPhoneFree(group: GroupRow, member: typeof groupMembers.$inferSelect, phone: string) {
    const [leader] = await this.db.select({ phone: users.phone }).from(users).where(eq(users.id, group.leaderId));
    if (member.role !== 'leader' && leader?.phone === phone) throw new BadRequestException('member-phone-in-use');
    const helpers = await this.db
      .select({ id: users.id })
      .from(helperLinks)
      .innerJoin(users, eq(users.id, helperLinks.helperId))
      .where(and(eq(helperLinks.applicantId, group.applicantId), eq(helperLinks.status, 'active'), eq(users.phone, phone)));
    if (helpers.length) throw new BadRequestException('member-phone-in-use');
    const taken = await this.db
      .select({ id: groupMembers.id })
      .from(groupMembers)
      .where(and(eq(groupMembers.consentPhoneTag, this.codes.phoneTag(phone)), ne(groupMembers.id, member.id)));
    if (taken.length) throw new BadRequestException('member-phone-in-use');
  }

  // --- Helpers for the group (the leader's own yes, on her own device) ---------------------------------------------

  async addHelper(leader: User, groupId: string, helperPhone: string) {
    const group = await this.led(leader, groupId);
    const [helper] = await this.db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(and(eq(users.phone, helperPhone), isNull(users.deletedAt)));
    if (!helper || helper.role !== 'helper') throw new NotFoundException('not-a-helper');
    const now = new Date();
    const [existing] = await this.db
      .select()
      .from(helperLinks)
      .where(and(eq(helperLinks.helperId, helper.id), eq(helperLinks.applicantId, group.applicantId), inArray(helperLinks.status, ['pending', 'active'])));
    if (existing) {
      await this.db.update(helperLinks).set({ status: 'active', method: 'own_device', consentedAt: now }).where(eq(helperLinks.id, existing.id));
    } else {
      await this.db.insert(helperLinks).values({ helperId: helper.id, applicantId: group.applicantId, status: 'active', method: 'own_device', consentedAt: now });
    }
    await this.audit.record('helper.linked', { actorId: leader.id, subjectId: group.applicantId, details: { helperId: helper.id, method: 'own_device', groupId: group.id } });
    return this.view(group.id, leader);
  }

  async removeHelper(leader: User, groupId: string, linkId: string) {
    const group = await this.led(leader, groupId);
    const rows = await this.db
      .update(helperLinks)
      .set({ status: 'removed', removedAt: new Date(), removedBy: leader.id })
      .where(and(eq(helperLinks.id, linkId), eq(helperLinks.applicantId, group.applicantId), inArray(helperLinks.status, ['pending', 'active'])))
      .returning({ helperId: helperLinks.helperId });
    if (!rows.length) throw new NotFoundException('No such helper.');
    await this.audit.record('helper.removed', { actorId: leader.id, subjectId: group.applicantId, details: { helperId: rows[0].helperId, groupId: group.id } });
    return this.view(group.id, leader);
  }

  // ---------------------------------------------------------------------------------------------------------------

  private async view(groupId: string, user: User) {
    const [group] = await this.db.select().from(groups).where(eq(groups.id, groupId));
    const [members, [records], federation, summaries, helpers] = await Promise.all([
      this.db.select().from(groupMembers).where(eq(groupMembers.groupId, groupId)).orderBy(asc(groupMembers.createdAt), asc(groupMembers.name)),
      this.db.select().from(groupRecords).where(eq(groupRecords.groupId, groupId)),
      group.federationId ? this.db.select().from(federations).where(eq(federations.id, group.federationId)) : Promise.resolve([]),
      summariesFor(this.db, [group.applicantId]),
      this.db
        .select({ id: helperLinks.id, status: helperLinks.status, method: helperLinks.method, name: users.name, consentedAt: helperLinks.consentedAt })
        .from(helperLinks)
        .innerJoin(users, eq(users.id, helperLinks.helperId))
        .where(and(eq(helperLinks.applicantId, group.applicantId), inArray(helperLinks.status, ['pending', 'active']))),
    ]);
    const months = monthsSince(group.formedOn, new Date());
    return {
      group: {
        id: group.id,
        applicantId: group.applicantId,
        name: group.name,
        kind: group.kind,
        district: group.district,
        area: group.area,
        formedOn: group.formedOn,
        monthsActive: months,
        womenOnly: group.womenOnly,
        federation: federation[0] ? { code: federation[0].code, name: federation[0].name } : null,
        role: group.leaderId === user.id ? 'leader' : user.role,
      },
      members: byRole(members).map((m) => ({ id: m.id, name: m.name, role: m.role, consented: !!m.consentedAt, phoneEnding: m.consentPhoneLast4 })),
      records: records
        ? {
            savings: records.savings,
            internalLoans: records.internalLoans,
            meetingsPerMonth: records.meetingsPerMonth,
            meetingsLast6Months: records.meetingsLast6Months,
            booksUpdated: records.booksUpdated,
            repayingOnTime: records.repayingOnTime,
          }
        : null,
      readiness: groupReadiness(months, records ?? null),
      helpers: group.leaderId === user.id ? helpers : [],
      summary: summaries.get(group.applicantId) ?? null,
    };
  }

  private async find(groupId: string): Promise<GroupRow> {
    const [group] = await this.db
      .select()
      .from(groups)
      .where(and(eq(groups.id, groupId), isNull(groups.deletedAt)));
    if (!group) throw new NotFoundException('No such group.');
    return group;
  }

  /** The leader, or a helper the group said yes to. */
  private async editable(user: User, groupId: string): Promise<GroupRow> {
    const group = await this.find(groupId);
    if (group.leaderId === user.id) return group;
    if (user.role === 'helper' && (await this.linkedHelper(user.id, group.applicantId))) return group;
    throw new NotFoundException('No such group.');
  }

  private async led(user: User, groupId: string): Promise<GroupRow> {
    const group = await this.find(groupId);
    if (group.leaderId !== user.id) throw new NotFoundException('No such group.');
    return group;
  }

  /** Leader, linked helper, the group's federation, or an admin. */
  private async visible(user: User, groupId: string): Promise<GroupRow> {
    const group = await this.find(groupId);
    if (group.leaderId === user.id || user.role === 'admin') return group;
    if (user.role === 'helper' && (await this.linkedHelper(user.id, group.applicantId))) return group;
    if (user.role === 'federation' && group.federationId && (await federationOf(this.db, user.id)) === group.federationId) return group;
    throw new NotFoundException('No such group.');
  }

  private async linkedHelper(helperId: string, applicantId: string) {
    const [link] = await this.db
      .select({ id: helperLinks.id })
      .from(helperLinks)
      .where(and(eq(helperLinks.helperId, helperId), eq(helperLinks.applicantId, applicantId), eq(helperLinks.status, 'active')));
    return !!link;
  }

  private async member(groupId: string, memberId: string) {
    const [m] = await this.db
      .select()
      .from(groupMembers)
      .where(and(eq(groupMembers.id, memberId), eq(groupMembers.groupId, groupId)));
    if (!m) throw new NotFoundException('No such member.');
    return m;
  }

  private async federationId(code: string | undefined): Promise<string | null> {
    if (!code) return null;
    const [f] = await this.db.select().from(federations).where(eq(federations.code, code));
    if (!f) throw new BadRequestException('unknown-federation');
    return f.id;
  }

  private cleanMembers(members: MemberInput[]): MemberInput[] {
    const clean = members.map((m) => ({ ...m, name: m.name.trim() })).filter((m) => m.name);
    if (clean.length < 2) throw new BadRequestException('A group needs at least 2 members.');
    if (clean.filter((m) => m.role === 'leader').length !== 1) throw new BadRequestException('Mark exactly one member as the leader.');
    return clean;
  }

  private records(input: RecordsInput | undefined) {
    return {
      savings: input?.savings ?? null,
      internalLoans: input?.internalLoans ?? null,
      meetingsPerMonth: input?.meetingsPerMonth ?? null,
      meetingsLast6Months: input?.meetingsLast6Months ?? null,
      booksUpdated: input?.booksUpdated ?? null,
      repayingOnTime: input?.repayingOnTime ?? null,
    };
  }

  /** Fills the group's answers from its set-up and records (the interview then asks only what is left). */
  private async syncFacts(group: GroupRow, socialCategory?: GroupInput['socialCategory']) {
    const [records] = await this.db.select().from(groupRecords).where(eq(groupRecords.groupId, group.id));
    const members = await this.db.select({ id: groupMembers.id }).from(groupMembers).where(eq(groupMembers.groupId, group.id));
    const facts = groupFacts(group, records ?? null, members.length);
    if (socialCategory) facts.social_category = socialCategory;
    await this.interview.saveFacts(group.applicantId, facts);
    if (!group.womenOnly) {
      // A mixed group has no gender answer; one left from an earlier women-only set-up would be wrong.
      const { gender, ...rest } = await this.interview.getFacts(group.applicantId);
      if (gender !== undefined) await this.db.update(profiles).set({ facts: rest, updatedAt: new Date() }).where(eq(profiles.userId, group.applicantId));
    }
  }
}
