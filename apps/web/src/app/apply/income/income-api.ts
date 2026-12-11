import { ApiError, type Text } from "@/lib/api";

/** Phase 2: what GET /applications/:id/income returns. */

export type TrustLevel = "high" | "medium" | "low" | "not_usable";
export type CheckResult = "pass" | "warn" | "fail" | "unknown";
export type PhotoKind = "shg_book" | "dairy_slip" | "bill" | "passbook" | "other";

export interface IncomeReason {
  id: string;
  tone: "ok" | "warn" | "bad" | "info";
  text: Text;
}

export interface IncomeSummary {
  status: "none" | "photos_only" | "ready";
  trust: TrustLevel | null;
  source: "bank_statement" | "upi_statement" | null;
  monthlyIncome: number | null;
  weakestMonth: { month: string; income: number } | null;
  moneyOut: number | null;
  months: { month: string; income: number; out: number; steady: boolean }[];
  payers: number;
  safeInstalment: number | null;
  safeLoanAmount: number | null;
  monthlyExpenses: number | null;
  assumptions: { instalmentSharePercent: number | null; ratePercent: number; months: number; existingLoanMonthlyCost: number };
  reasons: IncomeReason[];
}

export interface IncomeDocument {
  id: string;
  kind: "bank_statement" | "upi_statement" | "photo";
  photoKind: PhotoKind | null;
  status: string;
  fileName: string;
  mimeType: string;
  institution: string | null;
  accountLast4: string | null;
  from: string | null;
  to: string | null;
  transactions: number;
  signature: { state: "valid" | "invalid" | "none" | "not_pdf"; signer: string | null; chain: string | null } | null;
  checks: { id: string; result: CheckResult }[];
  createdAt: string;
}

export interface IncomeView {
  application: { id: string };
  summary: IncomeSummary;
  documents: IncomeDocument[];
  supported: { id: string; institution: string; source: "bank" | "upi_app" }[];
}

/** Why an upload was refused, as the API says it. */
export class UploadError extends ApiError {
  constructor(status: number, message: string, public readonly institution: string | null, public readonly hint: string | null) {
    super(status, message);
  }
}

/** Sends one file as multipart form data (the JSON helper can't). */
export async function uploadIncomeFile(applicationId: string, file: File, fields: Record<string, string | undefined>): Promise<IncomeView> {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) if (value) form.append(key, value);
  form.append("file", file);
  let res: Response;
  try {
    res = await fetch(`/api/applications/${applicationId}/income/documents`, { method: "POST", body: form, credentials: "same-origin", cache: "no-store" });
  } catch {
    throw new UploadError(0, "network", null, null);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new UploadError(res.status, String(body?.message ?? res.statusText), body?.institution ?? null, body?.hint ?? null);
  return body as IncomeView;
}
