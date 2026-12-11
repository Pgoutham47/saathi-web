import { randomUUID } from 'node:crypto';
import { and, eq, inArray, like, notExists, or } from 'drizzle-orm';
import type { Database } from '../../db/database.js';
import {
  applicationApprovals,
  applications,
  assistedApplications,
  auditEvents,
  consents,
  existingLoans,
  fileEvents,
  fileRequests,
  groups,
  helperLinks,
  helperProfiles,
  lendingFiles,
  organisations,
  profiles,
  repaymentRecords,
  routingRules,
  staffMemberships,
  users,
} from '../../db/schema.js';
import type { Facts } from '../../profile/facts.js';
import { FAKE_PREFIX, type FakeApplicant } from './fake-data.js';

/**
 * Writes fake applicants (fake-data.ts) to the database as the real tables would hold them: users, answers, current loans,
 * applications, approved files, sent files with rounds, decisions, loans given and repayment checkpoints, groups and
 * helper-made applications. Every application is closed, so the agent never works on them, and every name, code and
 * email starts with FAKE_PREFIX / "fake-seed" so `removeFakeData` can take them all out again.
 */

const FAKE_EMAIL = (what: string) => `fake-seed-${what}@saathi.test`;
const FAKE_ORG = (district: string) => `fake-seed-bank-${district.replaceAll('_', '-')}`;
const DAY = 24 * 60 * 60 * 1000;

async function staffUser(db: Database, role: 'lender' | 'helper', what: string) {
  const email = FAKE_EMAIL(what);
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (existing) return existing.id;
  const [row] = await db.insert(users).values({ role, email, name: `${FAKE_PREFIX} ${what}` }).returning({ id: users.id });
  return row.id;
}

export async function writeFakeData(db: Database, people: FakeApplicant[]) {
  const officerId = await staffUser(db, 'lender', 'officer');
  const helperId = await staffUser(db, 'helper', 'helper');
  await db.insert(helperProfiles).values({ userId: helperId, kind: 'cyber_cafe' }).onConflictDoNothing();
  const orgIds = new Map<string, string>();
  for (const district of new Set(people.map((p) => String(p.facts.district)))) {
    const code = FAKE_ORG(district);
    await db.insert(organisations).values({ kind: 'lender', code, name: `${FAKE_PREFIX} Bank (${district})`, district }).onConflictDoNothing();
    const [org] = await db.select({ id: organisations.id }).from(organisations).where(eq(organisations.code, code));
    orgIds.set(district, org.id);
  }
  await db.insert(staffMemberships).values({ userId: officerId, organisationId: orgIds.values().next().value! }).onConflictDoNothing();

  let files = 0;
  for (const p of people) {
    await db.transaction(async (tx) => {
      const [user] = await tx.insert(users).values({ role: 'applicant', name: p.name, language: p.language, createdAt: p.createdAt }).returning({ id: users.id });
      await tx.insert(profiles).values({ userId: user.id, facts: p.facts as Facts, updatedAt: p.createdAt });
      if (p.loans.length) await tx.insert(existingLoans).values(p.loans.map((l) => ({ userId: user.id, ...l, createdAt: p.createdAt })));
      if (p.kind === 'group') {
        const [leader] = await tx.insert(users).values({ role: 'applicant', name: `${FAKE_PREFIX} Group Leader ${p.key}`, language: p.language }).returning({ id: users.id });
        await tx.insert(groups).values({ applicantId: user.id, kind: 'shg', name: p.name, district: String(p.facts.district), area: p.facts.area as 'rural' | 'urban', leaderId: leader.id, createdAt: p.createdAt });
      }
      const closedAt = new Date((p.file?.decidedAt ?? p.approvedAt ?? p.createdAt).getTime() + DAY);
      const [app] = await tx
        .insert(applications)
        .values({ userId: user.id, stage: p.stage, choice: p.choice ?? undefined, createdAt: p.createdAt, updatedAt: p.createdAt, closedAt })
        .returning({ id: applications.id });
      if (p.helper) {
        await tx.insert(helperLinks).values({ helperId, applicantId: user.id, status: 'active', method: 'otp', requestedAt: p.createdAt, consentedAt: p.createdAt });
        await tx.insert(assistedApplications).values({ applicationId: app.id, applicantId: user.id, actorId: helperId, actorKind: 'helper', firstAt: p.createdAt, lastAt: p.createdAt });
      }
      if (!p.approved || !p.approvedAt) return;
      const data = {
        applicationId: app.id,
        choice: { path: p.choice?.path ?? 'bank_loan', schemeId: p.choice?.schemeId ?? null, schemeVersionId: null },
        applicantName: p.name,
        facts: p.facts,
        udyam: null,
        loans: p.loans.map((l) => ({ id: randomUUID(), ...l })),
        documents: p.documents.map((d) => ({ ...d, id: randomUUID() })),
        income: p.income,
      };
      const [approval] = await tx
        .insert(applicationApprovals)
        .values({ applicationId: app.id, userId: user.id, digest: `fake-seed-${randomUUID()}`, language: p.language, snapshot: { sections: [], data }, approvedAt: p.approvedAt, sentAt: p.file?.receivedAt ?? null })
        .returning({ id: applicationApprovals.id });
      const f = p.file;
      if (!f) return;
      files++;
      const decided = f.decidedAt;
      const [file] = await tx
        .insert(lendingFiles)
        .values({
          applicationId: app.id,
          approvalId: approval.id,
          applicantId: user.id,
          organisationId: orgIds.get(String(p.facts.district))!,
          desk: 'lender',
          path: data.choice.path,
          schemeId: data.choice.schemeId,
          district: String(p.facts.district),
          status: f.status,
          receivedAt: f.receivedAt,
          decidedAt: decided,
          rejectionReason: f.rejectionReason,
          loanAmount: f.loanGivenOn ? Number(p.facts.loan_amount) : null,
          loanGivenOn: f.loanGivenOn,
          repaymentConsentAt: f.repaymentConsent ? decided : null,
          updatedAt: decided ?? f.receivedAt,
        })
        .returning({ id: lendingFiles.id });
      const events: (typeof fileEvents.$inferInsert)[] = [{ fileId: file.id, applicationId: app.id, type: 'file.received', actorRole: 'system', at: f.receivedAt }];
      let at = f.receivedAt.getTime() + DAY;
      for (const [i, days] of f.rounds.entries()) {
        const askedAt = new Date(at);
        const answeredAt = new Date(at + days * DAY);
        await tx.insert(fileRequests).values({ fileId: file.id, round: i + 1, askedBy: officerId, kind: 'document', documentKind: 'address_proof', status: 'answered', askedAt, answeredAt });
        events.push({ fileId: file.id, applicationId: app.id, type: 'request.asked', actorRole: 'lender', at: askedAt }, { fileId: file.id, applicationId: app.id, type: 'request.answered', actorRole: 'applicant', at: answeredAt });
        at = answeredAt.getTime() + DAY;
      }
      if (decided) events.push({ fileId: file.id, applicationId: app.id, type: f.status === 'rejected' ? 'decision.rejected' : 'decision.approved', actorRole: 'lender', at: decided });
      for (const r of f.repayments) {
        await tx.insert(repaymentRecords).values({ fileId: file.id, months: r.months, outcome: r.outcome, recordedBy: officerId, recordedAt: r.recordedAt });
        events.push({ fileId: file.id, applicationId: app.id, type: 'repayment.recorded', actorRole: 'lender', at: r.recordedAt, details: { months: r.months, outcome: r.outcome } });
      }
      await tx.insert(fileEvents).values(events);
    });
  }
  return { applicants: people.length, files };
}

