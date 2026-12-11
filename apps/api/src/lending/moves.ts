import type { LendingFileStatus, OrganisationKind } from '../db/schema.js';

/** What an officer can do to a file, and from which statuses. See docs/notes/phase4-contract.md. */
export type DeskAction = 'ask' | 'decide' | 'offer' | 'loan' | 'subsidy_approve' | 'subsidy_release' | 'repayment';

const OPEN: LendingFileStatus[] = ['received', 'waiting_on_applicant', 'reply_received'];

const ALLOWED: Record<DeskAction, { from: LendingFileStatus[]; desk?: OrganisationKind }> = {
  ask: { from: OPEN },
  decide: { from: OPEN },
  offer: { from: ['approved', 'offer_declined'], desk: 'lender' },
  loan: { from: ['offer_accepted'], desk: 'lender' },
  subsidy_approve: { from: ['approved'], desk: 'agency' },
  subsidy_release: { from: ['subsidy_approved'], desk: 'agency' },
  repayment: { from: ['loan_given', 'subsidy_released'] },
};

export function canDo(action: DeskAction, status: LendingFileStatus, desk: OrganisationKind): boolean {
  const rule = ALLOWED[action];
  return rule.from.includes(status) && (!rule.desk || rule.desk === desk);
}

/** After an answer: back with the officer once nothing is left open. */
export function statusAfterReply(openLeft: number): LendingFileStatus {
  return openLeft > 0 ? 'waiting_on_applicant' : 'reply_received';
}

/** Who has to act next. */
export function waitingOn(status: LendingFileStatus, desk: OrganisationKind): 'applicant' | 'officer' | 'admin' | null {
  if (status === 'unrouted') return 'admin';
  if (status === 'waiting_on_applicant' || status === 'offer_pending') return 'applicant';
  if (status === 'received' || status === 'reply_received') return 'officer';
  if (status === 'approved' || status === 'offer_accepted') return 'officer';
  if (status === 'subsidy_approved' && desk === 'agency') return 'officer';
  return null;
}

export function isDecided(status: LendingFileStatus) {
  return !OPEN.includes(status) && status !== 'unrouted';
}
