"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { StaffMessage, StaffShell } from "@/components/staff-shell";
import { Checkbox, Segmented } from "@/components/controls";
import { Button, Card, ErrorText, Notice } from "@/components/ui";
import { api, ApiError, getMe, type Me, type SchemeCheck, type SchemeVersionDetail } from "@/lib/api";
import { STATUS_LABEL } from "../status";
import { RuleForm, type RuleFact } from "./rule-form";

const OPS: Record<string, string> = { eq: "is", neq: "is not", in: "is one of", not_in: "is none of", gte: "≥", lte: "≤", gt: ">", lt: "<" };
const check = (c: SchemeCheck) => `${c.fact} ${OPS[c.op] ?? c.op} ${Array.isArray(c.value) ? c.value.join(", ") : String(c.value)}`;

/**
 * One version of a scheme's rules. The author edits and sends it for checking; another admin compares
 * each condition with the quoted source, ticks that they did, and approves it (it goes live) or sends it back.
 */
export function SchemeVersion() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [me, setMe] = useState<Me | null>(null);
  const [version, setVersion] = useState<SchemeVersionDetail | null>(null);
  const [json, setJson] = useState("");
  const [checked, setChecked] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [facts, setFacts] = useState<RuleFact[]>([]);
  const [mode, setMode] = useState<"form" | "data">("form");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    const v = await api<SchemeVersionDetail>(`/admin/schemes/versions/${id}`);
    setVersion(v);
    setJson(JSON.stringify(v.data, null, 2));
  }, [id]);

  useEffect(() => {
    getMe()
      .then(async (found) => {
        if (!found || found.user.role !== "admin") return router.replace("/staff");
        setMe(found);
        await Promise.all([load(), api<RuleFact[]>("/admin/schemes/facts").then(setFacts)]);
      })
      .catch(() => setError("Could not load this version."));
  }, [router, load]);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      await action();
      setSaved(done);
    } catch (e) {
      setError(describe(e));
    } finally {
      setBusy(false);
    }
  }

  if (!version || !me) return <StaffMessage me={me}>{error && <ErrorText>{error}</ErrorText>}</StaffMessage>;

  const mine = version.createdBy === me.user.id;
  const editing = version.status === "draft" && mine;
  const parse = () => JSON.parse(json) as unknown;
  const draft = tryParse(json);
  const unsaved = editing && json !== JSON.stringify(version.data, null, 2);

  const saveDraft = () => run(async () => {
    await api(`/admin/schemes/versions/${id}`, { method: "PUT", body: { data: parse() } });
    await load();
  }, "Draft saved.");
  const newVersion = () => run(async () => {
    const created = await api<{ id: string }>("/admin/schemes/versions", { method: "POST", body: { data: parse() } });
    router.push(`/admin/schemes/${created.id}`);
  }, "New draft made.");
  const deleteDraft = () => run(async () => {
    await api(`/admin/schemes/versions/${id}`, { method: "DELETE" });
    router.push("/admin/schemes");
  }, "Draft deleted.");
  const submit = () => run(async () => {
    if (unsaved) await api(`/admin/schemes/versions/${id}`, { method: "PUT", body: { data: parse() } });
    await api(`/admin/schemes/versions/${id}/submit`, { method: "POST" });
    await load();
  }, "Sent for checking. Another admin must check it.");
  const approve = () => run(async () => {
    await api(`/admin/schemes/versions/${id}/approve`, { method: "POST", body: { checkedAgainstSources: true, note: note || undefined } });
    await load();
  }, "Approved. This version is now live.");
  const reject = () => run(async () => {
    await api(`/admin/schemes/versions/${id}/reject`, { method: "POST", body: { note } });
    await load();
  }, "Sent back to the author.");

  const d = version.data;
  return (
    <StaffShell me={me}>
      <Link href="/admin/schemes" className="self-start text-sm font-medium text-brand underline underline-offset-4">
        ← All schemes
      </Link>

      <div>
        <h1 className="text-2xl font-bold">{d.name.en} · v{version.version}</h1>
        <p className="text-ink-soft">
          {STATUS_LABEL[version.status]} · {mine ? "written by you" : "written by another admin"} · rules last checked {d.lastChecked}
        </p>
        {version.reviewNote && <p className="mt-2 rounded-xl border border-note-line bg-note p-3">Checker&apos;s note: {version.reviewNote}</p>}
      </div>

      <Card>
        <h2 className="text-lg font-semibold">Test cases</h2>
        {version.testFailures.length === 0 ? (
          <p className="text-brand">✓ All {d.tests.length} test cases pass.</p>
        ) : (
          <ul className="text-danger">{version.testFailures.map((f) => <li key={f}>✗ {f}</li>)}</ul>
        )}
      </Card>

      {!editing && (
        <>
          <Card>
            <h2 className="mb-1 text-lg font-semibold">Conditions, each beside its source</h2>
            <p className="mb-4 text-sm text-ink-soft">Open each link and check the rule says exactly what the quote says.</p>
            <ol className="flex flex-col gap-5">
              {d.conditions.map((c) => (
                <li key={c.id} className="grid gap-3 md:grid-cols-2">
                  <div>
                    <p className="font-semibold">{c.label.en}</p>
                    <p className="text-sm text-ink-soft">If not met: {c.failReason.en}</p>
                    <p className="mt-1 font-mono text-sm">
                      {c.when && <>only when {c.when.map(check).join(" and ")}<br /></>}
                      {(c.all ?? c.any ?? []).map(check).join(c.all ? " and " : " or ")}
                    </p>
                  </div>
                  <blockquote className="border-l-4 border-brand bg-brand-soft p-3 text-sm">
                    “{c.source.quote}”
                    <br />
                    <a href={c.source.url} target="_blank" rel="noopener noreferrer" className="text-brand underline underline-offset-2">
                      Source{c.source.page ? `, page ${c.source.page}` : ""}
                    </a>
                  </blockquote>
                </li>
              ))}
            </ol>
          </Card>

          <Card>
            <h2 className="mb-2 text-lg font-semibold">Applications and sources</h2>
            <p>Window: {d.window.kind}{d.window.opens ? `, opens ${d.window.opens}` : ""}{d.window.closes ? `, closes ${d.window.closes}` : ""}</p>
            {d.window.note && <p className="text-sm text-ink-soft">{d.window.note.en}</p>}
            <ul className="mt-2 list-disc pl-5">
              {d.sources.map((s) => (
                <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="text-brand underline underline-offset-2">{s.title}</a>{s.date ? ` (${s.date})` : ""}</li>
              ))}
            </ul>
          </Card>
        </>
      )}

      {!editing && error && <ErrorText>{error}</ErrorText>}
      {!editing && saved && (
        <Notice tone="success" role="status">
          <p>{saved}</p>
        </Notice>
      )}

      {version.status === "in_review" && !mine && (
        <Card className="flex flex-col gap-3 border-brand/40 ring-2 ring-brand/10">
          <h2 className="text-lg font-semibold">Your check</h2>
          <Checkbox checked={checked} onChange={setChecked}>
            I opened every source and checked that each condition says what its quote says.
          </Checkbox>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Note (needed to send it back)"
            className="field py-3" />
          <Button onClick={approve} disabled={busy || !checked || version.testFailures.length > 0}>Approve: make it live</Button>
          <Button variant="secondary" onClick={reject} disabled={busy || note.trim().length < 3}>Send back to the author</Button>
        </Card>
      )}
      {version.status === "in_review" && mine && (
        <Notice tone="warn">
          <p>You wrote this version, so another admin must check it.</p>
        </Notice>
      )}

      {editing ? (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Edit the rules</h2>
              <p className="text-sm text-ink-soft">Change what you need, save the draft, then send it for checking.</p>
            </div>
            <Segmented
              label="How to edit"
              value={mode}
              onChange={setMode}
              options={[
                { value: "form", label: "Form" },
                { value: "data", label: "Advanced (data)" },
              ]}
            />
          </div>
          {mode === "form" ? (
            draft ? (
              <RuleForm data={draft} facts={facts} onChange={(next) => setJson(JSON.stringify(next, null, 2))} />
            ) : (
              <Notice tone="warn">
                <p>The data has a mistake, so the form can&apos;t show it. Fix it under Advanced (data).</p>
              </Notice>
            )
          ) : (
            <Card className="flex flex-col gap-3">
              <p className="text-sm text-ink-soft">Everything about the scheme, including names, documents and test cases. Change with care.</p>
              <textarea value={json} onChange={(e) => setJson(e.target.value)} rows={24} spellCheck={false} aria-label="Rules as data" className="field py-3 font-mono text-xs" />
            </Card>
          )}
          {error && <ErrorText><span className="whitespace-pre-line">{error}</span></ErrorText>}
          <Card className="flex flex-col gap-3 border-danger/20">
            {confirmDelete ? (
              <>
                <p className="font-semibold">Delete this draft?</p>
                <p className="text-sm text-ink-soft">
                  Version {version.version} and all its changes will be gone. This can&apos;t be undone. The live rules don&apos;t change.
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button variant="danger" size="md" className="sm:!w-auto" onClick={deleteDraft} disabled={busy}>
                    Yes, delete the draft
                  </Button>
                  <Button variant="secondary" size="md" className="sm:!w-auto" onClick={() => setConfirmDelete(false)} disabled={busy}>
                    Keep it
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink-soft">Don&apos;t need this draft? Delete it. The live rules stay as they are.</p>
                <Button variant="ghost" size="sm" className="!w-auto text-danger" onClick={() => setConfirmDelete(true)}>
                  Delete draft
                </Button>
              </div>
            )}
          </Card>
          <div className="sticky bottom-0 z-10 -mx-1 flex flex-col gap-2 rounded-2xl border border-line bg-white p-3 shadow-lg sm:flex-row sm:items-center">
            <p className="flex-1 text-sm" role="status">
              {unsaved ? (
                <span className="text-ink-soft">You have changes that aren&apos;t saved.</span>
              ) : version.testFailures.length > 0 ? (
                <span className="font-medium text-danger">
                  Saved, but {version.testFailures.length} test case{version.testFailures.length === 1 ? "" : "s"} fail. See Test cases at the top.
                </span>
              ) : (
                <span className="text-brand">{saved ?? "All changes saved."}</span>
              )}
            </p>
            <Button variant="secondary" size="md" className="sm:!w-auto" onClick={saveDraft} disabled={busy || !unsaved}>
              Save draft
            </Button>
            <Button size="md" className="sm:!w-auto" onClick={submit} disabled={busy || (!unsaved && version.testFailures.length > 0)}>
              {unsaved ? "Save and send for checking" : "Send for checking"}
            </Button>
          </div>
        </section>
      ) : (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Rules as data</h2>
          <textarea value={json} readOnly rows={18} spellCheck={false} aria-label="Rules as data" className="field py-3 font-mono text-xs" />
          <Button variant="secondary" onClick={newVersion} disabled={busy}>
            Make changes in a new version
          </Button>
        </Card>
      )}
    </StaffShell>
  );
}

