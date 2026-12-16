import type { Language } from "./api";

/** Phase 6: groups (SHGs and group enterprises), helpers acting with consent, and the federation view. */

export type GroupKind = "shg" | "enterprise";
export type MemberRole = "leader" | "secretary" | "treasurer" | "member";
export type HelperKind = "cyber_cafe" | "crp" | "bank_mitra" | "shg_leader" | "other";
export type ActingAs = "helper" | "group_leader";

export const MEMBER_ROLES: MemberRole[] = ["leader", "secretary", "treasurer", "member"];
export const HELPER_KINDS: HelperKind[] = ["cyber_cafe", "crp", "bank_mitra", "shg_leader", "other"];

/** Where one applicant's latest application stands (ids, codes and dates only). */
export interface ApplicationSummary {
  applicationId: string;
  stage: "interview" | "results" | "chosen";
  path: "scheme" | "bank_loan" | null;
  schemeId: string | null;
  fileStatus: string | null;
  waitingFor: { kind: string; step: string; daysWaiting: number }[];
  alerts: { id: string; reason: string; waitingOn: "applicant" | "lender" | "agency"; daysWaiting: number }[];
  stuck: boolean;
  daysWaiting: number;
  updatedAt: string;
}

export interface GroupRecords {
  savings: number | null;
  internalLoans: number | null;
  meetingsPerMonth: number | null;
  meetingsLast6Months: number | null;
  booksUpdated: boolean | null;
  repayingOnTime: boolean | null;
}

export interface GroupMember {
  id: string;
  name: string;
  role: MemberRole;
  consented: boolean;
  /** Last 4 digits of the phone she said yes from (one phone, one member). */
  phoneEnding?: string | null;
}

export interface GroupView {
  group: {
    id: string;
    applicantId: string;
    name: string;
    kind: GroupKind;
    district: string | null;
    area: "rural" | "urban" | null;
    formedOn: string | null;
    monthsActive: number | null;
    womenOnly: boolean;
    federation: { code: string; name: string } | null;
    role: string;
  };
  members: GroupMember[];
  records: GroupRecords | null;
  readiness: {
    activeSixMonths: boolean | null;
    meetsRegularly: boolean | null;
    booksUpdated: boolean | null;
    lendsToMembers: boolean | null;
    repayingOnTime: boolean | null;
  };
  helpers: { id: string; status: "pending" | "active"; method: "otp" | "own_device" | null; name: string | null; consentedAt: string | null }[];
  summary: ApplicationSummary | null;
}

export interface GroupListItem {
  id: string;
  name: string;
  kind: GroupKind;
  role: "leader" | "helper";
  summary: ApplicationSummary | null;
}

export interface GroupBody {
  name: string;
  kind: GroupKind;
  district: string;
  area?: "rural" | "urban";
  formedOn?: string;
  womenOnly: boolean;
  federationCode?: string;
  members: { id?: string; name: string; role: MemberRole }[];
  records?: Partial<GroupRecords>;
}

export interface HelperClient {
  linkId: string;
  applicantId: string;
  kind: "group" | "person";
  groupId: string | null;
  name: string | null;
  phone: string | null;
  since: string | null;
  summary: ApplicationSummary | null;
}

export interface MyHelper {
  linkId: string;
  name: string | null;
  kind: HelperKind | null;
  status: "pending" | "active" | "paused";
  method: "otp" | "own_device" | null;
  since: string;
}

export interface Acting {
  applicantId: string;
  as: ActingAs;
  name: string | null;
}

export interface OverviewItem {
  kind: "group" | "person";
  applicantId: string;
  groupId: string | null;
  name: string | null;
  groupKind: GroupKind | null;
  members: number | null;
  district: string | null;
  leaderName: string | null;
  helperName: string | null;
  summary: ApplicationSummary | null;
}

export interface FederationOverview {
  federation: { code: string; name: string; district: string | null };
  counts: { groups: number; people: number; stuck: number; sent: number };
  helpers: { id: string; name: string | null; clients: number }[];
  items: OverviewItem[];
}

type Words = Record<Language, string>;

