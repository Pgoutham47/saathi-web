"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppShell, Fold, LinkButton, ShellMessage } from "@/components/app-shell";
import { ChoiceCards } from "@/components/controls";
import { IncomeDetective } from "@/components/income-detective";
import { Button, Card, ErrorText, Notice, Spinner } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe, rupees, type ApplicationView } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { useStep } from "@/lib/journey";
import { nextScreen } from "@/lib/routing";
import { UploadError, uploadIncomeFile, type CheckResult, type IncomeDocument, type IncomeView, type PhotoKind, type TrustLevel } from "./income-api";

type Adding = "statement" | "upi" | "photo";

const TRUST_STYLE: Record<TrustLevel, string> = {
  high: "bg-brand text-white",
  medium: "bg-note text-warn ring-1 ring-note-line ring-inset",
  low: "bg-line text-ink",
  not_usable: "bg-danger text-white",
};
const TONE = { ok: ["✓", "text-brand"], warn: ["!", "text-warn"], bad: ["✗", "text-danger"], info: ["•", "text-ink-soft"] } as const;
const CHECK = { pass: ["✓", "text-brand"], warn: ["!", "text-warn"], fail: ["✗", "text-danger"], unknown: ["?", "text-ink-soft"] } as const;
const PHOTO_KINDS: PhotoKind[] = ["shg_book", "dairy_slip", "bill", "passbook", "other"];