/** Removes everything writeFakeData wrote (found by the FAKE_PREFIX names and fake-seed codes and emails). */
export async function removeFakeData(db: Database) {
  const fake = await db
    .select({ id: users.id })
    .from(users)
    .where(or(like(users.name, `${FAKE_PREFIX} %`), like(users.email, 'fake-seed-%@saathi.test')));
  const ids = fake.map((u) => u.id);
  if (!ids.length) return { users: 0 };
  await db.transaction(async (tx) => {
    // Applications first: approvals, sent files, requests, events, repayments and helper rows go with them.
    await tx.delete(applications).where(inArray(applications.userId, ids));
    await tx.delete(groups).where(inArray(groups.applicantId, ids));
    await tx.delete(helperLinks).where(or(inArray(helperLinks.applicantId, ids), inArray(helperLinks.helperId, ids)));
    await tx.delete(helperProfiles).where(inArray(helperProfiles.userId, ids));
    await tx.delete(staffMemberships).where(inArray(staffMemberships.userId, ids));
    await tx.delete(profiles).where(inArray(profiles.userId, ids));
    await tx.delete(existingLoans).where(inArray(existingLoans.userId, ids));
    await tx.delete(consents).where(inArray(consents.userId, ids));
    await tx.delete(auditEvents).where(or(inArray(auditEvents.subjectId, ids), inArray(auditEvents.actorId, ids)));
    await tx.delete(users).where(inArray(users.id, ids));
    const fakeOrgs = tx.select({ id: organisations.id }).from(organisations).where(like(organisations.code, 'fake-seed-bank-%'));
    await tx.delete(staffMemberships).where(inArray(staffMemberships.organisationId, fakeOrgs));
    await tx.delete(routingRules).where(inArray(routingRules.organisationId, fakeOrgs));
    await tx.delete(organisations).where(and(like(organisations.code, 'fake-seed-bank-%'), notExists(tx.select({ id: lendingFiles.id }).from(lendingFiles).where(eq(lendingFiles.organisationId, organisations.id)))));
  });
  return { users: ids.length };
}
