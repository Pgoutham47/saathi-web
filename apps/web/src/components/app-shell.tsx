"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LoadingBlock, Logo, buttonClass } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { getMe, type Me } from "@/lib/api";
import { useSharedJourney, type Journey } from "@/lib/journey";

/** Whose tabs the bottom bar shows: the applicant's, a helper's or a federation's. */
export type Nav = "applicant" | "helper" | "federation";
export type Tab = "home" | "ask" | "me" | "people" | "groups" | "helpers";

/** Whose tabs this browser tab showed last, so a screen that only learns it after loading can start with the right ones. */
const LAST_NAV = "saathi.nav";

function readLastNav(): Nav | null {
  try {
    const found = sessionStorage.getItem(LAST_NAV);
    return found === "applicant" || found === "helper" || found === "federation" ? found : null;
  } catch {
    return null;
  }
}

/** The tabs shown last in this browser tab (null if none yet, or on the server). Its own value is only a guess: use it while loading. */
export function useLastNav(): Nav | null {
  return useSyncExternalStore(
    () => () => undefined,
    readLastNav,
    () => null,
  );
}

const BACK = "flex size-11 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/5 active:bg-ink/10";

type TabItem = { id: Tab; href: string; label: "tabHome" | "tabAsk" | "tabMe" | "tabPeople" | "tabGroups" | "tabHelpers"; icon: React.ReactNode };

const ME_ICON = <Icon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0" />;
const PEOPLE_ICON = <Icon d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM1 21a8 8 0 0 1 16 0M17 3.5a4 4 0 0 1 0 7M19 14a7 7 0 0 1 4 7" />;