/** Proof of income: add statements and photos, see the income summary with its trust level and safe amounts. */
export default function IncomePage() {
  const router = useRouter();
  const { t, language, ready } = useLanguage();
  const [view, setView] = useState<IncomeView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState<Adding | null>(null);
  const [last4, setLast4] = useState("");
  const [photoKind, setPhotoKind] = useState<PhotoKind>("shg_book");
  const [locked, setLocked] = useState<{ file: File; wrong: boolean } | null>(null);
  const [password, setPassword] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  // Step 3. Locked until a scheme or the bank loan is chosen, and once the file is sent.
  const { journey, reload } = useStep("income");

  const load = useCallback(async () => {
    const { current } = await api<{ current: ApplicationView | null }>("/applications/current");
    if (!current) return router.replace("/home");
    setView(await api<IncomeView>(`/applications/${current.application.id}/income`));
  }, [router]);

  useEffect(() => {
    getMe()
      .then((me) => {
        if (!me) return router.replace("/");
        if (nextScreen(me) !== "/home") return router.replace(nextScreen(me));
        return load();
      })
      .catch((e) => setError(t(errorKey(e))));
  }, [router, load, t]);

  if (!view || !ready || !journey) return <ShellMessage tab="home">{error && <ErrorText>{error}</ErrorText>}</ShellMessage>;

  const id = view.application.id;
  const stepState = journey.steps.find((s) => s.id === "income")!.state;
  const { summary } = view;
  const month = (m: string) => new Intl.DateTimeFormat(`${language}-IN`, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01`));
  const date = (d: string) => new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(d));
  const banks = view.supported.filter((s) => s.source === "bank").map((s) => s.institution);

  function uploadMessage(e: unknown): string {
    if (!(e instanceof UploadError)) return t(errorKey(e));
    if (e.status === 0) return t("network");
    if (e.status === 409) return t(e.message === "too-many-files" ? "incTooMany" : "incDuplicate");
    if (e.status === 413) return t("incTooBig");
    if (e.message === "unsupported") return e.institution ? t("incUnsupported", { bank: e.institution }) : t("incUnreadable");
    if (e.message === "not-a-photo") return t("incNotPhoto");
    if (e.hint === "xlsx") return t("incXlsx");
    if (e.status === 422) return t("incUnreadable");
    return t(errorKey(e));
  }

  async function send(file: File, pdfPassword?: string) {
    setBusy(true);
    setError(null);
    try {
      const fields =
        adding === "photo" ? { kind: "photo", photoKind } : { kind: "statement", passbookLast4: last4 || undefined, password: pdfPassword };
      setView(await uploadIncomeFile(id, file, fields));
      await reload();
      setAdding(null);
      setLocked(null);
      setPassword("");
    } catch (e) {
      if (e instanceof UploadError && (e.message === "needs-password" || e.message === "wrong-password")) {
        setLocked({ file, wrong: e.message === "wrong-password" });
      } else setError(uploadMessage(e));
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function saveExpenses(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(new FormData(event.currentTarget).get("expenses"));
    setBusy(true);
    setError(null);
    try {
      setView(await api<IncomeView>(`/applications/${id}/income/expenses`, { method: "POST", body: { amount } }));
      await reload();
    } catch (e) { setError(t(errorKey(e))); }
    finally { setBusy(false); }
  }

  async function remove(docId: string) {
    setBusy(true);
    setError(null);
    try {
      await api(`/applications/${id}/income/documents/${docId}`, { method: "DELETE" });
      await load();
      await reload();
    } catch (e) {
      setError(t(errorKey(e)));
    } finally {
      setBusy(false);
    }
  }

  // The main button, fixed at the bottom: add a statement while none is in, then go on. While a form is open it has its own buttons.
  const done = stepState === "done";
  const action =
    adding || locked ? null : done ? (
      <LinkButton href="/apply/documents">
        {t("journeyNext")}: {t("journey.documents")}
      </LinkButton>
    ) : (
      <>
        <Button onClick={() => setAdding("statement")}>{t("incAddStatement")}</Button>
        {stepState === "optional" && (
          <LinkButton href="/apply/documents" variant="secondary">
            {t("journeySkip")}
          </LinkButton>
        )}
      </>
    );

  return (
    <AppShell title={t("journey.income")} back="/apply/results" tab="home" progress={{ n: 3, total: journey.steps.length }} action={action}>
      <p className="text-ink-soft">{t("incIntro")}</p>

      {summary.status === "ready" && summary.trust && (
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{t("incTrust")}</h2>
            <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${TRUST_STYLE[summary.trust]}`}>{t(`incTrust.${summary.trust}` as MessageKey)}</span>
          </div>
          {summary.trust === "not_usable" && <ErrorText>{t("incNotUsable")}</ErrorText>}

          {summary.monthlyIncome !== null && (
            <dl className="grid grid-cols-2 gap-3">
              <Figure label={t("incMonthly")} value={summary.monthlyIncome} big />
              <Figure label={t("incWeakest")} value={summary.weakestMonth?.income ?? null} sub={summary.weakestMonth ? month(summary.weakestMonth.month) : undefined} />
              <Figure label={t("incMoneyOut")} value={summary.moneyOut} />
            </dl>
          )}

          {summary.monthlyIncome !== null && (
            <form className="grid gap-2" onSubmit={saveExpenses}>
              <label className="font-semibold" htmlFor="expenses">{t("expenses")}</label>
              <p id="expenses-hint">{t("expenseHint")}</p>
              <input className="field" id="expenses" name="expenses" type="number" inputMode="numeric" required min="0" max="100000000" aria-describedby="expenses-hint" defaultValue={summary.monthlyExpenses ?? ""} />
              {summary.monthlyExpenses === null && <p>{t("needBudget")}</p>}
              <Button type="submit" disabled={busy}>{t("saveEstimate")}</Button>
            </form>
          )}
          {summary.safeInstalment !== null && (
            <div className="rounded-xl border border-brand/15 bg-brand-tint p-4">
              <dl className="grid grid-cols-2 gap-3">
                <Figure label={t("incSafeInstalment")} value={summary.safeInstalment} big />
                <Figure label={t("incSafeLoan")} value={summary.safeLoanAmount} big />
              </dl>
              <p className="mt-2 text-sm text-ink-soft">
                {t("incSafeNote", {
                  share: String(summary.assumptions.instalmentSharePercent ?? ""),
                  months: String(summary.assumptions.months),
                  rate: String(summary.assumptions.ratePercent),
                })}
              </p>
            </div>
          )}

          <Fold title={t("incWhy")}>
          <MonthBars months={summary.months} label={month} title={t("incMonths")} jump={t("incJump")} />

          <div className="mt-4">
            <ul className="flex flex-col gap-2">
              {summary.reasons.map((r) => (
                <li key={r.id} className="flex gap-2">
                  <span aria-hidden className={`w-4 shrink-0 font-bold ${TONE[r.tone][1]}`}>
                    {TONE[r.tone][0]}
                  </span>
                  <span>{r.text[language]}</span>
                </li>
              ))}
            </ul>
          </div>
          </Fold>
        </Card>
      )}

      {summary.status === "photos_only" && (
        <Notice tone="warn">
          <p>{t("incPhotosOnly")}</p>
        </Notice>
      )}

      <IncomeDetective applicationId={id} version={view.documents.map((d) => d.id).join(",")} photoKindLabel={(k) => t(`incPhoto.${k}` as MessageKey)} />

      <ErrorText>{error}</ErrorText>

      {locked ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t("incPasswordTitle")}</h2>
          <p className="text-ink-soft">{t("incPasswordHint")}</p>
          {locked.wrong && <ErrorText>{t("incWrongPassword")}</ErrorText>}
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send(locked.file, password);
            }}
          >
            <label className="flex flex-col gap-1">
              <span>{t("incPassword")}</span>
              <input
                type="password"
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field text-lg"
              />
            </label>
            <Button type="submit" disabled={busy || !password}>
              {busy ? t("incReading") : t("incOpen")}
            </Button>
            <Button variant="secondary" onClick={() => setLocked(null)}>
              {t("cancel")}
            </Button>
          </form>
        </Card>
      ) : adding ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t(adding === "statement" ? "incAddStatement" : adding === "upi" ? "incAddUpi" : "incAddPhoto")}</h2>
          {adding === "statement" && (
            <>
              <p className="text-ink-soft">{t("incBest")}</p>
              <label className="flex flex-col gap-1.5">
                <span className="text-[15px] font-semibold">{t("incPassbookLast4")}</span>
                <input
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  value={last4}
                  onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  className="field w-32 text-lg tracking-widest"
                />
                <span className="text-sm text-ink-soft">{t("incPassbookHint")}</span>
              </label>
            </>
          )}
          {adding === "upi" && <p className="text-ink-soft">{t("incUpiHint")}</p>}
          {adding === "photo" && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[15px] font-semibold">{t("incPhotoKind")}</span>
              <ChoiceCards name="photoKind" label={t("incPhotoKind")} value={photoKind} onChange={setPhotoKind} options={PHOTO_KINDS.map((k) => ({ value: k, label: t(`incPhoto.${k}` as MessageKey) }))} />
            </div>
          )}
          <input
            ref={fileInput}
            type="file"
            className="sr-only"
            accept={adding === "photo" ? "image/*,application/pdf" : ".pdf,.csv,.xls,.txt,application/pdf,text/csv"}
            capture={adding === "photo" ? "environment" : undefined}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void send(file);
            }}
          />
          <Button onClick={() => fileInput.current?.click()} disabled={busy}>
            {busy && <Spinner />}
            {busy ? t("incReading") : t("incChooseFile")}
          </Button>
          <Button variant="secondary" onClick={() => setAdding(null)} disabled={busy}>
            {t("cancel")}
          </Button>
        </Card>
      ) : (
        <div className="flex flex-col gap-2.5">
          {done && <SourceCard icon={ICON_BANK} title={t("incAddStatement")} detail={t("incBest")} onClick={() => setAdding("statement")} />}
          <SourceCard icon={ICON_PHONE} title={t("incAddUpi")} detail={t("incUpiHint")} onClick={() => setAdding("upi")} />
          <SourceCard icon={ICON_CAMERA} title={t("incAddPhoto")} detail={t("incPhotoHint")} onClick={() => setAdding("photo")} />
        </div>
      )}

      {view.documents.length > 0 && (
        <Fold title={t("incFiles")} detail={String(view.documents.length)}>
          <ul className="flex flex-col divide-y divide-line">
            {view.documents.map((d) => (
              <DocumentRow key={d.id} doc={d} applicationId={id} date={date} busy={busy} onRemove={() => remove(d.id)} />
            ))}
          </ul>
        </Fold>
      )}

      <Notice tone="info">
        <p className="text-sm">{t("incSupported", { list: banks.join(", ") })}</p>
      </Notice>
    </AppShell>
  );
}

