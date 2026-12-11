"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Field, fieldClass, refusalKey, SummaryLine } from "@/components/group-ui";
import { AppShell, GROUP_TAB, ShellMessage, useLastNav, type Nav, type Tab } from "@/components/app-shell";
import { Button, Card, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, ApiError } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { districtWords, type GroupMember, type GroupView } from "@/lib/groups-api";
import { GroupForm } from "../group-form";

const READINESS = ["activeSixMonths", "meetsRegularly", "booksUpdated", "lendsToMembers", "repayingOnTime"] as const;

/** One group: is it ready, who is in it (and who said yes), its helpers, and the way into its application. */
export function GroupDetail() {
  const { groupId } = useParams<{ groupId: string }>();
  const router = useRouter();
  const { t, language, ready } = useLanguage();
  const [view, setView] = useState<GroupView | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [notice, setNotice] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  // Whose tabs to show before the group says who is looking: the ones shown last, or none.
  const lastNav = useLastNav();

  const fail = useCallback((e: unknown, byStatus: Partial<Record<number, MessageKey>> = {}) => setError(refusalKey(e) ?? errorKey(e, byStatus)), []);

  useEffect(() => {
    api<GroupView>(`/groups/${groupId}`)
      .then(setView)
      .catch((e) => fail(e));
  }, [groupId, fail]);

  const [confirmClose, setConfirmClose] = useState(false);

  /** The leader closes the group; its data is deleted. */
  async function close() {
    setBusy(true);
    setError(null);
    try {
      await api(`/groups/${groupId}`, { method: "DELETE" });
      router.push("/group");
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  }

  async function act() {
    setBusy(true);
    setError(null);
    try {
      await api(`/groups/${groupId}/act`, { method: "POST" });
      router.push("/home");
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  }

  if (!ready || (!view && !error)) {
    return (
      <ShellMessage tab={GROUP_TAB[lastNav ?? "applicant"]} nav={lastNav}>
        {null}
      </ShellMessage>
    );
  }
  if (!view) {
    return (
      <AppShell title={t("gGroupsTitle")} back={lastNav === "federation" ? "/federation" : "/group"} tab={GROUP_TAB[lastNav ?? "applicant"]} nav={lastNav}>
        <ErrorText>{error && t(error)}</ErrorText>
      </AppShell>
    );
  }

  const { group } = view;
  const isLeader = group.role === "leader";
  const canEdit = isLeader || group.role === "helper";
  // A helper or a federation opening the group keeps their own tabs, and the back arrow returns to their list.
  const nav: Nav = group.role === "helper" ? "helper" : group.role === "federation" || group.role === "admin" ? "federation" : "applicant";
  const shell: { nav: Nav; tab: Tab; back: string } = { nav, tab: GROUP_TAB[nav], back: nav === "federation" ? "/federation" : "/group" };

  if (editing) {
    return (
      <AppShell title={t("gEditGroup")} back={() => setEditing(false)} tab={shell.tab} nav={shell.nav}>
        <GroupForm
          initial={view}
          onSaved={(next) => {
            setView(next);
            setEditing(false);
            setNotice("gSaved");
          }}
          onCancel={() => setEditing(false)}
        />
      </AppShell>
    );
  }

  return (
    <AppShell title={group.name} back={shell.back} tab={shell.tab} nav={shell.nav}>
      <div>
        <p className="text-ink-soft">
          {[t(`gKind.${group.kind}`), districtWords(group.district, language), group.monthsActive !== null ? t("gMonthsActive", { months: String(group.monthsActive) }) : null, group.federation?.name]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>

      {notice && (
        <p role="status" className="rounded-xl border border-brand/15 bg-brand-tint px-4 py-3">
          {t(notice)}
        </p>
      )}
      <ErrorText>{error && t(error)}</ErrorText>

      <Card className="flex flex-col gap-3 border-brand">
        <h2 className="text-lg font-semibold">{t("gStatus")}</h2>
        <SummaryLine summary={view.summary} />
        {canEdit && (
          <Button onClick={act} disabled={busy}>
            {view.summary ? t("gContinueForGroup") : t("gApplyForGroup")}
          </Button>
        )}
      </Card>

      <Card className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t("gReady")}</h2>
        <ul className="flex flex-col gap-2">
          {READINESS.map((key) => {
            const value = view.readiness[key];
            return (
              <li key={key} className="flex items-start gap-3">
                <span aria-hidden className={`mt-0.5 font-bold ${value === true ? "text-brand" : value === false ? "text-danger" : "text-ink-soft"}`}>
                  {value === true ? "✓" : value === false ? "✗" : "?"}
                </span>
                <span>
                  {t(`gReady.${key}`)}
                  {value === null && <span className="text-sm text-ink-soft"> · {t("gReadyUnknown")}</span>}
                  <span className="sr-only"> {value === true ? t("gYes") : value === false ? t("gNo") : ""}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("gMembers")}</h2>
        <ul className="flex flex-col divide-y divide-line">
          {view.members.map((m) => (
            <MemberRow key={m.id} groupId={group.id} member={m} canAsk={canEdit} onChanged={setView} />
          ))}
        </ul>
      </Card>

      {isLeader && <GroupHelpers view={view} onChanged={setView} />}

      {canEdit && (
        <Button variant="secondary" onClick={() => setEditing(true)}>
          {t("gEditGroup")}
        </Button>
      )}

      {isLeader &&
        (confirmClose ? (
          <Card className="flex flex-col gap-3">
            <p>{t("gCloseConfirm")}</p>
            <Button variant="danger" onClick={close} disabled={busy}>
              {t("gCloseYes")}
            </Button>
            <Button variant="secondary" onClick={() => setConfirmClose(false)} disabled={busy}>
              {t("gCloseNo")}
            </Button>
          </Card>
        ) : (
          <Button variant="link" className="self-start" onClick={() => setConfirmClose(true)}>
            {t("gCloseGroup")}
          </Button>
        ))}

    </AppShell>
  );
}

/** One phone, one member: the API's reasons for refusing a member's phone, in words. */
function phoneError(e: unknown): MessageKey | null {
  if (!(e instanceof ApiError)) return null;
  if (e.message === "member-phone-in-use") return "gMemberPhoneInUse";
  if (e.message === "member-phone-is-yours") return "gMemberPhoneYours";
  return null;
}

/** A member, and (until she has) asking for her own yes with a code sent to her phone. */
function MemberRow({ groupId, member, canAsk, onChanged }: { groupId: string; member: GroupMember; canAsk: boolean; onChanged: (view: GroupView) => void }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ sent: boolean; devCode?: string }>(`/groups/${groupId}/members/${member.id}/consent/code`, { method: "POST", body: { phone } });
      setSent(true);
      setDevCode(res.devCode ?? null);
    } catch (e) {
      setError(phoneError(e) ?? errorKey(e, { 400: "badPhone" }));
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onChanged(await api<GroupView>(`/groups/${groupId}/members/${member.id}/consent/verify`, { method: "POST", body: { phone, code } }));
    } catch (e) {
      setError(phoneError(e) ?? errorKey(e, { 400: "badCode", 401: "wrongCode" }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center justify-between gap-3">
        <span>
          <span className="font-medium">{member.name}</span> <span className="text-sm text-ink-soft">· {t(`gRole.${member.role}`)}</span>
        </span>
        <span className={`text-right text-sm ${member.consented ? "text-brand" : "text-ink-soft"}`}>
          {member.consented ? `✓ ${t("gMemberYes")}` : t("gMemberNoYet")}
          {member.consented && member.phoneEnding && <span className="block text-ink-soft">{t("gMemberPhoneEnding", { last4: member.phoneEnding })}</span>}
        </span>
      </div>
      {!member.consented && canAsk && !open && (
        <Button variant="link" className="self-start" onClick={() => setOpen(true)}>
          {t("gAskYes")}
        </Button>
      )}
      {open && !member.consented && (
        <div className="flex flex-col gap-3 rounded-xl border border-note-line bg-note p-3">
          <p className="text-sm">{t("gMemberCodeHint")}</p>
          {!sent ? (
            <form onSubmit={send} className="flex flex-col gap-3">
              <Field label={t("gMemberPhone")}>
                <input className={fieldClass} type="tel" inputMode="numeric" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} required />
              </Field>
              <Button type="submit" disabled={busy}>
                {t("gSendCode")}
              </Button>
            </form>
          ) : (
            <form onSubmit={verify} className="flex flex-col gap-3">
              {devCode && <p className="rounded-lg bg-white px-3 py-2 text-sm">{t("devCode", { code: devCode })}</p>}
              <Field label={t("gCode")}>
                <input className={fieldClass} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} required />
              </Field>
              <Button type="submit" disabled={busy}>
                {t("gConfirmYes")}
              </Button>
            </form>
          )}
          <ErrorText>{error && t(error)}</ErrorText>
        </div>
      )}
    </li>
  );
}

/** The leader lets a registered helper work on the group's application, and removes them. */
function GroupHelpers({ view, onChanged }: { view: GroupView; onChanged: (view: GroupView) => void }) {
  const { t } = useLanguage();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(call: () => Promise<GroupView>) {
    setBusy(true);
    setError(null);
    try {
      onChanged(await call());
      setPhone("");
    } catch (e) {
      setError(refusalKey(e) ?? errorKey(e, { 400: "badPhone" }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t("gHelpers")}</h2>
      <p className="text-sm text-ink-soft">{t("gHelpersHint")}</p>
      {view.helpers.length === 0 ? (
        <p className="text-ink-soft">{t("gNoHelpers")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {view.helpers.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-3 py-2">
              <span>{h.name ?? "—"}</span>
              <Button variant="link" disabled={busy} onClick={() => run(() => api<GroupView>(`/groups/${view.group.id}/helpers/${h.id}`, { method: "DELETE" }))}>
                {t("gRemoveHelper")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => api<GroupView>(`/groups/${view.group.id}/helpers`, { method: "POST", body: { phone } }));
        }}
        className="flex flex-col gap-3"
      >
        <Field label={t("gHelperPhone")}>
          <input className={fieldClass} type="tel" inputMode="numeric" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </Field>
        <Button type="submit" variant="secondary" disabled={busy}>
          {t("gAddHelper")}
        </Button>
      </form>
      <ErrorText>{error && t(error)}</ErrorText>
    </Card>
  );
}