const NAVS: Record<Nav, TabItem[]> = {
  applicant: [
    { id: "home", href: "/home", label: "tabHome", icon: <Icon d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /> },
    { id: "ask", href: "/apply", label: "tabAsk", icon: <Icon d="M4 5h16v11H9l-5 4z" /> },
    { id: "me", href: "/me", label: "tabMe", icon: ME_ICON },
  ],
  helper: [
    { id: "people", href: "/helper", label: "tabPeople", icon: PEOPLE_ICON },
    { id: "me", href: "/helper/me", label: "tabMe", icon: ME_ICON },
  ],
  federation: [
    { id: "groups", href: "/federation", label: "tabGroups", icon: <Icon d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" /> },
    { id: "helpers", href: "/federation/helpers", label: "tabHelpers", icon: PEOPLE_ICON },
    { id: "me", href: "/federation/me", label: "tabMe", icon: ME_ICON },
  ],
};

/** The tab a group screen sits under, for each set of tabs. */
export const GROUP_TAB: Record<Nav, Tab> = { applicant: "me", helper: "people", federation: "groups" };

const DESKTOP = "(min-width: 1024px)";

/** True on a laptop or desktop screen (Tailwind's lg and up), where screens are laid out as a desktop app. */
export function useDesktop() {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(DESKTOP);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

/** How wide a screen's content gets on a laptop: normal for reading and forms, wide for dashboards and lists. */
const WIDTH = { normal: "lg:max-w-4xl", wide: "lg:max-w-6xl" } as const;

/**
 * A screen laid out like a phone app: a top bar (back arrow, title, step progress), the screen's content, and a bar
 * fixed at the bottom with the screen's main button and the tabs of whoever uses it (applicant, helper or federation).
 * One screen does one job; its main action is always in reach without scrolling.
 *
 * On a laptop (lg and up) the same screen is a desktop app: a side menu with the tabs (and, for an applicant, every
 * step of their application), a top bar with the title and progress, content in a wide column, and the main buttons
 * at the bottom right at their own width.
 */
export function AppShell({
  title,
  back,
  progress,
  headerAction,
  action,
  actionLayout = "buttons",
  width = "normal",
  tab,
  nav = "applicant",
  children,
}: {
  title: string;
  /** Where the back arrow goes (a page, or a smaller view inside this page); none on a tab's own screen. */
  back?: string | (() => void);
  /** "Step n of total", with a bar, and optionally more about this step. */
  progress?: { n: number; total: number; detail?: string };
  /** A small control at the right of the top bar. */
  headerAction?: React.ReactNode;
  /** The screen's main button(s), fixed at the bottom. */
  action?: React.ReactNode;
  /** buttons: on a laptop, side by side at the right. composer: a message box, as wide as the content. */
  actionLayout?: "buttons" | "composer";
  width?: keyof typeof WIDTH;
  /** The tab this screen belongs to. */
  tab: Tab;
  /** Whose tabs to show; the applicant's unless said. Null keeps their space (not known yet); false leaves no space (a visitor). */
  nav?: Nav | null | false;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  const wide = WIDTH[width];

  useEffect(() => {
    if (!nav) return;
    try {
      sessionStorage.setItem(LAST_NAV, nav);
    } catch {
      // Storage switched off: screens just wait for the answer before showing tabs.
    }
  }, [nav]);

  return (
    <div className="flex min-h-dvh w-full flex-1 bg-paper">
      {nav !== false && <SideNav nav={nav} tab={tab} step={progress?.n} />}

      {/* On a phone: one narrow column, like an app. On a laptop: the whole space next to the side menu. */}
      <div className="mx-auto flex min-h-dvh w-full max-w-md min-w-0 flex-1 flex-col bg-paper md:shadow-[0_0_0_1px_var(--color-line),0_10px_40px_rgb(15_30_24/0.06)] lg:mx-0 lg:max-w-none lg:shadow-none">
        <header className="sticky top-0 z-20 border-b border-line/80 bg-white/90 backdrop-blur-md supports-[backdrop-filter]:bg-white/80">
          <div className={`lg:mx-auto lg:flex lg:min-h-[72px] lg:items-center lg:gap-8 lg:px-6 ${wide}`}>
            <div className="flex min-h-14 min-w-0 items-center gap-1.5 px-2 lg:flex-1 lg:px-0">
              {typeof back === "string" ? (
                <Link href={back} aria-label={t("journeyBack")} className={BACK}>
                  <Icon d="M15 5l-7 7 7 7" />
                </Link>
              ) : back ? (
                <button type="button" onClick={back} aria-label={t("journeyBack")} className={BACK}>
                  <Icon d="M15 5l-7 7 7 7" />
                </button>
              ) : nav === false ? (
                // No side menu (a visitor): the logo goes home.
                <Link href="/" aria-label={t("appName")} className="flex size-11 shrink-0 items-center justify-center rounded-full">
                  <Logo size={30} />
                </Link>
              ) : (
                // On a laptop the side menu has the logo.
                <span className="flex size-11 shrink-0 items-center justify-center lg:hidden" aria-hidden>
                  <Logo size={30} />
                </span>
              )}
              <h1 className={`min-w-0 flex-1 truncate text-[17px] font-semibold tracking-tight lg:text-2xl lg:font-bold ${back || nav === false ? "" : "lg:pl-2"}`}>{title}</h1>
              {headerAction}
              {nav && (
                <div className="ml-2 hidden lg:block">
                  <LanguageSwitcher signedIn compact />
                </div>
              )}
            </div>
            {progress && (
              <div className="px-4 pb-3 lg:w-72 lg:shrink-0 lg:px-0 lg:pb-0">
                <p className="truncate text-xs font-semibold text-brand lg:text-[13px]">
                  {t("journeyOf", { n: String(progress.n), total: String(progress.total) })}
                  {progress.detail && <span className="font-normal text-ink-soft"> · {progress.detail}</span>}
                </p>
                <div className="mt-1.5 flex gap-1" aria-hidden>
                  {Array.from({ length: progress.total }, (_, i) => (
                    <span
                      key={i}
                      className={`h-1 flex-1 rounded-full transition-colors lg:h-1.5 ${i < progress.n - 1 ? "bg-brand" : i === progress.n - 1 ? "bg-brand/60" : "bg-line"}`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className={`flex w-full flex-1 flex-col gap-4 px-4 pt-5 pb-8 lg:mx-auto lg:gap-6 lg:px-6 lg:pt-8 lg:pb-12 ${wide}`}>{children}</main>

        {/* On a laptop the tabs are in the side menu, so only the main buttons stay at the bottom. */}
        <div
          className={`sticky bottom-0 z-20 bg-white shadow-bar lg:border-t lg:border-line lg:bg-white/95 lg:shadow-none lg:backdrop-blur-md ${action ? "" : nav === false ? "hidden" : "lg:hidden"}`}
        >
          {action && (
            <div
              className={`flex flex-col gap-2 px-4 pt-3 lg:mx-auto lg:px-6 lg:py-4 ${wide} ${nav ? "pb-2" : "pb-[max(0.75rem,env(safe-area-inset-bottom))]"} ${
                actionLayout === "buttons"
                  ? "lg:flex-row-reverse lg:flex-wrap lg:items-center lg:justify-start lg:gap-3 lg:[&>*]:w-auto lg:[&>a]:min-w-60 lg:[&>button]:min-w-60"
                  : ""
              }`}
            >
              {action}
            </div>
          )}
          {nav ? (
            <nav aria-label={t("tabsLabel")} className={`flex px-2 pb-[env(safe-area-inset-bottom)] lg:hidden ${action ? "border-t border-line/70" : ""}`}>
              {NAVS[nav].map((item) => {
                const on = tab === item.id;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    aria-current={on ? "page" : undefined}
                    className={`group flex min-h-15 flex-1 flex-col items-center justify-center gap-1 text-xs transition-colors ${on ? "font-semibold text-brand" : "text-ink-soft hover:text-ink"}`}
                  >
                    <span className={`flex h-7 w-14 items-center justify-center rounded-full transition-colors ${on ? "bg-brand-soft" : "group-hover:bg-ink/5"}`}>{item.icon}</span>
                    {t(item.label)}
                  </Link>
                );
              })}
            </nav>
          ) : nav === null && (
            // Same height as the tab bar, so nothing jumps when the tabs arrive.
            <div aria-hidden className="min-h-15 pb-[env(safe-area-inset-bottom)] lg:hidden" />
          )}
        </div>
      </div>
    </div>
  );
}

/** Who is signed in, kept between screens so the side menu doesn't flicker. */
let lastMe: Me | null = null;

/**
 * The side menu on a laptop (hidden on a phone, which has the tab bar): Saathi, the tabs, for an applicant every step
 * of the application with where they are, and at the bottom who is signed in and the language. Null keeps it empty
 * until whose tabs these are is known.
 */
function SideNav({ nav, tab, step }: { nav: Nav | null; tab: Tab; step?: number }) {
  const { t } = useLanguage();
  const desktop = useDesktop();
  const [me, setMe] = useState<Me | null>(lastMe);
  const journey = useSharedJourney(desktop && nav === "applicant");

  useEffect(() => {
    if (!desktop || !nav) return;
    getMe()
      .then((found) => {
        lastMe = found;
        setMe(found);
      })
      .catch(() => undefined);
  }, [desktop, nav]);

  const meHref = nav ? NAVS[nav].find((item) => item.id === "me")?.href : undefined;

  return (
    <aside className="sticky top-0 hidden h-dvh w-[272px] shrink-0 flex-col overflow-y-auto border-r border-line bg-white lg:flex">
      <Link href={nav ? NAVS[nav][0].href : "/"} className="flex min-h-[72px] shrink-0 items-center gap-2.5 border-b border-line/80 px-6 text-xl font-bold tracking-tight text-brand">
        <Logo size={32} />
        {t("appName")}
      </Link>

      <div className="flex flex-1 flex-col gap-5 px-4 py-5">
        {nav && (
          <nav aria-label={t("tabsLabel")} className="flex flex-col gap-1">
            {NAVS[nav].map((item) => {
              const on = tab === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={on ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors ${on ? "bg-brand-soft font-semibold text-brand" : "text-ink-soft hover:bg-paper hover:text-ink"}`}
                >
                  {item.icon}
                  {t(item.label)}
                </Link>
              );
            })}
          </nav>
        )}

        {nav === "applicant" && journey && <JourneyMenu journey={journey} step={step} />}
      </div>

      {nav && me && (
        <div className="border-t border-line px-4 py-3">
          <Link href={meHref ?? "/"} className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-paper">
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand">
              {me.user.name ? initials(me.user.name) : <Icon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0" className="size-5" />}
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate font-semibold">{me.user.name ?? t("hello")}</span>
              {me.user.phone && <span className="truncate text-sm text-ink-soft">{me.user.phone}</span>}
            </span>
          </Link>
        </div>
      )}
    </aside>
  );
}

/** Every step of the application in the side menu: done, now, later; the open one marked; steps that can be opened are links. */
function JourneyMenu({ journey, step }: { journey: Journey; step?: number }) {
  const { t } = useLanguage();
  const path = usePathname();
  const done = journey.steps.filter((s) => s.state === "done").length;
  const here = step ?? journey.steps.find((s) => s.href === path)?.number;

  return (
    <section aria-labelledby="side-journey" className="flex flex-col gap-3 rounded-2xl border border-line bg-paper/70 px-4 pt-4 pb-2">
      <div className="flex flex-col gap-1">
        <h2 id="side-journey" className="text-xs font-semibold tracking-wide text-ink-soft uppercase">
          {t("journeyYourApp")}
        </h2>
        <p className="text-sm font-semibold">{journey.sent ? t("journeySentDone") : t("journeyDoneCount", { done: String(done), total: String(journey.steps.length) })}</p>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
          <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${(done / journey.steps.length) * 100}%` }} />
        </div>
      </div>
      <ol className="flex flex-col">
        {journey.steps.map((s, i) => {
          const on = s.number === here;
          const open = !journey.sent && s.state !== "locked";
          const body = (
            <>
              <span className="flex flex-col items-center self-stretch" aria-hidden>
                <span
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    s.state === "done" ? "bg-brand text-white" : s.state === "now" ? "border-2 border-brand bg-white text-brand" : "border-2 border-line-strong bg-white text-ink-faint"
                  }`}
                >
                  {s.state === "done" ? <Icon d="M5 12.5l4.5 4.5L19 7.5" className="size-3.5" /> : s.number}
                </span>
                {i < journey.steps.length - 1 && <span className={`w-0.5 flex-1 ${s.state === "done" ? "bg-brand/40" : "bg-line"}`} />}
              </span>
              <span className="flex min-w-0 flex-col pb-2">
                <span className={`text-sm leading-snug ${on ? "font-semibold text-ink" : s.state === "locked" ? "text-ink-faint" : "text-ink"}`}>{t(`journey.${s.id}` as MessageKey)}</span>
                <span className={`text-xs ${s.state === "now" ? "font-medium text-brand" : "text-ink-soft"}`}>
                  {t(`journeyState.${journey.sent && s.state === "optional" ? "skipped" : s.state}` as MessageKey)}
                </span>
              </span>
            </>
          );
          const style = `-mx-2 flex gap-3 rounded-xl px-2 pt-1 ${on ? "bg-white ring-1 ring-line" : ""}`;
          return (
            <li key={s.id}>
              {open ? (
                <Link href={s.href} aria-current={on ? "step" : undefined} className={`${style} transition-colors hover:bg-white`}>
                  {body}
                </Link>
              ) : (
                <div className={style}>{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** One or two letters for a name, for a round avatar. */
export function initials(name: string) {
  const words = name.split(/[\s._-]+/).filter(Boolean);
  if (words.length === 0) return "?";
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
}

/** A line icon, 22px, in the text colour. */
export function Icon({ d, className = "" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d={d} />
    </svg>
  );
}

/** A row that opens another screen: label, optional detail and status, and a chevron. */
export function RowLink({ href, onClick, title, detail, badge }: { href?: string; onClick?: () => void; title: React.ReactNode; detail?: React.ReactNode; badge?: React.ReactNode }) {
  const body = (
    <>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="font-semibold">{title}</span>
        {detail && <span className="text-sm text-ink-soft">{detail}</span>}
        {badge && <span className="mt-1">{badge}</span>}
      </span>
      <Icon d="M9 5l7 7-7 7" className="shrink-0 text-ink-soft" />
    </>
  );
  const style =
    "flex min-h-15 w-full items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-left shadow-card transition-[border-color,box-shadow,transform] hover:border-brand/40 hover:shadow-raised active:scale-[0.99]";
  return href ? (
    <Link href={href} className={style}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={style}>
      {body}
    </button>
  );
}

/** A part of the screen that stays closed until tapped, so the screen stays short. */
export function Fold({ title, detail, open, children }: { title: React.ReactNode; detail?: React.ReactNode; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group rounded-2xl border border-line bg-white shadow-card">
      <summary className="flex min-h-15 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 transition-colors hover:bg-brand-tint/60 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{title}</span>
          {detail && <span className="text-sm text-ink-soft">{detail}</span>}
        </span>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-paper text-ink-soft transition-transform group-open:rotate-180">
          <Icon d="M6 9l6 6 6-6" className="size-[18px]" />
        </span>
      </summary>
      <div className="animate-fade-in border-t border-line p-4 [&>section]:border-0 [&>section]:p-0 [&>section]:shadow-none">{children}</div>
    </details>
  );
}

/** A main button that is a link. */
export function LinkButton({ href, children, variant = "primary" }: { href: string; children: React.ReactNode; variant?: "primary" | "secondary" }) {
  return (
    <Link href={href} className={`${buttonClass(variant)} py-3`}>
      {children}
    </Link>
  );
}

/** A loading or error screen inside the app frame. */
export function ShellMessage({ tab, nav, children }: { tab: Tab; nav?: Nav | null; children: React.ReactNode }) {
  const { t, ready } = useLanguage();
  return (
    <AppShell title={ready ? t("appName") : "Saathi"} tab={tab} nav={nav}>
      {children ?? <LoadingBlock />}
    </AppShell>
  );
}
