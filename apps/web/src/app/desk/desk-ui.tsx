"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/app-shell";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { getMe, type Me, type Role } from "@/lib/api";
import { rupees, type FileFigures, type InboxFile, type LendingStatus } from "@/lib/desk-api";

/** The signed-in staff member, if their role is one of these; everyone else goes to the staff sign-in. */
export function useStaff(...roles: Role[]) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const key = roles.join(",");
  useEffect(() => {
    getMe()
      .then((found) => {
        if (!found || !key.split(",").includes(found.user.role)) return router.replace("/staff");
        setMe(found);
      })
      .catch(() => router.replace("/staff"));
  }, [router, key]);
  return me;
}

export const inputClass = "field min-h-11";

export const DISTRICTS: [string, string][] = [
  ["bagalkot", "Bagalkot"],
  ["ballari", "Ballari"],
  ["belagavi", "Belagavi"],
  ["bengaluru_rural", "Bengaluru Rural"],
  ["bengaluru_urban", "Bengaluru Urban"],
  ["bengaluru_south", "Bengaluru South (Ramanagara)"],
  ["bidar", "Bidar"],
  ["chamarajanagar", "Chamarajanagar"],
  ["chikkaballapur", "Chikkaballapur"],
  ["chikkamagaluru", "Chikkamagaluru"],
  ["chitradurga", "Chitradurga"],
  ["dakshina_kannada", "Dakshina Kannada"],
  ["davanagere", "Davanagere"],
  ["dharwad", "Dharwad"],
  ["gadag", "Gadag"],
  ["hassan", "Hassan"],
  ["haveri", "Haveri"],
  ["kalaburagi", "Kalaburagi"],
  ["kodagu", "Kodagu"],
  ["kolar", "Kolar"],
  ["koppal", "Koppal"],
  ["mandya", "Mandya"],
  ["mysuru", "Mysuru"],
  ["raichur", "Raichur"],
  ["shivamogga", "Shivamogga"],
  ["tumakuru", "Tumakuru"],
  ["udupi", "Udupi"],
  ["uttara_kannada", "Uttara Kannada"],
  ["vijayapura", "Vijayapura"],
  ["vijayanagara", "Vijayanagara"],
  ["yadgir", "Yadgir"],
];

export const districtName = (key: string | null) => DISTRICTS.find(([k]) => k === key)?.[1] ?? key ?? "";

/** "3 days", "1 round": figures for one file. */
export function useFigureText() {
  const { t } = useLanguage();
  return {
    rounds: (n: number) => (n === 1 ? t("deskRound1") : t("deskRounds", { n: String(n) })),
    days: (n: number) => (n === 1 ? t("deskDay1") : t("deskDays", { n: String(n) })),
  };
}

/** Days a file can be open before it is marked: a week is getting old, two weeks is late for a small business loan. */
export const AGE_OLD = 7;
export const AGE_LATE = 14;

export const isMine = (f: InboxFile) => f.waitingOn === "officer";
export const isWaiting = (f: InboxFile) => f.waitingOn === "applicant";
export const isDone = (f: InboxFile) => f.waitingOn === null || f.waitingOn === "admin";

/** The officer's own files in the order to work them: still to decide, oldest first; then approved files waiting for the money to be recorded. */
export function deskQueue(files: InboxFile[]) {
  return files.filter(isMine).sort((a, b) => Number(a.figures.daysToDecision !== null) - Number(b.figures.daysToDecision !== null) || b.figures.daysOpen - a.figures.daysOpen);
}

export function initials(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)).toUpperCase();
}

/** How long the file has been open (or took to decide), coloured once it gets old. */
export function Age({ file }: { file: { figures: FileFigures } }) {
  const { t } = useLanguage();
  const fig = useFigureText();
  const decided = file.figures.daysToDecision;
  if (decided !== null) return <span className="text-ink-soft">{decided < 1 ? t("deskDecidedSameDay") : t("deskDecidedIn", { days: fig.days(decided) })}</span>;
  const n = file.figures.daysOpen;
  const text = n < 1 ? t("deskCameToday") : t("deskOpenFor", { days: fig.days(Math.floor(n)) });
  if (n < AGE_OLD) return <span className="text-ink-soft">{text}</span>;
  const late = n >= AGE_LATE;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 font-semibold ${late ? "bg-danger-soft text-danger-dark" : "bg-note text-warn"}`} title={late ? t("deskLateHint") : undefined}>
      {late && <Icon d="M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" className="size-3.5" />}
      {text}
    </span>
  );
}

export function Status({ file }: { file: { status: LendingStatus; waitingOn: InboxFile["waitingOn"] } }) {
  const { t } = useLanguage();
  const tone =
    file.waitingOn === "officer"
      ? "bg-brand text-white"
      : file.waitingOn === "applicant"
        ? "bg-note text-warn ring-1 ring-note-line ring-inset"
        : file.status === "rejected"
          ? "bg-danger-soft text-danger-dark"
          : file.waitingOn === "admin"
            ? "bg-ink/[0.06] text-ink-soft"
            : "bg-brand-soft text-brand";
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap ${tone}`}>{t(`deskStatus.${file.status}` as MessageKey)}</span>;
}

/** The last inbox seen, so the side menu doesn't flicker empty when moving between the desk and a file. */
let lastInbox: InboxFile[] | null = null;
export const rememberInbox = (files: InboxFile[]) => (lastInbox = files);
export const rememberedInbox = () => lastInbox;

export function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useLanguage();
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{t("deskSearch")}</span>
      <Icon d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-faint" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={t("deskSearch")} className="field field-sm bg-white pl-10" />
    </label>
  );
}

/** Files as friendly rows: initials, name, what they ask for, and where the file is. */
export function FileRows({ files }: { files: InboxFile[] }) {
  const { t } = useLanguage();
  return (
    <ul className="flex flex-col gap-2.5">
      {files.map((f) => (
        <li key={f.id}>
          <Link
            href={`/desk/files/${f.id}`}
            className="group flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 shadow-card transition-[border-color,box-shadow,transform] hover:border-brand/40 hover:shadow-raised active:scale-[0.99]"
          >
            <span aria-hidden className="hidden size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand sm:flex">
              {initials(f.applicantName ?? "?")}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-semibold">{f.applicantName ?? "—"}</span>
                {f.amount ? <span className="font-semibold tabular">{rupees(f.amount)}</span> : null}
              </span>
              <span className="text-sm text-ink-soft">
                {f.schemeName ?? t("deskPlainLoan")}
                {f.district ? ` · ${districtName(f.district)}` : ""}
              </span>
              <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <Status file={f} />
                <Age file={f} />
                {f.openRequests > 0 && (
                  <span className="font-semibold text-warn">{f.openRequests === 1 ? t("deskOpenRequest1") : t("deskOpenRequests", { n: String(f.openRequests) })}</span>
                )}
              </span>
            </span>
            <Icon d="M9 5l7 7-7 7" className="shrink-0 text-ink-faint transition-colors group-hover:text-brand" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
