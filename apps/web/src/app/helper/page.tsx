"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell, Icon, LinkButton, ShellMessage, initials, useDesktop } from "@/components/app-shell";
import { refusalKey, SummaryLine } from "@/components/group-ui";
import { Badge, Button, Card, EmptyState, ErrorText, Stat, buttonClass } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import type { HelperClient } from "@/lib/groups-api";
import { useHelper } from "./use-helper";

interface Clients {
  clients: HelperClient[];
  pending: { linkId: string; phone: string | null; requestedAt: string }[];
}

/**
 * A helper's People tab (a cyber café, a CRP, a bank mitra): the people who said yes, and the way to add someone new.
 * On a laptop: figures at the top, everyone in one searchable table, and who still has to say yes beside it.
 */
export default function HelperPage() {
  const router = useRouter();
  const { t, ready } = useLanguage();
  const desktop = useDesktop();
  const { me, error: meError } = useHelper();
  const [data, setData] = useState<Clients | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!me) return;
    api<Clients>("/helpers/clients")
      .then(setData)
      .catch((e) => setError(refusalKey(e) ?? errorKey(e)));
  }, [me]);

  async function workOn(linkId: string) {
    setBusy(true);
    setError(null);
    try {
      await api(`/helpers/clients/${linkId}/act`, { method: "POST" });
      router.push("/home");
    } catch (e) {
      setError(refusalKey(e) ?? errorKey(e));
      setBusy(false);
    }
  }

  const failed = meError ?? error;
  if (!ready || !me || (!data && !failed)) {
    return (
      <ShellMessage tab="people" nav="helper">
        {failed && <ErrorText>{t(failed)}</ErrorText>}
      </ShellMessage>
    );
  }

  if (desktop) {
    return (
      <AppShell title={t("gHelperTitle")} tab="people" nav="helper" width="wide">
        <div className="flex items-start justify-between gap-6">
          <p className="max-w-2xl text-lg text-ink-soft">{t("gHelperIntro")}</p>
          <Link href="/helper/add" className={`${buttonClass("primary", "md", false)} shrink-0 px-5`}>
            <Icon d="M12 5v14M5 12h14" className="size-5" />
            {t("gAddPerson")}
          </Link>
        </div>
        <ErrorText>{error && t(error)}</ErrorText>
        {data && <PeopleBoard data={data} busy={busy} onWorkOn={workOn} />}
      </AppShell>
    );
  }

  return (
    <AppShell title={t("gHelperTitle")} tab="people" nav="helper" width="wide" action={<LinkButton href="/helper/add">{t("gAddPerson")}</LinkButton>}>
      <p className="text-ink-soft">{t("gHelperIntro")}</p>
      <ErrorText>{error && t(error)}</ErrorText>

      {data && data.clients.length === 0 && data.pending.length === 0 && <EmptyState title={t("gNoClients")} icon="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM1 21a8 8 0 0 1 16 0M17 3.5a4 4 0 0 1 0 7M19 14a7 7 0 0 1 4 7" />}

      <ul className="grid gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-3">
        {data?.clients.map((c) => (
          <li key={c.linkId}>
            <Card className="flex h-full flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-lg font-semibold">{c.name ?? c.phone ?? "—"}</h2>
                <span className="text-sm text-ink-soft">{c.kind === "group" ? t("gClientGroup") : t("gClientPerson")}</span>
              </div>
              {c.phone && <p className="text-sm text-ink-soft">{c.phone}</p>}
              <SummaryLine summary={c.summary} />
              <Button variant="secondary" className="lg:mt-auto" disabled={busy} onClick={() => workOn(c.linkId)}>
                {t("gWorkOn")}
              </Button>
              {c.groupId && (
                <Link href={`/group/${c.groupId}`} className="text-brand underline underline-offset-4">
                  {t("gEditGroup")}
                </Link>
              )}
            </Card>
          </li>
        ))}
      </ul>

      {data && data.pending.length > 0 && (
        <Card className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{t("gPending")}</h2>
          <p className="text-sm text-ink-soft">{t("gPendingHint")}</p>
          <ul className="flex flex-col divide-y divide-line">
            {data.pending.map((p) => (
              <li key={p.linkId} className="py-2">
                {p.phone}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </AppShell>
  );
}

/** The laptop view: figures, the searchable table of everyone helped, and the people still to say yes. */
function PeopleBoard({ data, busy, onWorkOn }: { data: Clients; busy: boolean; onWorkOn: (linkId: string) => void }) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const { clients, pending } = data;

  const words = query.trim().toLowerCase();
  const digits = words.replace(/\D/g, "");
  const shown = words
    ? clients.filter((c) => (c.name ?? "").toLowerCase().includes(words) || (digits.length > 0 && (c.phone ?? "").replace(/\D/g, "").includes(digits)))
    : clients;
  // Stuck first, so what needs a hand is at the top.
  const sorted = [...shown].sort((a, b) => Number(!!b.summary?.stuck) - Number(!!a.summary?.stuck));

  const figures = [
    ["gFedPeople", clients.filter((c) => c.kind === "person").length, "plain"],
    ["gFedGroups", clients.filter((c) => c.kind === "group").length, "plain"],
    ["gFedStuck", clients.filter((c) => c.summary?.stuck).length, "warn"],
    ["gFedSent", clients.filter((c) => c.summary?.fileStatus).length, "brand"],
  ] as const;

  return (
    <>
      <div className="grid grid-cols-4 gap-4">
        {figures.map(([label, value, tone]) => (
          <Stat key={label} value={value} label={t(label)} tone={value > 0 ? tone : "plain"} />
        ))}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <div className="flex items-center gap-3 border-b border-line px-5 py-4">
            <label className="relative flex-1">
              <span className="sr-only">{t("gSearchPeople")}</span>
              <Icon d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-faint" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("gSearchPeople")}
                className="field !min-h-11 bg-paper !pl-10 focus:bg-white"
              />
            </label>
          </div>

          {clients.length === 0 ? (
            <div className="p-5">
              <EmptyState title={t("gNoClients")} icon="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM1 21a8 8 0 0 1 16 0M17 3.5a4 4 0 0 1 0 7M19 14a7 7 0 0 1 4 7">
                {t("gHelperIntro")}
              </EmptyState>
            </div>
          ) : sorted.length === 0 ? (
            <p className="px-5 py-10 text-center text-ink-soft">{t("gNoMatch")}</p>
          ) : (
            <table className="w-full text-left">
              <thead className="bg-paper/70 text-xs font-semibold tracking-wide text-ink-soft uppercase">
                <tr>
                  <th className="px-5 py-3 font-semibold">{t("gColName")}</th>
                  <th className="px-3 py-3 font-semibold">{t("gColType")}</th>
                  <th className="px-3 py-3 font-semibold">{t("gColApplication")}</th>
                  <th className="px-5 py-3">
                    <span className="sr-only">{t("gWorkOn")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sorted.map((c) => (
                  <tr key={c.linkId} className={`align-top transition-colors hover:bg-brand-tint/40 ${c.summary?.stuck ? "bg-danger-soft/40" : ""}`}>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand">
                          {c.name ? initials(c.name) : "?"}
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate font-semibold">{c.name ?? c.phone ?? "—"}</span>
                          {c.phone && c.name && <span className="text-sm text-ink-soft">{c.phone}</span>}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-4">
                      <Badge tone="neutral">{c.kind === "group" ? t("gClientGroup") : t("gClientPerson")}</Badge>
                    </td>
                    <td className="px-3 py-4 text-[15px]">
                      <SummaryLine summary={c.summary} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col items-end gap-2">
                        <Button variant="secondary" size="sm" className="w-auto whitespace-nowrap" disabled={busy} onClick={() => onWorkOn(c.linkId)}>
                          {t("gWorkOn")}
                        </Button>
                        {c.groupId && (
                          <Link href={`/group/${c.groupId}`} className="text-sm font-medium whitespace-nowrap text-brand hover:underline">
                            {t("gEditGroup")}
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <div className="xl:sticky xl:top-28">
          <Card className="flex flex-col gap-3 p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{t("gPending")}</h2>
              {pending.length > 0 && <Badge tone="warn">{pending.length}</Badge>}
            </div>
            <p className="text-sm text-ink-soft">{t("gPendingHint")}</p>
            {pending.length > 0 && (
              <ul className="flex flex-col divide-y divide-line">
                {pending.map((p) => (
                  <li key={p.linkId} className="flex items-center gap-3 py-2.5">
                    <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-note text-warn">
                      <Icon d="M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" className="size-4" />
                    </span>
                    <span className="font-medium">{p.phone}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
