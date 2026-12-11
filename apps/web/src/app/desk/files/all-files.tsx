"use client";

import { useEffect, useState } from "react";
import { StaffMessage, StaffShell } from "@/components/staff-shell";
import { EmptyState, ErrorText, LoadingBlock, Notice } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, ApiError } from "@/lib/api";
import type { Inbox, InboxFile } from "@/lib/desk-api";
import { errorKey } from "@/lib/errors";
import { deskQueue, districtName, FileRows, isDone, isWaiting, rememberInbox, SearchBox, useStaff } from "../desk-ui";

type Show = "all" | "mine" | "waiting" | "done";

const SHOWS: { id: Show; label: MessageKey; pick: (files: InboxFile[]) => InboxFile[] }[] = [
  { id: "all", label: "deskShowAll", pick: (files) => files },
  { id: "mine", label: "deskShowNeedsYou", pick: deskQueue },
  { id: "waiting", label: "deskSideWaiting", pick: (files) => files.filter(isWaiting) },
  { id: "done", label: "deskFilterDone", pick: (files) => files.filter(isDone) },
];

/**
 * Every file sent to the officer's branch or office, newest first: chips with counts to narrow it to the files that
 * need them, those with applicants or those that are done, and a search by name, scheme or district.
 * The desk links here with ?show=waiting or ?show=done.
 */
export function AllFiles() {
  const { t, ready } = useLanguage();
  const me = useStaff("lender", "agency");
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [noOrg, setNoOrg] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [show, setShow] = useState<Show>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("show");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (SHOWS.some((s) => s.id === asked)) setShow(asked as Show);
  }, []);

  useEffect(() => {
    if (!me) return;
    api<Inbox>("/desk/files")
      .then((found) => setInbox(rememberInbox(found.files) && found))
      .catch((e) => (e instanceof ApiError && e.status === 403 ? setNoOrg(true) : setError(errorKey(e))));
  }, [me]);

  if (!me || !ready) return <StaffMessage me={me} />;
  const files = inbox?.files ?? [];
  const words = query.trim().toLowerCase();
  const rows = SHOWS.find((s) => s.id === show)!
    .pick(files)
    .filter((f) => !words || [f.applicantName, f.schemeName ?? t("deskPlainLoan"), districtName(f.district)].some((s) => s?.toLowerCase().includes(words)));

  function pick(id: Show) {
    setShow(id);
    window.history.replaceState(null, "", id === "all" ? "/desk/files" : `/desk/files?show=${id}`);
  }

  return (
    <StaffShell me={me} badges={{ "/desk": { n: deskQueue(files).length } }}>
      <ErrorText>{error && t(error)}</ErrorText>
      {noOrg && (
        <Notice tone="warn">
          <p>{t("deskNoOrg")}</p>
        </Notice>
      )}
      {!inbox && !noOrg && !error && <LoadingBlock />}
      {inbox && (
        <>
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{t("navAllFiles")}</h1>
              <p className="text-ink-soft">{t("deskAllFilesIntro", { org: inbox.organisation.name })}</p>
            </div>
            {files.length > 0 && <SearchBox value={query} onChange={setQuery} />}
          </header>

          {files.length === 0 ? (
            <EmptyState title={t("deskEmpty")} icon="M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
          ) : (
            <>
              <div role="group" aria-label={t("navAllFiles")} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
                {SHOWS.map((s) => {
                  const on = show === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => pick(s.id)}
                      className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${
                        on ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-soft hover:border-brand/40 hover:text-ink"
                      }`}
                    >
                      {t(s.label)}
                      <span className={`rounded-full px-1.5 text-xs tabular ${on ? "bg-white/20" : "bg-paper"}`}>{s.pick(files).length}</span>
                    </button>
                  );
                })}
              </div>
              {rows.length ? (
                <FileRows files={rows} />
              ) : (
                <EmptyState title={words ? t("deskSearchNone", { q: query.trim() }) : t("deskNoneHere")} icon="M8 12.5l3 3 5-6M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" />
              )}
            </>
          )}
        </>
      )}
    </StaffShell>
  );
}
