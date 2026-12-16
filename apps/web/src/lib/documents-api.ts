import { ApiError, type ApplicationChoice, type Text } from "./api";

/** Phase 3: documents, Udyam, the application file and applying online. */

export interface DocumentView {
  id: string;
  kind: string;
  kindLabel: Text;
  status: "accepted" | "rejected";
  reason: Text | null;
  aadhaar: string | null;
  nameCheck: "matched" | "not_checked" | null;
  checkedBy: "claude" | "none";
  createdAt: string;
}

export interface ChecklistItem {
  id: string;
  label: Text;
  hint: Text | null;
  required: boolean;
  status: "done" | "missing" | "rejected" | "income_step";
  kinds: { kind: string; label: Text }[];
  accepted: DocumentView[];
  reusable: { id: string; label: Text; addedAt: string }[];
  lastRejected: DocumentView | null;
}

export interface DocumentsView {
  name: string | null;
  checkedBy: "claude" | "none";
  choice: ApplicationChoice;
  checklist: ChecklistItem[];
  documents: DocumentView[];
  missing: string[];
  complete: boolean;
}

export interface UploadResult extends DocumentsView {
  accepted: boolean;
  reason: Text | null;
  document?: DocumentView;
}

export interface FileSection {
  id: string;
  title: Text;
  fields: { label: Text; value: Text; note?: "missing" | "masked" | "checked" }[];
}

export interface FileView {
  applicationId: string;
  sections: FileSection[];
  digest: string;
  missing: string[];
  incomeAdded: boolean;
  /** The income detective is still writing: its story joins the file when done. */
  storyWorking: boolean;
  canApprove: boolean;
  approval: { approvedAt: string; current: boolean } | null;
  sentAt: string | null;
  /** Sent, but not with a bank or office yet: none is set up for this district, so Saathi's team routes it. */
  waitingForOffice: boolean;
}

export interface UdyamView {
  status: "registered" | "not_registered" | null;
  number: string | null;
  guide: { portal: string; why: Text; free: Text; needs: Text[]; steps: Text[]; noPan: Text; never: Text };
}

export interface PortalView {
  portal: "jansamarth" | "pmegp" | "scheme_site" | "bank";
  url: string;
  steps: Text[];
  approved: boolean;
  details: FileSection[];
}

/** Pictures the phone can open and redraw (to cover an Aadhaar number). */
export const COVERABLE = ["image/jpeg", "image/png", "image/webp"];

/**
 * Uploads one document photo or file (multipart, so not through `api`).
 * `masked`: an Aadhaar photo whose first 8 digits were covered on the phone (AadhaarCover); the API refuses one without it.
 */
export async function uploadDocument(applicationId: string, kind: string, file: Blob, fileName: string, { masked = false }: { masked?: boolean } = {}): Promise<UploadResult> {
  const form = new FormData();
  form.append("kind", kind);
  form.append("masked", String(masked));
  form.append("file", file, fileName);
  let res: Response;
  try {
    res = await fetch(`/api/applications/${applicationId}/documents`, { method: "POST", body: form, credentials: "same-origin", cache: "no-store" });
  } catch {
    throw new ApiError(0, "network");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(res.status, body?.message ?? res.statusText);
  }
  return (await res.json()) as UploadResult;
}
