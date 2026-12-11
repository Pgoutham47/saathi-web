"use client";

import { useCallback, useEffect, useState } from "react";
import { StaffMessage, StaffShell } from "@/components/staff-shell";
import { Field, FieldSet, Segmented, Select } from "@/components/controls";
import { Badge, Button, Card, ErrorText, Notice, SectionTitle } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, ApiError } from "@/lib/api";
import type { Organisation } from "@/lib/desk-api";
import { errorKey } from "@/lib/errors";
import { DISTRICTS, districtName, inputClass, useStaff } from "../desk-ui";

interface Setup {
  organisations: Organisation[];
  routes: { id: string; routeKey: string; district: string | null; organisationId: string }[];
  unrouted: { id: string }[];
}

/** Route keys an admin can pick: the defaults, the plain loan, and each scheme in the catalog. */
const ROUTE_KEYS = [
  "@lender",
  "@agency",
  "bank_loan",
  "mudra",
  "stand-up-india",
  "pm-svanidhi",
  "pm-vishwakarma",
  "shg-bank-linkage",
  "pmegp",
  "cmegp",
  "udyogini",
  "pmfme",
  "karnataka-industrial-policy",
  "adcl-self-employment",
  "kmvstdc-self-employment",
  "dbcdc-self-employment",
  "kmdc-self-employment",
  "swavalambi-sarathi-sc",
  "swavalambi-sarathi-st",
  "swavalambi-sarathi-bc",
  "swavalambi-sarathi-minority",
  "prerana-sc",
  "prerana-st",
  "stree-shakti",
  "nsfdc",
  "nskfdc",
  "nbcfdc",
  "nmdfc",
  "nstfdc",
];