/** Karnataka's districts, the same keys and names the API uses. */
export const DISTRICTS: [string, Words][] = [
  ["bagalkot", { en: "Bagalkot", kn: "ಬಾಗಲಕೋಟೆ", hi: "बागलकोट" }],
  ["ballari", { en: "Ballari", kn: "ಬಳ್ಳಾರಿ", hi: "बल्लारी" }],
  ["belagavi", { en: "Belagavi", kn: "ಬೆಳಗಾವಿ", hi: "बेलगावी" }],
  ["bengaluru_rural", { en: "Bengaluru Rural", kn: "ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ", hi: "बेंगलुरु ग्रामीण" }],
  ["bengaluru_urban", { en: "Bengaluru Urban", kn: "ಬೆಂಗಳೂರು ನಗರ", hi: "बेंगलुरु शहरी" }],
  ["bengaluru_south", { en: "Bengaluru South (Ramanagara)", kn: "ಬೆಂಗಳೂರು ದಕ್ಷಿಣ (ರಾಮನಗರ)", hi: "बेंगलुरु दक्षिण (रामनगर)" }],
  ["bidar", { en: "Bidar", kn: "ಬೀದರ್", hi: "बीदर" }],
  ["chamarajanagar", { en: "Chamarajanagar", kn: "ಚಾಮರಾಜನಗರ", hi: "चामराजनगर" }],
  ["chikkaballapur", { en: "Chikkaballapur", kn: "ಚಿಕ್ಕಬಳ್ಳಾಪುರ", hi: "चिक्कबल्लापुर" }],
  ["chikkamagaluru", { en: "Chikkamagaluru", kn: "ಚಿಕ್ಕಮಗಳೂರು", hi: "चिक्कमगलूरु" }],
  ["chitradurga", { en: "Chitradurga", kn: "ಚಿತ್ರದುರ್ಗ", hi: "चित्रदुर्ग" }],
  ["dakshina_kannada", { en: "Dakshina Kannada", kn: "ದಕ್ಷಿಣ ಕನ್ನಡ", hi: "दक्षिण कन्नड़" }],
  ["davanagere", { en: "Davanagere", kn: "ದಾವಣಗೆರೆ", hi: "दावणगेरे" }],
  ["dharwad", { en: "Dharwad", kn: "ಧಾರವಾಡ", hi: "धारवाड़" }],
  ["gadag", { en: "Gadag", kn: "ಗದಗ", hi: "गदग" }],
  ["hassan", { en: "Hassan", kn: "ಹಾಸನ", hi: "हासन" }],
  ["haveri", { en: "Haveri", kn: "ಹಾವೇರಿ", hi: "हावेरी" }],
  ["kalaburagi", { en: "Kalaburagi", kn: "ಕಲಬುರಗಿ", hi: "कलबुर्गी" }],
  ["kodagu", { en: "Kodagu", kn: "ಕೊಡಗು", hi: "कोडगु" }],
  ["kolar", { en: "Kolar", kn: "ಕೋಲಾರ", hi: "कोलार" }],
  ["koppal", { en: "Koppal", kn: "ಕೊಪ್ಪಳ", hi: "कोप्पल" }],
  ["mandya", { en: "Mandya", kn: "ಮಂಡ್ಯ", hi: "मंड्या" }],
  ["mysuru", { en: "Mysuru", kn: "ಮೈಸೂರು", hi: "मैसूरु" }],
  ["raichur", { en: "Raichur", kn: "ರಾಯಚೂರು", hi: "रायचूर" }],
  ["shivamogga", { en: "Shivamogga", kn: "ಶಿವಮೊಗ್ಗ", hi: "शिवमोग्गा" }],
  ["tumakuru", { en: "Tumakuru", kn: "ತುಮಕೂರು", hi: "तुमकुरु" }],
  ["udupi", { en: "Udupi", kn: "ಉಡುಪಿ", hi: "उडुपी" }],
  ["uttara_kannada", { en: "Uttara Kannada", kn: "ಉತ್ತರ ಕನ್ನಡ", hi: "उत्तर कन्नड़" }],
  ["vijayapura", { en: "Vijayapura", kn: "ವಿಜಯಪುರ", hi: "विजयपुरा" }],
  ["vijayanagara", { en: "Vijayanagara", kn: "ವಿಜಯನಗರ", hi: "विजयनगर" }],
  ["yadgir", { en: "Yadgir", kn: "ಯಾದಗಿರಿ", hi: "यादगीर" }],
  ["outside_karnataka", { en: "Outside Karnataka", kn: "ಕರ್ನಾಟಕದ ಹೊರಗೆ", hi: "कर्नाटक से बाहर" }],
];

export const districtWords = (key: string | null, language: Language) => DISTRICTS.find(([k]) => k === key)?.[1][language] ?? key ?? "";
