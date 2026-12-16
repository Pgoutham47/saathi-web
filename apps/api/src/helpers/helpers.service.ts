import { ConflictException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import { PhoneCodeService } from '../auth/phone-code.service.js';
import { ConsentService } from '../consent/consent.service.js';
import type { Database } from '../db/database.js';
import { groups, helperLinks, helperProfiles, users, type Language } from '../db/schema.js';
import { summariesFor } from '../federation/summary.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import { ActingSessions } from './acting-session.js';
import { helperPaused } from './helper-reports.service.js';

/** The code a helper's client reads out is only good for saying yes to this helper: it can't sign anyone in. */
const linkKey = (helperId: string, phone: string) => `helper:${helperId}:${phone}`;
const masked = (phone: string | null) => (phone ? `••••••${phone.slice(-4)}` : null);

/**
 * Helpers (a cyber café, a community resource person, a bank mitra) apply for someone only with that person's yes:
 * a code sent to the person's phone that they read out, or their yes on their own device. Until then the helper sees
 * nothing of them; the person can remove the helper at any time.
 */
@Injectable()
export class HelpersService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly users: UsersRepository,
    private readonly consent: ConsentService,
    private readonly codes: PhoneCodeService,
    private readonly audit: AuditService,
    private readonly acting: ActingSessions,
  ) {}

  private requireHelper(user: User) {
    if (user.role !== 'helper') throw new ForbiddenException('Only helpers can do this.');
  }

  /** A helper an admin paused after a report can't ask anyone new. */
  private async requireNotPaused(helper: User) {
    if (await helperPaused(this.db, helper.id)) throw new ForbiddenException('helper-paused');
  }

  // --- The helper's side ---------------------------------------------------------------------------------------------

  /**
   * The helper asks to help the person with this phone: a code goes to that phone. If the person already has an account,
   * a request also waits for their yes on their own device. Answers the same whether or not the phone has an account.
   */
  async request(helper: User, phone: string) {
    this.requireHelper(helper);
    await this.requireNotPaused(helper);
    const [existing] = await this.db.select({ id: users.id, role: users.role }).from(users).where(and(eq(users.phone, phone), isNull(users.deletedAt)));
    if (existing?.role === 'applicant') {
      const inserted = await this.db
        .insert(helperLinks)
        .values({ helperId: helper.id, applicantId: existing.id })
        .onConflictDoNothing()
        .returning({ id: helperLinks.id });
      if (inserted.length) await this.audit.record('helper.link-requested', { actorId: helper.id, subjectId: existing.id });
    }
    const { devCode } = await this.codes.send(linkKey(helper.id, phone), phone);
    return { sent: true, ...(devCode ? { devCode } : {}) };
  }

  /** The person read the code out: the helper may now help them. A new person gets an account and agrees to the notice. */
  async verify(helper: User, phone: string, code: string, name: string | undefined, language: Language) {
    this.requireHelper(helper);
    await this.requireNotPaused(helper);
    if (!(await this.codes.verify(linkKey(helper.id, phone), code))) throw new UnauthorizedException('Wrong or expired code. Ask for a new one.');
    const { user: applicant, created } = await this.users.findOrCreateByPhone(phone, language);
    if (applicant.role !== 'applicant') throw new ConflictException('not-an-applicant');
    if (created) await this.audit.record('account.created', { actorId: applicant.id, details: { method: 'helper-code' } });
    if (name && !applicant.name) await this.users.update(applicant.id, { name });
    // Reading out the code after the helper showed the notice is the person's yes to it.
    if (!(await this.consent.current(applicant.id))) await this.consent.give(applicant.id, language, 'helper-code');
    const now = new Date();
    const [live] = await this.db
      .select()
      .from(helperLinks)
      .where(and(eq(helperLinks.helperId, helper.id), eq(helperLinks.applicantId, applicant.id), inArray(helperLinks.status, ['pending', 'active'])));
    const link = live
      ? (await this.db.update(helperLinks).set({ status: 'active', method: 'otp', consentedAt: now }).where(eq(helperLinks.id, live.id)).returning())[0]
      : (await this.db.insert(helperLinks).values({ helperId: helper.id, applicantId: applicant.id, status: 'active', method: 'otp', consentedAt: now }).returning())[0];
    await this.audit.record('helper.linked', { actorId: helper.id, subjectId: applicant.id, details: { method: 'otp', linkId: link.id } });
    return { linkId: link.id, applicantId: applicant.id, isNew: created };
  }

  /** The people (and groups) who said yes, with where their application stands; pending requests show only a masked phone. */
  async clients(helper: User) {
    this.requireHelper(helper);
    const rows = await this.db
      .select({ link: helperLinks, name: users.name, phone: users.phone, groupId: groups.id })
      .from(helperLinks)
      .innerJoin(users, eq(users.id, helperLinks.applicantId))
      .leftJoin(groups, and(eq(groups.applicantId, helperLinks.applicantId), isNull(groups.deletedAt)))
      .where(and(eq(helperLinks.helperId, helper.id), inArray(helperLinks.status, ['pending', 'active'])))
      .orderBy(desc(helperLinks.requestedAt));
    const active = rows.filter((r) => r.link.status === 'active');
    const summaries = await summariesFor(
      this.db,
      active.map((r) => r.link.applicantId),
    );
    return {
      clients: active.map((r) => ({
        linkId: r.link.id,
        applicantId: r.link.applicantId,
        kind: r.groupId ? 'group' : 'person',
        groupId: r.groupId,
        name: r.name,
        phone: masked(r.phone),
        since: r.link.consentedAt,
        summary: summaries.get(r.link.applicantId) ?? null,
      })),
      pending: rows.filter((r) => r.link.status === 'pending').map((r) => ({ linkId: r.link.id, phone: masked(r.phone), requestedAt: r.link.requestedAt })),
    };
  }

  /** Start working on a client's application. */
  async act(helper: User, linkId: string) {
    this.requireHelper(helper);
    const [link] = await this.db
      .select()
      .from(helperLinks)
      .where(and(eq(helperLinks.id, linkId), eq(helperLinks.helperId, helper.id), eq(helperLinks.status, 'active')));
    if (!link) throw new NotFoundException('No such client.');
    return this.acting.start(helper, link.applicantId, 'helper');
  }

  // --- The applicant's side ------------------------------------------------------------------------------------------

  /** My helpers, and helpers waiting for my yes. A paused helper still shows, so I can see it and remove them. */
  async mine(applicant: User) {
    const rows = await this.db
      .select({ link: helperLinks, name: users.name, kind: helperProfiles.kind })
      .from(helperLinks)
      .innerJoin(users, eq(users.id, helperLinks.helperId))
      .leftJoin(helperProfiles, eq(helperProfiles.userId, helperLinks.helperId))
      .where(and(eq(helperLinks.applicantId, applicant.id), inArray(helperLinks.status, ['pending', 'active', 'paused'])))
      .orderBy(desc(helperLinks.requestedAt));
    return {
      helpers: rows.map((r) => ({ linkId: r.link.id, name: r.name, kind: r.kind, status: r.link.status, method: r.link.method, since: r.link.consentedAt ?? r.link.requestedAt })),
    };
  }

  /** Yes, on my own device, to a helper's request. */
  async approve(applicant: User, linkId: string) {
    const [link] = await this.db
      .update(helperLinks)
      .set({ status: 'active', method: 'own_device', consentedAt: new Date() })
      .where(and(eq(helperLinks.id, linkId), eq(helperLinks.applicantId, applicant.id), eq(helperLinks.status, 'pending')))
      .returning();
    if (!link) throw new NotFoundException('No such request.');
    await this.audit.record('helper.linked', { actorId: applicant.id, details: { method: 'own_device', helperId: link.helperId, linkId } });
    return this.mine(applicant);
  }

  /** Remove a helper (or say no to a request). They stop seeing me at once. */
  async remove(applicant: User, linkId: string) {
    const [link] = await this.db
      .update(helperLinks)
      .set({ status: 'removed', removedAt: new Date(), removedBy: applicant.id })
      .where(and(eq(helperLinks.id, linkId), eq(helperLinks.applicantId, applicant.id), inArray(helperLinks.status, ['pending', 'active', 'paused'])))
      .returning();
    if (!link) throw new NotFoundException('No such helper.');
    await this.audit.record('helper.removed', { actorId: applicant.id, details: { helperId: link.helperId, linkId } });
    return this.mine(applicant);
  }
}
