import type { Text } from "./api";

/** Phase 5: the agent's to-do list for an application. */
export type TodoKind = "missing_documents" | "income_proof" | "approval" | "lender_request" | "lender_reply" | "scheme_window" | "next_option";

export interface TodoItem {
  id: string;
  kind: TodoKind;
  waitingOn: "applicant" | "lender" | "agency";
  step: "open" | "reminded" | "followed_up" | "escalated";
  missing: string[];
  schemeId: string | null;
  opens: string | null;
  openedAt: string;
}

/** After a rejection: why, and the next option the rules engine suggests. */
export interface NextOptionView {
  previousAmount: number | null;
  rejected: {
    path: "scheme" | "bank_loan";
    schemeId: string | null;
    schemeName: Text | null;
    by: string | null;
    reason: string;
    note: string | null;
    decidedAt: string | null;
  };
  suggestion: { path: "scheme" | "bank_loan"; schemeId: string | null; status: "eligible" | "maybe" | null; name: Text | null; benefit: Text | null } | null;
}
