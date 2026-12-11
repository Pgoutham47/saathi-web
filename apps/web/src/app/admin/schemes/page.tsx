"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StaffMessage, StaffShell } from "@/components/staff-shell";
import { Card, ErrorText } from "@/components/ui";
import { api, getMe, type Me, type SchemeVersionRow } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { STATUS_LABEL } from "./status";

/**
 * Admin: every scheme and its rule versions. Staff tools are in English for now.
 * Versions waiting for a check come first; an admin can't check their own.
 */
export default function SchemesAdminPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [me, setMe] = useState<Me | null>(null);
  const [rows, setRows] = useState<SchemeVersionRow[] | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    getMe()
      .then(async (found) => {
        if (!found || found.user.role !== "admin") return router.replace("/staff");
        setMe(found);
        setRows(await api<SchemeVersionRow[]>("/admin/schemes"));
      })
      .catch((e) => setError(errorKey(e)));
  }, [router]);

  if (!rows || !me) return <StaffMessage me={me}>{error && <ErrorText>{t(error)}</ErrorText>}</StaffMessage>;

  const waiting = rows.filter((r) => r.status === "in_review");
  const rest = rows.filter((r) => r.status !== "in_review");

  return (
    <StaffShell me={me}>
      <h1 className="text-2xl font-bold">Scheme rules</h1>
      <p className="text-ink-soft">
        A rule goes live only after a second admin, not its author, compares every condition with its official source.
      </p>

      <Card>
        <h2 className="mb-3 text-lg font-semibold">Waiting for a check ({waiting.length})</h2>
        <VersionList rows={waiting} me={me} />
      </Card>
      <Card>
        <h2 className="mb-3 text-lg font-semibold">All versions</h2>
        <VersionList rows={rest} me={me} />
      </Card>
    </StaffShell>
  );
}

function VersionList({ rows, me }: { rows: SchemeVersionRow[]; me: Me }) {
  if (!rows.length) return <p className="text-ink-soft">None.</p>;
  return (
    <ul className="flex flex-col divide-y divide-line">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center justify-between gap-3 py-2">
          <Link href={`/admin/schemes/${r.id}`} className="text-brand underline underline-offset-4">
            {r.name} · v{r.version}
          </Link>
          <span className="text-sm text-ink-soft">
            {STATUS_LABEL[r.status]}
            {r.createdBy === me.user.id ? " · yours" : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}