/** Admin set-up: bank branches and agency offices, who works where, and which office gets which scheme in which district. */
export default function DeskAdminPage() {
  const { t, ready } = useLanguage();
  const me = useStaff("admin");
  const [setup, setSetup] = useState<Setup | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [org, setOrg] = useState({ kind: "lender", code: "", name: "", district: "" });
  const [member, setMember] = useState({ email: "", organisationCode: "" });
  const [route, setRoute] = useState({ routeKey: "@lender", district: "", organisationCode: "" });

  const load = useCallback(async () => {
    try {
      setSetup(await api<Setup>("/desk/admin/organisations"));
    } catch (e) {
      setError(errorKey(e));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (me) void load();
  }, [me, load]);

  async function save(action: () => Promise<string>, byStatus: Partial<Record<number, MessageKey>> = {}) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      setMessage(await action());
      await load();
    } catch (e) {
      setError(e instanceof ApiError && e.status === 409 && !byStatus[409] ? "generic" : errorKey(e, byStatus));
    } finally {
      setBusy(false);
    }
  }

  if (!me || !ready) return <StaffMessage me={me} />;
  const orgName = (id: string) => setup?.organisations.find((o) => o.id === id)?.name ?? id;
  const orgOptions = setup?.organisations ?? [];

  return (
    <StaffShell me={me}>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{t("deskAdminTitle")}</h1>
      </div>
      {setup && setup.unrouted.length > 0 && (
        <Notice tone="warn">
          <p>{t("deskAdminUnrouted", { n: String(setup.unrouted.length) })}</p>
        </Notice>
      )}
      <ErrorText>{error && t(error)}</ErrorText>
      {message && (
        <Notice tone="success" role="status">
          <p>{message}</p>
        </Notice>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-6">
        <Card className="flex flex-col gap-4 p-0">
          <div className="px-5 pt-5">
            <SectionTitle detail={`${orgOptions.length}`}>{t("deskAdminOrgs")}</SectionTitle>
          </div>
          <ul className="flex flex-col divide-y divide-line border-t border-line">
            {orgOptions.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3">
                <span className="min-w-0 flex-1 font-semibold">{o.name}</span>
                <Badge tone={o.kind === "lender" ? "brand" : "neutral"}>{t(`deskKind.${o.kind}` as MessageKey)}</Badge>
                <span className="text-sm text-ink-soft">{o.district ? districtName(o.district) : t("deskAdminAnyDistrict")}</span>
                <code className="rounded-md bg-paper px-1.5 py-0.5 text-xs text-ink-soft">{o.code}</code>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="flex flex-col gap-4 p-0">
          <div className="px-5 pt-5">
            <SectionTitle detail={`${setup?.routes.length ?? 0}`}>{t("deskAdminRoutes")}</SectionTitle>
          </div>
          <ul className="flex flex-col divide-y divide-line border-t border-line">
            {setup?.routes.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3">
                <span className="font-semibold">{routeLabel(r.routeKey, t)}</span>
                <span className="text-sm text-ink-soft">{r.district ? districtName(r.district) : t("deskAdminAnyDistrict")}</span>
                <span aria-hidden className="text-ink-faint">→</span>
                <span className="min-w-0 flex-1 truncate">{orgName(r.organisationId)}</span>
              </li>
            ))}
          </ul>
        </Card>
        </div>
        <div className="flex flex-col gap-6">
        <Card className="flex flex-col gap-4">
          <SectionTitle as="h3">{t("deskAdminAddOrg")}</SectionTitle>
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void save(async () => {
                await api("/desk/admin/organisations", { method: "POST", body: { ...org, district: org.district || null } });
                setOrg({ kind: org.kind, code: "", name: "", district: "" });
                return t("deskAdminSaved");
              });
            }}
          >
            <FieldSet legend={t("deskAdminKind")}>
              <Segmented
                label={t("deskAdminKind")}
                value={org.kind}
                onChange={(kind) => setOrg({ ...org, kind })}
                options={[
                  { value: "lender", label: t("deskKind.lender") },
                  { value: "agency", label: t("deskKind.agency") },
                ]}
              />
            </FieldSet>
            <Field label={t("deskAdminCode")}>
              <input required pattern="[a-z0-9-]{2,40}" value={org.code} onChange={(e) => setOrg({ ...org, code: e.target.value })} className={inputClass} />
            </Field>
            <Field label={t("deskAdminName")}>
              <input required value={org.name} onChange={(e) => setOrg({ ...org, name: e.target.value })} className={inputClass} />
            </Field>
            <Field label={t("deskAdminDistrict")}>
              <DistrictSelect value={org.district} onChange={(district) => setOrg({ ...org, district })} />
            </Field>
            <Button type="submit" size="md" disabled={busy}>
              {t("deskAdminSave")}
            </Button>
          </form>
        </Card>

          <Card className="flex flex-col gap-4">
            <SectionTitle as="h3">{t("deskAdminAddRoute")}</SectionTitle>
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void save(async () => {
                  const res = await api<{ routed: number }>("/desk/admin/routes", { method: "POST", body: { ...route, district: route.district || null } });
                  return t("deskAdminRouted", { n: String(res.routed) });
                });
              }}
            >
              <Field label={t("deskAdminRouteKey")}>
                <Select
                  value={route.routeKey}
                  onChange={(routeKey) => setRoute({ ...route, routeKey })}
                  title={t("deskAdminRouteKey")}
                  options={ROUTE_KEYS.map((k) => ({ value: k, label: routeLabel(k, t) }))}
                />
              </Field>
              <Field label={t("deskAdminDistrict")}>
                <DistrictSelect value={route.district} onChange={(district) => setRoute({ ...route, district })} />
              </Field>
              <Field label={t("deskAdminOrg")}>
                <OrgSelect orgs={orgOptions} value={route.organisationCode} onChange={(organisationCode) => setRoute({ ...route, organisationCode })} />
              </Field>
              <Button type="submit" size="md" disabled={busy || !route.organisationCode}>
                {t("deskAdminSave")}
              </Button>
            </form>
          </Card>

          <Card className="flex flex-col gap-4">
            <SectionTitle as="h3">{t("deskAdminMembers")}</SectionTitle>
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void save(
                  async () => {
                    await api("/desk/admin/members", { method: "POST", body: member });
                    setMember({ email: "", organisationCode: member.organisationCode });
                    return t("deskAdminSaved");
                  },
                  { 404: "deskAdminNoAccount", 409: "deskAdminNoAccount" },
                );
              }}
            >
              <Field label={t("deskAdminEmail")}>
                <input required type="email" value={member.email} onChange={(e) => setMember({ ...member, email: e.target.value })} className={inputClass} />
              </Field>
              <Field label={t("deskAdminOrg")}>
                <OrgSelect orgs={orgOptions} value={member.organisationCode} onChange={(organisationCode) => setMember({ ...member, organisationCode })} />
              </Field>
              <Button type="submit" size="md" disabled={busy || !member.organisationCode}>
                {t("deskAdminSave")}
              </Button>
            </form>
          </Card>
                </div>
      </div>
    </StaffShell>
  );
}

function routeLabel(key: string, t: (k: MessageKey) => string) {
  return key.startsWith("@") || key === "bank_loan" ? t(`deskRoute.${key}` as MessageKey) : key;
}

function DistrictSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useLanguage();
  return (
    <Select
      value={value}
      onChange={onChange}
      title={t("deskAdminDistrict")}
      options={[{ value: "", label: t("deskAdminAnyDistrict") }, ...DISTRICTS.map(([k, name]) => ({ value: k, label: name }))]}
    />
  );
}

function OrgSelect({ orgs, value, onChange }: { orgs: Organisation[]; value: string; onChange: (v: string) => void }) {
  const { t } = useLanguage();
  return (
    <Select
      required
      value={value}
      onChange={onChange}
      placeholder={t("deskAdminOrg")}
      title={t("deskAdminOrg")}
      options={orgs.map((o) => ({ value: o.code, label: o.name, hint: t(`deskKind.${o.kind}` as MessageKey) }))}
    />
  );
}
