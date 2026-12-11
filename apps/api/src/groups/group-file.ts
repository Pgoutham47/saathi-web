import { and, asc, eq, isNull } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { federations, groupMembers, groupRecords, groups, type GroupKind } from '../db/schema.js';
import type { Text } from '../profile/facts.js';
import { byRole, groupReadiness, monthsSince } from './group-facts.js';

const t = (en: string, kn: string, hi: string): Text => ({ en, kn, hi });
const same = (s: string): Text => ({ en: s, kn: s, hi: s });
const YES = t('Yes', 'ಹೌದು', 'हाँ');
const NO = t('No', 'ಇಲ್ಲ', 'नहीं');
const NOT_GIVEN = t('Not given', 'ನೀಡಿಲ್ಲ', 'नहीं दिया');
const yesNo = (v: boolean | null | undefined) => (v === null || v === undefined ? NOT_GIVEN : v ? YES : NO);
const rupees = (n: number | null | undefined) => (n === null || n === undefined ? NOT_GIVEN : same(`₹${n.toLocaleString('en-IN')}`));

const ROLE: Record<string, Text> = {
  leader: t('Leader', 'ನಾಯಕಿ', 'मुखिया'),
  secretary: t('Secretary', 'ಕಾರ್ಯದರ್ಶಿ', 'सचिव'),
  treasurer: t('Treasurer', 'ಖಜಾಂಚಿ', 'कोषाध्यक्ष'),
  member: t('Member', 'ಸದಸ್ಯೆ', 'सदस्य'),
};

/** What the application file shows about a group applicant. Names and roles of the members; of their phones, only the last 4 digits of the one each said yes from. */
export interface GroupFileInfo {
  groupId: string;
  name: string;
  kind: GroupKind;
  formedOn: string | null;
  womenOnly: boolean;
  federation: string | null;
  members: { id: string; name: string; role: string; consented: boolean; phoneEnding?: string | null }[];
  records: {
    savings: number | null;
    internalLoans: number | null;
    meetingsPerMonth: number | null;
    meetingsLast6Months: number | null;
    booksUpdated: boolean | null;
    repayingOnTime: boolean | null;
  } | null;
}

/** The group behind this applicant account, or null for a person. */
export async function loadGroupFileInfo(db: Database, applicantId: string): Promise<GroupFileInfo | null> {
  const [group] = await db
    .select()
    .from(groups)
    .where(and(eq(groups.applicantId, applicantId), isNull(groups.deletedAt)));
  if (!group) return null;
  const [members, [records], federation] = await Promise.all([
    db.select().from(groupMembers).where(eq(groupMembers.groupId, group.id)).orderBy(asc(groupMembers.createdAt), asc(groupMembers.name)),
    db.select().from(groupRecords).where(eq(groupRecords.groupId, group.id)),
    group.federationId ? db.select().from(federations).where(eq(federations.id, group.federationId)) : Promise.resolve([]),
  ]);
  return {
    groupId: group.id,
    name: group.name,
    kind: group.kind,
    formedOn: group.formedOn,
    womenOnly: group.womenOnly,
    federation: federation[0]?.name ?? null,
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
  };
}

