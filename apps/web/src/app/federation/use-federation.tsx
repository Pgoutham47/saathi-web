"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { refusalKey } from "@/components/group-ui";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe, type Me } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import type { FederationOverview } from "@/lib/groups-api";

/** The federation an admin opened, kept for this browser tab so the Groups and Helpers tabs show the same one. */
const ADMIN_CODE = "saathi.federationCode";

/** For an admin: remember which federation to show, so its dashboard opens on it. */
export function chooseFederation(code: string) {
  sessionStorage.setItem(ADMIN_CODE, code);
}

/**
 * The signed-in federation (or an admin looking at one) and its overview, for the federation's screens.
 * Anyone else is sent to the staff page.
 */
export function useFederation() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [overview, setOverview] = useState<FederationOverview | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback((federationCode?: string) => {
    setError(null);
    setLoading(true);
    api<FederationOverview>(`/federation/overview${federationCode ? `?code=${encodeURIComponent(federationCode)}` : ""}`)
      .then((found) => {
        setOverview(found);
        if (federationCode) sessionStorage.setItem(ADMIN_CODE, federationCode);
      })
      .catch((e) => setError(refusalKey(e) ?? errorKey(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    getMe()
      .then((found) => {
        if (!found) return router.replace("/staff");
        if (found.user.role !== "federation" && found.user.role !== "admin") return router.replace("/staff");
        setMe(found);
        if (found.user.role === "federation") return load();
        // An admin picks the federation from the list first; the last one opened in this tab comes back.
        const code = sessionStorage.getItem(ADMIN_CODE);
        if (code) load(code);
        else router.replace("/admin/federations");
      })
      .catch((e) => {
        setError(errorKey(e));
        setLoading(false);
      });
  }, [router, load]);

  const isAdmin = me?.user.role === "admin";
  /** Reload after a change, keeping the federation an admin opened. */
  const reload = useCallback(() => load(isAdmin ? overview?.federation.code : undefined), [load, isAdmin, overview]);

  return { me, overview, error, loading, isAdmin, load, reload };
}

/** For an admin looking at a federation: the way back to the list of all of them. */
export function AllFederationsLink() {
  return (
    <Link href="/admin/federations" className="inline-flex min-h-11 items-center gap-1 self-start font-medium text-brand underline underline-offset-4">
      ← All federations
    </Link>
  );
}
