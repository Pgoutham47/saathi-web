"use client";

import { useEffect, useState } from "react";
import { Field, fieldClass } from "@/components/group-ui";
import { Checkbox, ChoiceCards, MonthPicker, Segmented, Select } from "@/components/controls";
import { Button, Card, ErrorText, SectionTitle } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, ApiError } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { DISTRICTS, MEMBER_ROLES, type GroupBody, type GroupView, type MemberRole } from "@/lib/groups-api";

type Member = { id?: string; name: string; role: MemberRole };
type Tri = "" | "yes" | "no";

const tri = (v: boolean | null | undefined): Tri => (v === true ? "yes" : v === false ? "no" : "");
const fromTri = (v: Tri) => (v === "yes" ? true : v === "no" ? false : null);
const num = (v: string) => (v.trim() === "" ? null : Math.max(0, Math.round(Number(v))));
const str = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

/** Sets up a group, or changes its details: who is in it, and what its books say. */
export function GroupForm({ initial, onSaved, onCancel }: { initial?: GroupView; onSaved: (view: GroupView) => void; onCancel?: () => void }) {
  const { t, language } = useLanguage();
  const g = initial?.group;
  const r = initial?.records;
  const [federations, setFederations] = useState<{ code: string; name: string }[]>([]);
  const [name, setName] = useState(g?.name ?? "");
  const [kind, setKind] = useState<GroupBody["kind"]>(g?.kind ?? "shg");
  const [district, setDistrict] = useState(g?.district ?? "");
  const [area, setArea] = useState<"" | "rural" | "urban">(g?.area ?? "");
  const [formedOn, setFormedOn] = useState(g?.formedOn?.slice(0, 7) ?? "");
  const [womenOnly, setWomenOnly] = useState(g?.womenOnly ?? true);
  const [federationCode, setFederationCode] = useState(g?.federation?.code ?? "");
  const [members, setMembers] = useState<Member[]>(
    initial?.members.map((m) => ({ id: m.id, name: m.name, role: m.role })) ?? [
      { name: "", role: "leader" },
      { name: "", role: "member" },
    ],
  );
  const [savings, setSavings] = useState(str(r?.savings));
  const [internalLoans, setInternalLoans] = useState(str(r?.internalLoans));
  const [meetingsPerMonth, setMeetingsPerMonth] = useState(str(r?.meetingsPerMonth));
  const [meetings6, setMeetings6] = useState(str(r?.meetingsLast6Months));
  const [books, setBooks] = useState<Tri>(tri(r?.booksUpdated));
  const [repaying, setRepaying] = useState<Tri>(tri(r?.repayingOnTime));
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ federations: { code: string; name: string }[] }>("/groups/federations")
      .then((res) => setFederations(res.federations))
      .catch(() => undefined);
  }, []);

  const setMember = (i: number, change: Partial<Member>) => setMembers((all) => all.map((m, j) => (j === i ? { ...m, ...change } : m)));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const clean = members.filter((m) => m.name.trim());
    if (name.trim().length < 2 || !district || clean.length < 2 || clean.filter((m) => m.role === "leader").length !== 1) {
      setError("gBadGroup");
      return;
    }
    const body: GroupBody = {
      name: name.trim(),
      kind,
      district,
      ...(area ? { area } : {}),
      ...(formedOn ? { formedOn } : {}),
      womenOnly,
      ...(federationCode ? { federationCode } : {}),
      members: clean,
      records: {
        savings: num(savings),
        internalLoans: num(internalLoans),
        meetingsPerMonth: num(meetingsPerMonth),
        meetingsLast6Months: num(meetings6),
        booksUpdated: fromTri(books),
        repayingOnTime: fromTri(repaying),
      },
    };
    setBusy(true);
    setError(null);
    try {
      const view = g ? await api<GroupView>(`/groups/${g.id}`, { method: "PUT", body }) : await api<GroupView>("/groups", { method: "POST", body });
      onSaved(view);
    } catch (e) {
      if (e instanceof ApiError && e.status === 403 && e.message.includes("consent")) setError("gNeedsNotice");
      else setError(errorKey(e, { 400: "gBadGroup" }));
    } finally {
      setBusy(false);
    }
  }

  const yesNo = (value: Tri, set: (v: Tri) => void, label: string) => (
    <div className="flex flex-col gap-1.5">
      <span className="text-[15px] font-semibold">{label}</span>
      <Segmented
        label={label}
        value={value}
        onChange={set}
        options={[
          { value: "yes", label: t("gYes") },
          { value: "no", label: t("gNo") },
          { value: "", label: t("gNotSure") },
        ]}
      />
    </div>
  );

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <Card className="flex flex-col gap-4">
        <Field label={t("gName")}>
          <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoComplete="off" />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-[15px] font-semibold">{t("gKind")}</span>
          <ChoiceCards name="kind" label={t("gKind")} value={kind} onChange={setKind} options={(["shg", "enterprise"] as const).map((k) => ({ value: k, label: t(`gKind.${k}`) }))} />
        </div>
        <Field label={t("gDistrict")}>
          <Select
            required
            value={district}
            onChange={setDistrict}
            title={t("gDistrict")}
            options={DISTRICTS.map(([key, words]) => ({ value: key, label: words[language], text: `${words[language]} ${words.en}` }))}
          />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-[15px] font-semibold">{t("gArea")}</span>
          <Segmented
            label={t("gArea")}
            value={area}
            onChange={setArea}
            options={[
              { value: "rural", label: t("gRural") },
              { value: "urban", label: t("gUrban") },
            ]}
          />
        </div>
        <Field label={t("gFormedOn")}>
          <MonthPicker value={formedOn} onChange={setFormedOn} max={thisMonth()} clearable aria-label={t("gFormedOn")} />
        </Field>
        <Checkbox checked={womenOnly} onChange={setWomenOnly} className="py-1">
          {t("gWomenOnly")}
        </Checkbox>
        {federations.length > 0 && (
          <Field label={t("gFederation")}>
            <Select
              value={federationCode}
              onChange={setFederationCode}
              title={t("gFederation")}
              options={[{ value: "", label: t("gNoFederation") }, ...federations.map((f) => ({ value: f.code, label: f.name }))]}
            />
          </Field>
        )}
      </Card>

      <Card className="flex flex-col gap-4">
        <SectionTitle detail={t("gMembersHint")}>{t("gMembers")}</SectionTitle>
        <ol className="flex flex-col gap-3">
          {members.map((m, i) => (
            <li key={m.id ?? `new-${i}`} className="flex flex-col gap-2 rounded-xl border border-line bg-paper/50 p-3">
              <div className="flex items-center gap-2">
                <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand">
                  {i + 1}
                </span>
              <input
                className={`${fieldClass} flex-1`}
                aria-label={`${t("gMemberName")} ${i + 1}`}
                placeholder={t("gMemberName")}
                value={m.name}
                onChange={(e) => setMember(i, { name: e.target.value })}
                maxLength={80}
                autoComplete="off"
              />
                {members.length > 2 && (
                  <button
                    type="button"
                    aria-label={`${t("gRemove")} ${m.name || i + 1}`}
                    onClick={() => setMembers((all) => all.filter((_, j) => j !== i))}
                    className="flex size-10 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-danger-soft hover:text-danger"
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
                    </svg>
                  </button>
                )}
              </div>
              <div className="pl-9">
                <Select
                  aria-label={`${t("gMembers")} ${i + 1}`}
                  value={m.role}
                  onChange={(role) => setMember(i, { role: role as MemberRole })}
                  title={m.name || t("gMemberName")}
                  options={MEMBER_ROLES.map((role) => ({ value: role, label: t(`gRole.${role}`) }))}
                />
              </div>
            </li>
          ))}
        </ol>
        {members.length < 60 && (
          <Button variant="secondary" size="md" onClick={() => setMembers((all) => [...all, { name: "", role: "member" }])}>
            + {t("gAddMember")}
          </Button>
        )}
      </Card>

      <Card className="flex flex-col gap-4">
        <SectionTitle detail={t("gRecordsHint")}>{t("gRecords")}</SectionTitle>
        <Field label={t("gSavings")}>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-lg text-ink-soft">₹</span>
            <input type="number" inputMode="numeric" min={0} className={`${fieldClass} pl-8`} value={savings} onChange={(e) => setSavings(e.target.value)} />
          </div>
        </Field>
        <Field label={t("gInternalLoans")}>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-lg text-ink-soft">₹</span>
            <input type="number" inputMode="numeric" min={0} className={`${fieldClass} pl-8`} value={internalLoans} onChange={(e) => setInternalLoans(e.target.value)} />
          </div>
        </Field>
        <Field label={t("gMeetingsPerMonth")}>
          <input type="number" inputMode="numeric" min={0} max={31} className={fieldClass} value={meetingsPerMonth} onChange={(e) => setMeetingsPerMonth(e.target.value)} />
        </Field>
        <Field label={t("gMeetings6")}>
          <input type="number" inputMode="numeric" min={0} max={200} className={fieldClass} value={meetings6} onChange={(e) => setMeetings6(e.target.value)} />
        </Field>
        {yesNo(books, setBooks, t("gBooksUpdated"))}
        {yesNo(repaying, setRepaying, t("gRepaying"))}
      </Card>

      <ErrorText>{error && t(error)}</ErrorText>
      <Button type="submit" disabled={busy}>
        {t("gSave")}
      </Button>
      {onCancel && (
        <Button variant="secondary" onClick={onCancel}>
          {t("cancel")}
        </Button>
      )}
    </form>
  );
}