const ICON_BANK = "M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18";
const ICON_PHONE = "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2";
const ICON_CAMERA = "M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z";

/** One way to prove income, as a tappable card: an icon, what it is, and a line about it. */
function SourceCard({ icon, title, detail, onClick }: { icon: string; title: string; detail: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-start gap-3.5 rounded-2xl border border-line bg-white p-4 text-left shadow-card transition-[border-color,box-shadow,transform] hover:border-brand/40 hover:shadow-raised active:scale-[0.99]"
    >
      <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={icon} />
        </svg>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-ink-soft">{detail}</span>
      </span>
      <svg aria-hidden viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-3 shrink-0 text-ink-faint">
        <path d="M9 5l7 7-7 7" />
      </svg>
    </button>
  );
}

function Figure({ label, value, sub, big = false }: { label: string; value: number | null; sub?: string; big?: boolean }) {
  return (
    <div>
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className={big ? "text-2xl font-bold" : "text-xl font-semibold"}>{value === null ? "—" : `₹${rupees(value)}`}</dd>
      {sub && <dd className="text-sm text-ink-soft">{sub}</dd>}
    </div>
  );
}

function MonthBars({ months, label, title, jump }: { months: IncomeView["summary"]["months"]; label: (m: string) => string; title: string; jump: string }) {
  if (!months.length) return null;
  const max = Math.max(...months.map((m) => m.income), 1);
  return (
    <div>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ul className="flex flex-col gap-2">
        {months.map((m) => (
          <li key={m.month}>
            <div className="flex justify-between text-sm">
              <span>{label(m.month)}</span>
              <span className="font-semibold">₹{rupees(m.income)}</span>
            </div>
            <div className="h-3 w-full rounded-full bg-paper" aria-hidden>
              <div className={`h-3 rounded-full ${m.steady ? "bg-brand" : "bg-line"}`} style={{ width: `${Math.round((m.income / max) * 100)}%` }} />
            </div>
            {!m.steady && <p className="text-sm text-warn">{jump}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function DocumentRow({
  doc,
  applicationId,
  date,
  busy,
  onRemove,
}: {
  doc: IncomeDocument;
  applicationId: string;
  date: (d: string) => string;
  busy: boolean;
  onRemove: () => void;
}) {
  const { t } = useLanguage();
  const title = doc.kind === "photo" ? t(`incPhoto.${doc.photoKind ?? "other"}` as MessageKey) : (doc.institution ?? doc.fileName);
  const shown = doc.checks.filter((c) => c.id !== "signature");
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{title}</p>
          <p className="truncate text-sm text-ink-soft">{doc.fileName}</p>
          {doc.from && doc.to && (
            <p className="text-sm text-ink-soft">
              {t("incPeriod", { from: date(doc.from), to: date(doc.to) })} · {t("incEntries", { count: String(doc.transactions) })}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <a href={`/api/applications/${applicationId}/income/documents/${doc.id}/file`} target="_blank" rel="noreferrer" className="text-brand underline underline-offset-4">
            {t("incView")}
          </a>
          <button type="button" onClick={onRemove} disabled={busy} className="text-danger underline underline-offset-4">
            {t("incRemove")}
          </button>
        </div>
      </div>
      {doc.kind === "photo" && doc.mimeType.startsWith("image/") && (
        // eslint-disable-next-line @next/next/no-img-element -- the user's own private file, served by the API
        <img src={`/api/applications/${applicationId}/income/documents/${doc.id}/file`} alt={title} className="max-h-40 w-auto self-start rounded-lg border border-line" />
      )}
      {doc.signature && doc.kind === "bank_statement" && (
        <p className={doc.signature.state === "valid" ? "text-brand" : doc.signature.state === "invalid" ? "font-semibold text-danger" : "text-ink-soft"}>
          {t(`incSig.${doc.signature.state}` as MessageKey)}
        </p>
      )}
      {shown.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {shown.map((c) => (
            <CheckChip key={c.id} id={c.id} result={c.result} />
          ))}
        </ul>
      )}
    </li>
  );
}

function CheckChip({ id, result }: { id: string; result: CheckResult }) {
  const { t } = useLanguage();
  return (
    <li className="flex items-center gap-1 rounded-full border border-line px-3 py-1 text-sm">
      <span aria-hidden className={`font-bold ${CHECK[result][1]}`}>
        {CHECK[result][0]}
      </span>
      {t(`incCheck.${id}` as MessageKey)}
    </li>
  );
}
