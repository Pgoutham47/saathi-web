import type { SchemeVersionStatus } from "@/lib/api";

export const STATUS_LABEL: Record<SchemeVersionStatus, string> = {
  draft: "Draft",
  in_review: "Waiting for a check",
  live: "Live",
  retired: "Replaced",
  rejected: "Sent back",
};
