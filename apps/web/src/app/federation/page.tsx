"use client";

import Link from "next/link";
import { useState } from "react";
import { AppShell, Icon, ShellMessage, initials, useDesktop } from "@/components/app-shell";
import { peopleCount, SummaryLine } from "@/components/group-ui";
import { Badge, Card, EmptyState, ErrorText, Stat } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { districtWords, type FederationOverview, type OverviewItem } from "@/lib/groups-api";
import { AllFederationsLink, useFederation } from "./use-federation";

/**
 * A federation's Groups tab: its groups and its helpers' applications, stuck ones first.
 * On a laptop: figures, one table to search and filter, and the federation's helpers beside it.
 */
export default function FederationPage() {
  const { t, language, ready } = useLanguage();
  const { me, overview, error, loading, isAdmin } = useFederation();
  const desktop = useDesktop();

  if (!ready || !me || (loading && !overview)) {
    return (
      <ShellMessage tab="groups" nav="federation">
        {error && <ErrorText>{t(error)}</ErrorText>}
      </ShellMessage>
    );
  }

  if (desktop) {
    return (
      <AppShell title={t("gFedTitle")} tab="groups" nav="federation" width="wide">
        {isAdmin && <AllFederationsLink />}
        {overview && (
          <div className="flex flex-col gap-0.5">
            <h2 className="text-3xl font-bold tracking-tight">{overview.federation.name}</h2>
            {overview.federation.district && <p className="text-lg text-ink-soft">{districtWords(overview.federation.district, language)}</p>}
          </div>
        )}
        <ErrorText>{error && t(error)}</ErrorText>
        {overview && <FederationBoard overview={overview} />}
      </AppShell>
    );
  }

  return (
    <AppShell title={t("gFedTitle")} tab="groups" nav="federation" width="wide">
      {isAdmin && <AllFederationsLink />}
      {overview && <p className="text-ink-soft">{[overview.federation.name, districtWords(overview.federation.district, language)].filter(Boolean).join(" · ")}</p>}
      <ErrorText>{error && t(error)}</ErrorText>

      {overview && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            {(
              [
                ["gFedGroups", overview.counts.groups],
                ["gFedPeople", overview.counts.people],
                ["gFedStuck", overview.counts.stuck],
                ["gFedSent", overview.counts.sent],
              ] as const
            ).map(([label, value]) => (
              <Stat key={label} value={value} label={t(label)} tone={label === "gFedStuck" && value > 0 ? "warn" : "plain"} />
            ))}
          </div>

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">{t("gFedList")}</h2>
            {overview.items.length === 0 && <EmptyState title={t("gFedNone")} icon="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />}
            <ul className="grid gap-3 lg:grid-cols-2 lg:gap-4">
              {overview.items.map((item) => (
                <li key={item.applicantId}>
                  <Card className={`flex h-full flex-col gap-2 ${item.summary?.stuck ? "border-danger/40 ring-2 ring-danger/10" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-semibold">{item.name ?? "—"}</h3>
                      <Badge tone="neutral">{item.kind === "group" ? t("gClientGroup") : t("gClientPerson")}</Badge>
                    </div>
                    <p className="text-sm text-ink-soft">
                      {[
                        item.groupKind ? t(`gKind.${item.groupKind}`) : null,
                        item.members !== null ? t("gFedMembers", { n: String(item.members) }) : null,
                        item.district ? districtWords(item.district, language) : null,
                        item.leaderName ? t("gFedLeader", { name: item.leaderName }) : null,
                        item.helperName ? t("gFedHelper", { name: item.helperName }) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <SummaryLine summary={item.summary} />
                    {item.summary?.alerts.map((a) => (
                      <p key={a.id} className="rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger-dark">
                        {t(`gReason.${a.reason}` as MessageKey)} · {t(`gWaitingOn.${a.waitingOn}` as MessageKey)} · {t("gWaitingDays", { days: String(a.daysWaiting) })}
                      </p>
                    ))}
                    {item.groupId && (
                      <Link href={`/group/${item.groupId}`} className="self-start text-[15px] font-semibold text-brand hover:underline">
                        {t("gGroupsTitle")} →
                      </Link>
                    )}
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </AppShell>
  );
}

type Filter = "all" | "stuck" | "sent";

/** The laptop view: figures, the searchable and filterable table of applications, and the helpers beside it. */
function FederationBoard({ overview }: { overview: FederationOverview }) {
  const { t, language } = useLanguage();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const { counts, items, helpers } = overview;

  const words = query.trim().toLowerCase();
  const matches = (item: OverviewItem) =>
    !words || [item.name, item.leaderName, item.helperName, item.district ? districtWords(item.district, language) : null].some((w) => (w ?? "").toLowerCase().includes(words));
  const inFilter = (item: OverviewItem) => (filter === "stuck" ? !!item.summary?.stuck : filter === "sent" ? !!item.summary?.fileStatus : true);
  // The API sends stuck ones first; keep that order.
  const shown = items.filter((item) => matches(item) && inFilter(item));

  const filters: [Filter, MessageKey, number][] = [
    ["all", "gFilterAll", items.length],
    ["stuck", "gFedStuck", items.filter((i) => i.summary?.stuck).length],
    ["sent", "gFedSent", items.filter((i) => i.summary?.fileStatus).length],
  ];

  return (
    <>
      <div className="grid grid-cols-4 gap-4">
        <Stat value={counts.groups} label={t("gFedGroups")} />
        <Stat value={counts.people} label={t("gFedPeople")} />
        <Stat value={counts.stuck} label={t("gFedStuck")} tone={counts.stuck > 0 ? "warn" : "plain"} />
        <Stat value={counts.sent} label={t("gFedSent")} tone={counts.sent > 0 ? "brand" : "plain"} />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="fed-list" className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
            <h2 id="fed-list" className="sr-only">
              {t("gFedList")}
            </h2>
            <label className="relative min-w-60 flex-1">
              <span className="sr-only">{t("gSearchGroups")}</span>
              <Icon d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-faint" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("gSearchGroups")}
                className="field !min-h-11 bg-paper !pl-10 focus:bg-white"
              />
            </label>
            <div role="group" aria-label={t("gFedList")} className="flex gap-1 rounded-xl bg-paper p-1 ring-1 ring-line ring-inset">
              {filters.map(([id, label, n]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={filter === id}
                  onClick={() => setFilter(id)}
                  className={`flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[15px] transition-all ${
                    filter === id ? "bg-white font-semibold text-brand shadow-card ring-1 ring-line" : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {t(label)}
                  <span className={`rounded-full px-1.5 text-xs font-semibold ${id === "stuck" && n > 0 ? "bg-danger-soft text-danger-dark" : "bg-ink/[0.06] text-ink-soft"}`}>{n}</span>
                </button>
              ))}
            </div>
          </div>

          {items.length === 0 ? (
            <div className="p-5">
              <EmptyState title={t("gFedNone")} icon="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />
            </div>
          ) : shown.length === 0 ? (
            <p className="px-5 py-10 text-center text-ink-soft">{t("gNoMatch")}</p>
          ) : (
            <table className="w-full text-left">
              <thead className="bg-paper/70 text-xs font-semibold tracking-wide text-ink-soft uppercase">
                <tr>
                  <th className="px-5 py-3 font-semibold">{t("gColName")}</th>
                  <th className="px-3 py-3 font-semibold">{t("gColDetails")}</th>
                  <th className="px-3 py-3 font-semibold">{t("gColApplication")}</th>
                  <th className="px-5 py-3">
                    <span className="sr-only">{t("gOpenGroup")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((item) => (
                  <tr key={item.applicantId} className={`align-top transition-colors hover:bg-brand-tint/40 ${item.summary?.stuck ? "bg-danger-soft/40" : ""}`}>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand">
                          {item.name ? initials(item.name) : "?"}
                        </span>
                        <span className="flex min-w-0 flex-col items-start gap-1">
                          <span className="font-semibold">{item.name ?? "—"}</span>
                          <Badge tone="neutral">{item.groupKind ? t(`gKind.${item.groupKind}`) : item.kind === "group" ? t("gClientGroup") : t("gClientPerson")}</Badge>
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-4 text-sm text-ink-soft">
                      <div className="flex flex-col gap-0.5">
                        {item.members !== null && <span>{t("gFedMembers", { n: String(item.members) })}</span>}
                        {item.district && <span>{districtWords(item.district, language)}</span>}
                        {item.leaderName && <span>{t("gFedLeader", { name: item.leaderName })}</span>}
                        {item.helperName && <span>{t("gFedHelper", { name: item.helperName })}</span>}
                      </div>
                    </td>
                    <td className="px-3 py-4 text-[15px]">
                      <div className="flex flex-col gap-2">
                        <SummaryLine summary={item.summary} />
                        {item.summary?.alerts.map((a) => (
                          <p key={a.id} className="rounded-lg border border-danger/20 bg-danger-soft px-2.5 py-1.5 text-sm text-danger-dark">
                            {t(`gReason.${a.reason}` as MessageKey)} · {t(`gWaitingOn.${a.waitingOn}` as MessageKey)} · {t("gWaitingDays", { days: String(a.daysWaiting) })}
                          </p>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      {item.groupId && (
                        <Link href={`/group/${item.groupId}`} className="inline-flex items-center gap-1 text-sm font-semibold whitespace-nowrap text-brand hover:underline">
                          {t("gOpenGroup")}
                          <Icon d="M9 5l7 7-7 7" className="size-4" />
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <Card className="flex flex-col gap-3 p-6 xl:sticky xl:top-28">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{t("gFedHelpers")}</h2>
            <Badge tone="neutral">{helpers.length}</Badge>
          </div>
          {helpers.length === 0 ? (
            <p className="text-sm text-ink-soft">{t("gNoHelpers")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {helpers.map((h) => (
                <li key={h.id} className="flex items-center gap-3 py-2.5">
                  <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand">
                    {h.name ? initials(h.name) : "?"}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{h.name ?? "—"}</span>
                  <span className="text-sm whitespace-nowrap text-ink-soft">{peopleCount(t, h.clients)}</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/federation/helpers" className="self-start text-sm font-semibold text-brand hover:underline">
            {t("gFedHelpers")} →
          </Link>
        </Card>
      </div>
    </>
  );
}
