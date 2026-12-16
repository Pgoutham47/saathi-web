import type { Language, Text } from "./api";
import type { FileSection } from "./documents-api";

/** Phase 4: the applicant's status and the lender's and agency's desk. */

export type LendingStatus =
  | "unrouted"
  | "received"
  | "waiting_on_applicant"
  | "reply_received"
  | "approved"
  | "rejected"
  | "offer_pending"
  | "offer_accepted"
  | "offer_declined"
  | "loan_given"
  | "subsidy_approved"
  | "subsidy_released";

export type Desk = "lender" | "agency";
export type Details = Record<string, string | number | boolean | null> | null;

export interface ApplicantRequest {
  id: string;
  round: number;
  kind: "document" | "question";
  documentKind: string | null;
  document: Text | null;
  note: string | null;
  status: "open" | "answered";
  askedAt: string;
  answeredAt: string | null;
  replyText: string | null;
  repliedWithDocument: boolean;
}

export interface BankTerms {
  principal: number;
  annualRate: number;
  deductedFees: number;
  separateFees: number;
  months: number;
  instalment: number;
  finalInstalment: number;
  firstDue: string;
}

export interface BankOffer {
  id: number;
  terms: BankTerms;
  netReceived: number;
  repayments: number;
  totalCost: number;
  accepted: boolean | null;
  slowMonth: { month: string; receipts: number; expenses: number } | null;
}

export type ApplicantStatus =
  | { applicationId: string; sent: false }
  | {
      applicationId: string;
      sent: true;
      status: LendingStatus;
      desk: Desk;
      organisation: { name: string } | null;
      approvedAt: string;
      sentAt: string;
      steps: { id: string; type: string; at: string; details: Details; request: ApplicantRequest | null }[];
      openRequests: ApplicantRequest[];
      decision: {
        rejectionReason: string | null;
        rejectionNote: string | null;
        loanAmount: number | null;
        loanGivenOn: string | null;
        subsidyAmount: number | null;
        subsidyReleasedOn: string | null;
      };
      offer: BankOffer | null;
      mayRespond: boolean;
      repaymentConsent: { given: boolean; at: string | null };
    };

export interface FileFigures {
  rounds: number;
  roundDays: number[];
  daysOpen: number;
  daysToDecision: number | null;
}

export interface Organisation {
  id: string;
  kind: Desk;
  code: string;
  name: string;
  district: string | null;
}

export interface InboxFile {
  id: string;
  applicantName: string | null;
  path: "scheme" | "bank_loan";
  schemeId: string | null;
  schemeName: string | null;
  amount: number | null;
  district: string | null;
  status: LendingStatus;
  waitingOn: "officer" | "applicant" | "admin" | null;
  openRequests: number;
  receivedAt: string;
  figures: FileFigures;
}

export interface Inbox {
  organisation: Organisation;
  files: InboxFile[];
  totals: {
    files: number;
    decided: number;
    waitingOnApplicant: number;
    totalRounds: number;
    averageRounds: number | null;
    averageDaysToDecision: number | null;
    filesWithNoRounds: number;
  };
}

export interface DeskRequest {
  id: string;
  round: number;
  kind: "document" | "question";
  documentKind: string | null;
  documentLabel: string | null;
  note: string | null;
  status: "open" | "answered";
  askedAt: string;
  answeredAt: string | null;
  replyText: string | null;
  replyDocumentId: string | null;
}

export interface DeskFile {
  id: string;
  organisation: Organisation;
  applicant: { name: string | null; phone: string | null; language: Language };
  path: "scheme" | "bank_loan";
  schemeId: string | null;
  schemeName: string | null;
  district: string | null;
  status: LendingStatus;
  waitingOn: InboxFile["waitingOn"];
  desk: Desk;
  receivedAt: string;
  decidedAt: string | null;
  approvedAt: string;
  sections: FileSection[];
  /** The income detective's story, as the applicant approved it. */
  incomeStory: {
    summary: { en: string };
    points: { claim: { en: string }; strength: "strong" | "medium" | "weak"; proof: string[] }[];
    concerns: { text: { en: string }; proof: string[] }[];
    answers: { question: { en: string }; answer: string }[];
    writtenAt: string;
  } | null;
  income: {
    status: "photos_only" | "ready";
    trust: "high" | "medium" | "low" | "not_usable" | null;
    source: string | null;
    monthlyIncome: number | null;
    weakestMonth: { month: string; income: number } | null;
    moneyOut: number | null;
    payers: number;
    months: { month: string; income: number; out: number; steady: boolean }[];
    safeInstalment: number | null;
    safeLoanAmount: number | null;
    reasons: { id: string; tone: "ok" | "warn" | "bad" | "info"; text: Text }[];
  } | null;
  guarantee: { scheme: string; text: string } | null;
  documents: { id: string; kind: string; label: string; aadhaar: string | null; nameCheck: string | null; mimeType: string; addedAt: string }[];
  requests: DeskRequest[];
  decision: { rejectionReason: string | null; rejectionNote: string | null };
  offer: BankOffer | null;
  loan: { amount: number; on: string } | null;
  subsidy: { amount: number; approvedOn: string | null; releasedOn: string | null } | null;
  repayment: { consent: boolean; records: { months: number; outcome: "on_time" | "late"; recordedAt: string }[]; due: number[] };
  timeline: { id: number; type: string; at: string; actorRole: string; requestId: string | null; details: Details }[];
  figures: FileFigures;
  can: Record<"ask" | "decide" | "offer" | "loan" | "subsidy_approve" | "subsidy_release" | "repayment", boolean>;
}

export const DOCUMENT_KINDS = [
  "aadhaar",
  "pan",
  "voter_id",
  "driving_licence",
  "address_proof",
  "photo",
  "quotation",
  "project_report",
  "caste_certificate",
  "rural_certificate",
  "education_certificate",
  "business_proof",
  "udyam_certificate",
  "group_resolution",
  "business_accounts",
  "other",
] as const;

/** The document names officers pick from (the applicant sees them in their own language). */
export const DOCUMENT_LABELS: Record<(typeof DOCUMENT_KINDS)[number], string> = {
  aadhaar: "Aadhaar card",
  pan: "PAN card",
  voter_id: "Voter ID card",
  driving_licence: "Driving licence",
  address_proof: "Electricity bill, ration card or rent agreement",
  photo: "Passport-size photo",
  quotation: "Price quotation from the seller",
  project_report: "Project report",
  caste_certificate: "Caste certificate",
  rural_certificate: "Rural area certificate",
  education_certificate: "School or training certificate",
  business_proof: "Shop licence, vending certificate or trade licence",
  udyam_certificate: "Udyam certificate",
  group_resolution: "Group resolution (SHG)",
  business_accounts: "Balance sheet, profit and loss account or tax return",
  other: "Other document",
};

export const REJECTION_REASONS = ["income_too_low", "existing_loans", "credit_history", "documents", "not_eligible", "no_funds", "other"] as const;

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