function tryParse(json: string): (SchemeVersionDetail["data"] & { window: SchemeVersionDetail["data"]["window"] }) | null {
  try {
    const value = JSON.parse(json) as SchemeVersionDetail["data"];
    return value && Array.isArray(value.conditions) && value.window ? value : null;
  } catch {
    return null;
  }
}

const FIELD_NAMES: Record<string, string> = {
  label: "What must be true",
  failReason: "What the applicant reads when it is not true",
  "source.url": "Link to the official document",
  "source.quote": "The exact words from the document",
  "source.page": "Page",
  "window.note": "What to tell applicants",
};
const LANGUAGES: Record<string, string> = { en: "English", kn: "Kannada", hi: "Hindi" };

/** "conditions.8.label.kn: Too small: …" becomes "Condition 9: What must be true (Kannada) is empty." */
function plainIssue(line: string): string {
  const m = /^(?:conditions\.(\d+)\.)?([\w.]+): (.*)$/.exec(line);
  if (!m) return line;
  const [, index, path, message] = m;
  const lang = /\.(en|kn|hi)$/.exec(path)?.[1];
  const field = lang ? path.slice(0, -3) : path;
  const name = FIELD_NAMES[field] ? `${FIELD_NAMES[field]}${lang ? ` (${LANGUAGES[lang]})` : ""}` : path;
  const what = /expected string to have >=1/.test(message)
    ? "is empty"
    : /Too small: expected string/.test(message)
      ? "is too short"
      : /Invalid URL/i.test(message)
        ? "is not a valid web link (it must start with https://)"
        : message;
  return `${index !== undefined ? `Condition ${Number(index) + 1}: ` : ""}${name} ${what}.`;
}

function describe(e: unknown): string {
  if (e instanceof SyntaxError) return `The rules are not valid JSON: ${e.message}`;
  if (e instanceof ApiError) return e.message.split("\n").map(plainIssue).join("\n");
  return "Something went wrong.";
}
