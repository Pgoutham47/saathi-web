"use client";

import { useState } from "react";
import { AppShell, Icon, ShellMessage, initials, useDesktop } from "@/components/app-shell";
import { Select } from "@/components/controls";
import { Field, fieldClass, peopleCount, refusalKey } from "@/components/group-ui";
import { Badge, Button, Card, EmptyState, ErrorText, Notice, Stat } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { HELPER_KINDS, type FederationOverview, type HelperKind } from "@/lib/groups-api";
import { AllFederationsLink, useFederation } from "../use-federation";

/**
 * A federation's Helpers tab: who helps its groups, and registering a new helper.
 * On a laptop: figures, a table of helpers with how many people each helps, and the form beside it.
 */
export default function FederationHelpersPage() {
  const { t, ready } = useLanguage();
  const { me, overview, error, loading, isAdmin, reload } = useFederation();
  const desktop = useDesktop();

  if (!ready || !me || (loading && !overview)) {
    return (
      <ShellMessage tab="helpers" nav="federation">
        {error && <ErrorText>{t(error)}</ErrorText>}
      </ShellMessage>
    );
  }

  if (desktop) {
    return (
      <AppShell title={t("gFedHelpers")} tab="helpers" nav="federation" width="wide">
        {isAdmin && <AllFederationsLink />}
        {overview && <h2 className="text-3xl font-bold tracking-tight">{overview.federation.name}</h2>}
        <ErrorText>{error && t(error)}</ErrorText>
        {overview && (
          <HelpersBoard overview={overview}>
            <AddHelper federationCode={isAdmin ? overview.federation.code : undefined} onAdded={reload} />
          </HelpersBoard>
        )}
      </AppShell>
    );
  }

  return (
    <AppShell title={t("gFedHelpers")} tab="helpers" nav="federation" width="wide">
      {isAdmin && <AllFederationsLink />}
      {overview && <p className="text-ink-soft">{overview.federation.name}</p>}
      <ErrorText>{error && t(error)}</ErrorText>

      {overview && (
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-6">
          {overview.helpers.length === 0 ? (
            <EmptyState title={t("gNoHelpers")} icon="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM1 21a8 8 0 0 1 16 0" />
          ) : (
            <Card className="p-0">
              <ul className="flex flex-col divide-y divide-line">
                {overview.helpers.map((h) => (
                  <li key={h.id} className="flex items-center gap-3 px-4 py-3">
                    <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand">
                      {(h.name ?? "?").slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1 font-medium">{h.name ?? "—"}</span>
                    <Badge tone="neutral">{peopleCount(t, h.clients)}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <AddHelper federationCode={isAdmin ? overview.federation.code : undefined} onAdded={reload} />
        </div>
      )}
    </AppShell>
  );
}

/** The laptop view: figures, the helpers (busiest first) with a bar for how many people each helps, and the form beside them. */
function HelpersBoard({ overview, children }: { overview: FederationOverview; children: React.ReactNode }) {
  const { t } = useLanguage();
  const helpers = [...overview.helpers].sort((a, b) => b.clients - a.clients);
  const helped = helpers.reduce((sum, h) => sum + h.clients, 0);
  const idle = helpers.filter((h) => h.clients === 0).length;
  const most = Math.max(1, ...helpers.map((h) => h.clients));

  return (
    <>
      <div className="grid grid-cols-3 gap-4">
        <Stat value={helpers.length} label={t("gFedHelpers")} />
        <Stat value={helped} label={t("gPeopleHelped")} tone={helped > 0 ? "brand" : "plain"} />
        <Stat value={idle} label={t("gIdleHelpers")} tone={idle > 0 ? "warn" : "plain"} />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          {helpers.length === 0 ? (
            <div className="p-5">
              <EmptyState title={t("gNoHelpers")} icon="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM1 21a8 8 0 0 1 16 0" />
            </div>
          ) : (
            <table className="w-full text-left">
              <thead className="bg-paper/70 text-xs font-semibold tracking-wide text-ink-soft uppercase">
                <tr>
                  <th className="px-5 py-3 font-semibold">{t("gColHelper")}</th>
                  <th className="px-5 py-3 font-semibold">{t("gPeopleHelped")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {helpers.map((h) => (
                  <tr key={h.id} className="transition-colors hover:bg-brand-tint/40">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand">
                          {h.name ? initials(h.name) : "?"}
                        </span>
                        <span className="font-semibold">{h.name ?? "—"}</span>
                      </div>
                    </td>
                    <td className="w-1/2 px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                          <span className={`block h-full rounded-full ${h.clients ? "bg-brand" : ""}`} style={{ width: `${(h.clients / most) * 100}%` }} />
                        </span>
                        {h.clients === 0 ? <Badge tone="warn">{peopleCount(t, 0)}</Badge> : <span className="w-20 text-right text-sm font-semibold whitespace-nowrap">{peopleCount(t, h.clients)}</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <div className="xl:sticky xl:top-28">{children}</div>
      </div>
    </>
  );
}

function AddHelper({ federationCode, onAdded }: { federationCode?: string; onAdded: () => void }) {
  const { t } = useLanguage();
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState<HelperKind>("cyber_cafe");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setDone(false);
    try {
      await api("/federation/helpers", { method: "POST", body: { phone, name, kind, ...(federationCode ? { federationCode } : {}) } });
      setDone(true);
      setPhone("");
      setName("");
      onAdded();
    } catch (e) {
      setError(refusalKey(e) ?? errorKey(e, { 400: "badPhone", 409: "gFedHasOwn" }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3 lg:p-6">
      <div className="flex items-center gap-3">
        <span aria-hidden className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand lg:flex">
          <Icon d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM1 21a8 8 0 0 1 16 0M19 8v6M16 11h6" className="size-5" />
        </span>
        <h2 className="text-lg font-semibold tracking-tight">{t("gFedAddHelper")}</h2>
      </div>
      <form onSubmit={add} className="flex flex-col gap-3">
        <Field label={t("gFedHelperName")}>
          <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="off" />
        </Field>
        <Field label={t("gHelperPhone")}>
          <input className={fieldClass} type="tel" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} required autoComplete="off" />
        </Field>
        <Field label={t("gFedHelperKind")}>
          <Select value={kind} onChange={(v) => setKind(v as HelperKind)} title={t("gFedHelperKind")} options={HELPER_KINDS.map((k) => ({ value: k, label: t(`gHelperKind.${k}`) }))} />
        </Field>
        {done && (
          <Notice tone="success" role="status">
            <p>{t("gFedHelperAdded")}</p>
          </Notice>
        )}
        <ErrorText>{error && t(error)}</ErrorText>
        <Button type="submit" disabled={busy}>
          {t("gFedAddHelper")}
        </Button>
      </form>
    </Card>
  );
}
