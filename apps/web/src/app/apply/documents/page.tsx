"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AppShell, LinkButton, RowLink, ShellMessage } from "@/components/app-shell";
import { ChoiceCards, Select } from "@/components/controls";
import { Badge, Button, Card, ErrorText, Notice, Spinner } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, ApiError, type Text } from "@/lib/api";
import { AadhaarCover } from "@/components/aadhaar-cover";
import { COVERABLE, uploadDocument, type ChecklistItem, type DocumentsView, type DocumentView } from "@/lib/documents-api";
import { errorKey } from "@/lib/errors";
import { preparePhoto, type PhotoProblem } from "@/lib/photo-check";
import { useStep } from "@/lib/journey";

const STATUS_TONE = { done: "solid", missing: "neutral", rejected: "danger", income_step: "warn" } as const;

const PROBLEM_KEY: Record<Exclude<PhotoProblem, null>, MessageKey> = { dark: "docsPhoneDark", blurry: "docsPhoneBlurry", small: "docsPhoneSmall" };

/** The checklist for the chosen path: one card per document, photo capture, and each check's result. */
export default function DocumentsPage() {
  const { t, language, ready } = useLanguage();
  // Step 4. Locked until the earlier steps are done, and once the file is sent.
  const { journey, error: loadError, reload } = useStep("documents");
  const application = journey?.application;
  const [docs, setDocs] = useState<DocumentsView | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busyItem, setBusyItem] = useState<string | null>(null);
  // The document open on its own screen; null shows the checklist.
  const [open, setOpen] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<Record<string, { accepted: boolean; reason: Text | null }>>({});
  const id = application?.application.id;

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setDocs(await api<DocumentsView>(`/applications/${id}/documents`));
    } catch (e) {
      setError(errorKey(e));
    }
  }, [id]);

  useEffect(() => {
    // Loads once the application is known.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (!ready || !journey || !application || !docs) return <ShellMessage tab="home">{(loadError ?? error) && <ErrorText>{t((loadError ?? error)!)}</ErrorText>}</ShellMessage>;

  const choiceName = application.application.choice?.path === "bank_loan" ? t("bankLoan") : (application.application.choiceName?.[language] ?? "");
  const items = docs.checklist.filter((c) => c.status !== "income_step");
  const required = items.filter((c) => c.required);
  const doneCount = required.filter((c) => c.status === "done").length;
  const hasIncomeStep = docs.checklist.some((c) => c.status === "income_step");
  const firstMissing = (except?: string) => items.find((c) => c.required && c.status !== "done" && c.id !== except) ?? null;
  const progress = { n: 4, total: journey.steps.length };
  const nextStep = (
    <LinkButton href="/apply/review">
      {t("journeyNext")}: {t("journey.approve")}
    </LinkButton>
  );
  const show = (itemId: string | null) => {
    if (itemId && !docs.name) return setError("docsNameFirst");
    setOpen(itemId);
    window.scrollTo(0, 0);
  };

  async function upload(item: ChecklistItem, kind: string, blob: Blob, name: string, masked: boolean) {
    setBusyItem(item.id);
    setError(null);
    try {
      const result = await uploadDocument(id!, kind, blob, name, { masked });
      setDocs(result);
      await reload();
      setLastResult((r) => ({ ...r, [item.id]: { accepted: result.accepted, reason: result.reason } }));
    } catch (e) {
      setError(e instanceof ApiError && e.status === 409 && e.message.includes("name") ? "docsNameFirst" : errorKey(e));
    } finally {
      setBusyItem(null);
    }
  }

  async function remove(documentId: string) {
    setError(null);
    try {
      setDocs(await api<DocumentsView>(`/applications/${id}/documents/${documentId}`, { method: "DELETE" }));
      await reload();
    } catch (e) {
      setError(errorKey(e));
    }
  }

  // One document on its own screen: what is needed, the photo, and the next document at the bottom.
  const item = open ? items.find((c) => c.id === open) : null;
  if (item) {
    const after = firstMissing(item.id);
    return (
      <AppShell
        title={item.label[language]}
        back={() => show(null)}
        tab="home"
        progress={progress}
        action={
          item.status === "done" ? (
            after ? (
              <Button onClick={() => show(after.id)}>{t("docsNextItem")}</Button>
            ) : (
              nextStep
            )
          ) : (
            <Button variant="secondary" onClick={() => show(null)}>
              {t("docsAllItems")}
            </Button>
          )
        }
      >
        <p className="text-sm font-semibold text-ink-soft">{t("docsItemOf", { n: String(items.indexOf(item) + 1), total: String(items.length) })}</p>
        <ErrorText>{error && t(error)}</ErrorText>
        {item.reusable.map((doc) => (
          <Button key={doc.id} variant="secondary" disabled={!docs.name || busyItem !== null} onClick={async () => {
            setBusyItem(item.id);
            setError(null);
            try {
              const result = await api<DocumentsView & { accepted: boolean; reason: Text | null }>(`/applications/${id}/documents/${doc.id}/reuse`, { method: "POST" });
              setDocs(result);
              setLastResult((r) => ({ ...r, [item.id]: { accepted: result.accepted, reason: result.reason } }));
              await reload();
            } catch (e) { setError(errorKey(e)); }
            finally { setBusyItem(null); }
          }}>{t("reuseCopy", { document: doc.label[language], date: new Date(doc.addedAt).toLocaleDateString(language + "-IN") })}</Button>
        ))}
        <ItemCard
          item={item}
          busy={busyItem === item.id}
          disabled={!docs.name || busyItem !== null}
          result={lastResult[item.id]}
          onUpload={(kind, blob, name, masked) => upload(item, kind, blob, name, masked)}
          onRemove={remove}
        />
        <Notice tone="info">
          <ul className="flex flex-col gap-1.5 text-sm">
            <li>{t("docsPhotoTip")}</li>
            <li>{t("docsAadhaarTip")}</li>
          </ul>
        </Notice>
      </AppShell>
    );
  }

  const missing = firstMissing();
  return (
    <AppShell
      title={t("journey.documents")}
      back="/apply/income"
      tab="home"
      progress={progress}
      action={docs.complete ? nextStep : docs.name && missing ? <Button onClick={() => show(missing.id)}>{t("docsStart")}</Button> : null}
    >
      <p className="text-ink-soft">{t("docsIntro", { choice: choiceName })}</p>
      <ErrorText>{error && t(error)}</ErrorText>

      <NameCard name={docs.name} onSaved={load} />

      <div className="grid gap-2 lg:grid-cols-2 lg:gap-3">
        <div role="status" className="flex flex-col gap-1.5 px-1 lg:col-span-2">
          <p className={`text-sm font-semibold ${doneCount < required.length ? "text-warn" : "text-brand"}`}>
            {doneCount < required.length ? t("docsProgress", { done: String(doneCount), total: String(required.length) }) : `✓ ${t("docsAllDone")}`}
          </p>
          <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-line">
            <span className="block h-full rounded-full bg-brand transition-[width]" style={{ width: `${required.length ? (doneCount / required.length) * 100 : 100}%` }} />
          </span>
        </div>
        {items.map((c) => (
          <RowLink
            key={c.id}
            onClick={() => show(c.id)}
            title={c.label[language]}
            detail={c.required ? t("docsRequired") : t("docsOptional")}
            badge={<Badge tone={STATUS_TONE[c.status]}>{t(`docsStatus.${c.status}` as MessageKey)}</Badge>}
          />
        ))}
      </div>

      {hasIncomeStep && (
        <Notice tone="warn">
          <p className="text-sm">{t("docsIncomeBody")}</p>
        </Notice>
      )}

      <RowLink href="/apply/udyam" title={t("docsUdyamTitle")} detail={t("docsUdyamBody")} />
    </AppShell>
  );
}

function NameCard({ name, onSaved }: { name: string | null; onSaved: () => Promise<void> }) {
  const { t } = useLanguage();
  const [editing, setEditing] = useState(!name);
  const [value, setValue] = useState(name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api("/me", { method: "PATCH", body: { name: value.trim() } });
      setEditing(false);
      await onSaved();
    } catch (err) {
      setError(errorKey(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold tracking-tight">{t("docsNameTitle")}</h2>
      {editing ? (
        <form onSubmit={save} className="mt-2 flex flex-col gap-2">
          <label htmlFor="name" className="text-sm text-ink-soft">
            {t("docsNameHint")}
          </label>
          <input
            id="name"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoComplete="name"
            maxLength={80}
            placeholder={t("docsNameLabel")}
            className="field text-lg"
          />
          <ErrorText>{error && t(error)}</ErrorText>
          <Button type="submit" disabled={busy || !value.trim()}>
            {t("docsNameSave")}
          </Button>
        </form>
      ) : (
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-lg">{name}</span>
          <Button variant="link" onClick={() => setEditing(true)}>
            {t("docsNameChange")}
          </Button>
        </div>
      )}
    </Card>
  );
}

function ItemCard({
  item,
  busy,
  disabled,
  result,
  onUpload,
  onRemove,
}: {
  item: ChecklistItem;
  busy: boolean;
  disabled: boolean;
  result?: { accepted: boolean; reason: Text | null };
  onUpload: (kind: string, blob: Blob, name: string, masked: boolean) => Promise<void>;
  onRemove: (documentId: string) => Promise<void>;
}) {
  const { t, language } = useLanguage();
  const [kind, setKind] = useState(item.kinds[0]?.kind ?? "other");
  const [pending, setPending] = useState<{ blob: Blob; name: string; problem: Exclude<PhotoProblem, null> } | null>(null);
  // An Aadhaar photo waits here until the person has covered the first 8 digits.
  const [covering, setCovering] = useState<{ blob: Blob; name: string } | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  async function picked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const photo = await preparePhoto(file);
    if (photo.problem) return setPending({ blob: photo.blob, name: photo.name, problem: photo.problem });
    await send(photo.blob, photo.name);
  }

  /** An Aadhaar picture is covered first; a PDF or a picture the phone can't open goes as it is, and the API explains. */
  async function send(blob: Blob, name: string) {
    if (kind === "aadhaar" && COVERABLE.includes(blob.type)) return setCovering({ blob, name });
    await onUpload(kind, blob, name, false);
  }

  const rejected = result && !result.accepted ? result.reason : item.lastRejected?.reason;

  return (
    <Card className={item.status === "done" ? "border-brand/40" : ""}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">{item.label[language]}</h2>
        <Badge tone={STATUS_TONE[item.status]}>{t(`docsStatus.${item.status}` as MessageKey)}</Badge>
      </div>
      <p className="mt-1 text-sm text-ink-soft">
        {item.required ? t("docsRequired") : t("docsOptional")}
        {item.hint ? ` · ${item.hint[language]}` : ""}
      </p>

      {item.accepted.map((doc) => (
        <AcceptedDoc key={doc.id} doc={doc} onRemove={() => onRemove(doc.id)} />
      ))}

      {rejected && item.status !== "done" && (
        <Notice tone="danger" role="alert" title={t("docsNotAccepted")} className="mt-3">
          <p>{rejected[language]}</p>
        </Notice>
      )}

      {pending && (
        <Notice tone="warn" role="alert" className="mt-3">
          <p>{t(PROBLEM_KEY[pending.problem])}</p>
          <div className="mt-2 flex gap-2">
            <Button variant="primary" size="md" onClick={() => (setPending(null), camera.current?.click())}>
              {t("docsRetake")}
            </Button>
            <Button variant="secondary" size="md" onClick={() => (setPending(null), void send(pending.blob, pending.name))}>
              {t("docsUseAnyway")}
            </Button>
          </div>
        </Notice>
      )}

      {covering && (
        <AadhaarCover
          photo={covering.blob}
          onCancel={() => setCovering(null)}
          onSend={(covered) => (setCovering(null), void onUpload(kind, covered, covering.name.replace(/\.\w+$/, "") + ".jpg", true))}
        />
      )}

      {item.status !== "done" && !covering && (
        <div className="mt-4 flex flex-col gap-3">
          {item.kinds.length > 1 &&
            (item.kinds.length <= 4 ? (
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">{t("docsWhich")}</span>
                <ChoiceCards
                  name={`kind-${item.id}`}
                  label={t("docsWhich")}
                  value={kind}
                  onChange={setKind}
                  options={item.kinds.map((k) => ({ value: k.kind, label: k.label[language] }))}
                />
              </div>
            ) : (
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">{t("docsWhich")}</span>
                <Select value={kind} onChange={setKind} title={t("docsWhich")} options={item.kinds.map((k) => ({ value: k.kind, label: k.label[language] }))} />
              </label>
            ))}
          {busy ? (
            <p role="status" className="flex min-h-13 items-center justify-center gap-2.5 rounded-xl bg-brand-tint font-medium text-brand">
              <Spinner />
              {t("docsChecking")}
            </p>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button disabled={disabled} onClick={() => camera.current?.click()}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
                  <circle cx="12" cy="13" r="3.5" />
                </svg>
                {t("docsTakePhoto")}
              </Button>
              <Button variant="secondary" disabled={disabled} onClick={() => picker.current?.click()}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
                </svg>
                {t("docsChooseFile")}
              </Button>
            </div>
          )}
          <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={picked} />
          <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={picked} />
        </div>
      )}
    </Card>
  );
}

function AcceptedDoc({ doc, onRemove }: { doc: DocumentView; onRemove: () => void }) {
  const { t, language } = useLanguage();
  return (
    <div className="mt-3 flex items-start justify-between gap-3 rounded-xl border border-brand/15 bg-brand-tint px-4 py-3">
      <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand text-white">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">{doc.kindLabel[language]}</span>
        {doc.aadhaar && <span className="font-mono text-sm">{doc.aadhaar}</span>}
        <span className="text-sm text-ink-soft">{doc.nameCheck === "matched" ? t("docsNameMatched") : doc.checkedBy === "none" ? t("docsNotRead") : t("docsAccepted")}</span>
      </div>
      <Button variant="link" onClick={onRemove}>
        {t("docsRemove")}
      </Button>
    </div>
  );
}
