import type { MessageKey } from "@/i18n/messages";
import { ApiError } from "./api";

/** Turns a failed call into a message the person can act on. */
export function errorKey(error: unknown, byStatus: Partial<Record<number, MessageKey>> = {}): MessageKey {
  if (!(error instanceof ApiError)) return "generic";
  if (error.status === 0) return "network";
  if (error.status === 429) return "tooMany";
  return byStatus[error.status] ?? "generic";
}