/** The "Your group" section of the application file, in the shape file-builder.ts uses. */
export function groupFileSection(info: GroupFileInfo, today = new Date()) {
  const months = monthsSince(info.formedOn, today);
  const r = info.records;
  const readiness = groupReadiness(months, r);
  const fields: { label: Text; value: Text; note?: 'missing' | 'checked' }[] = [
    { label: t('Group', 'ಸಂಘ', 'समूह'), value: same(info.name) },
    {
      label: t('Kind', 'ವಿಧ', 'प्रकार'),
      value: info.kind === 'shg' ? t('Self-help group', 'ಸ್ವಸಹಾಯ ಸಂಘ', 'स्वयं सहायता समूह') : t('Group enterprise', 'ಸಂಘದ ಉದ್ಯಮ', 'समूह उद्यम'),
    },
    {
      label: t('Months active', 'ಎಷ್ಟು ತಿಂಗಳಿಂದ ಸಕ್ರಿಯ', 'कितने महीने से सक्रिय'),
      value: months === null ? NOT_GIVEN : same(String(months)),
      note: readiness.activeSixMonths === false ? 'missing' : undefined,
    },
    { label: t('Women only', 'ಮಹಿಳೆಯರು ಮಾತ್ರ', 'सिर्फ़ महिलाएँ'), value: yesNo(info.womenOnly) },
    ...(info.federation ? [{ label: t('Federation', 'ಒಕ್ಕೂಟ', 'महासंघ'), value: same(info.federation) }] : []),
    {
      label: t('Members', 'ಸದಸ್ಯರು', 'सदस्य'),
      value: {
        en: info.members.map((m) => `${m.name} (${ROLE[m.role]?.en ?? m.role})`).join(', '),
        kn: info.members.map((m) => `${m.name} (${ROLE[m.role]?.kn ?? m.role})`).join(', '),
        hi: info.members.map((m) => `${m.name} (${ROLE[m.role]?.hi ?? m.role})`).join(', '),
      },
    },
    {
      label: t('Members who said yes to sharing', 'ಹಂಚಿಕೊಳ್ಳಲು ಒಪ್ಪಿದ ಸದಸ್ಯರು', 'साझा करने पर हाँ कहने वाली सदस्य'),
      value: same(`${info.members.filter((m) => m.consented).length} / ${info.members.length}`),
    },
    // For the officer to confirm each member's yes with her in person: the phone it came from, last 4 digits only.
    ...(info.members.some((m) => m.phoneEnding)
      ? [
          {
            label: t('Phones they said yes from', 'ಒಪ್ಪಿಗೆ ನೀಡಿದ ಫೋನ್‌ಗಳು', 'जिन फ़ोन से हाँ कहा'),
            value: same(
              info.members
                .filter((m) => m.phoneEnding)
                .map((m) => `${m.name} ••••••${m.phoneEnding}`)
                .join(', '),
            ),
          },
        ]
      : []),
    { label: t('Savings', 'ಉಳಿತಾಯ', 'बचत'), value: rupees(r?.savings) },
    { label: t('Lent to members now', 'ಸದಸ್ಯರಿಗೆ ಈಗ ನೀಡಿರುವ ಸಾಲ', 'अभी सदस्यों को दिया कर्ज़'), value: rupees(r?.internalLoans) },
    {
      label: t('Meetings in a month', 'ತಿಂಗಳಿಗೆ ಸಭೆಗಳು', 'महीने में बैठकें'),
      value: r?.meetingsPerMonth === null || r?.meetingsPerMonth === undefined ? NOT_GIVEN : same(String(r.meetingsPerMonth)),
    },
    {
      label: t('Meetings in the last 6 months', 'ಕಳೆದ 6 ತಿಂಗಳ ಸಭೆಗಳು', 'पिछले 6 महीनों में बैठकें'),
      value: r?.meetingsLast6Months === null || r?.meetingsLast6Months === undefined ? NOT_GIVEN : same(String(r.meetingsLast6Months)),
    },
    { label: t('Books up to date', 'ಲೆಕ್ಕ ಪುಸ್ತಕಗಳು ಸರಿಯಾಗಿವೆ', 'किताबें अद्यतन'), value: yesNo(r?.booksUpdated) },
    { label: t('Members repay on time', 'ಸದಸ್ಯರು ಸಮಯಕ್ಕೆ ಮರುಪಾವತಿ', 'सदस्य समय पर चुकाती हैं'), value: yesNo(r?.repayingOnTime) },
  ];
  return {
    section: { id: 'group' as const, title: t('Your group', 'ನಿಮ್ಮ ಸಂಘ', 'आपका समूह'), fields },
    // For the lender's system: ids and values only.
    data: {
      groupId: info.groupId,
      kind: info.kind,
      formedOn: info.formedOn,
      womenOnly: info.womenOnly,
      members: info.members.map((m) => ({ id: m.id, role: m.role, consented: m.consented })),
      records: r,
    },
  };
}
