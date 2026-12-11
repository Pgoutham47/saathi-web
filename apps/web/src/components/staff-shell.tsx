"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon, initials } from "@/components/app-shell";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LoadingBlock, Logo } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, type Me, type Role } from "@/lib/api";

type NavItem = { href: string; label: MessageKey; icon: string; /** Only this exact page counts as this section. */ exact?: boolean; /** Other paths that count as this section. */ also?: string[] };
/** A count beside a section: brand for work waiting, quiet for a plain total. */
export type NavBadge = { n: number; quiet?: boolean };

const ICON = {
  desk: "M4 13h4l2 3h4l2-3h4M6 4h12l2 9v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-6z",
  files: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  overview: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  orgs: "M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18",
  schemes: "M6 3h9l4 4v14H6zM15 3v4h4M9 11h7M9 15h7M9 19h4",
  reports: "M4 20V11M10 20V5M16 20v-6M21 20H3",
  federation: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-4-5.6",
};

/** The sections each staff role works in. Federations use the phone-app frame instead (components/app-shell.tsx). */
const STAFF_NAV: Partial<Record<Role, NavItem[]>> = {
  lender: [
    { href: "/desk", label: "navFiles", icon: ICON.desk, exact: true },
    { href: "/desk/files", label: "navAllFiles", icon: ICON.files, exact: true },
  ],
  agency: [
    { href: "/desk", label: "navFiles", icon: ICON.desk, exact: true },
    { href: "/desk/files", label: "navAllFiles", icon: ICON.files, exact: true },
  ],
  admin: [
    { href: "/staff", label: "navStaffHome", icon: ICON.overview },
    { href: "/desk/admin", label: "navOrgs", icon: ICON.orgs },
    { href: "/admin/schemes", label: "navSchemes", icon: ICON.schemes },
    { href: "/admin/reports", label: "navReports", icon: ICON.reports },
    { href: "/admin/federations", label: "navFederation", icon: ICON.federation },
  ],
};

export function staffNav(role: Role) {
  return STAFF_NAV[role] ?? [];
}

function isActive(item: NavItem, path: string) {
  if (item.exact) return path === item.href;
  return [item.href, ...(item.also ?? [])].some((p) => path === p || (p !== "/staff" && path.startsWith(`${p}/`)));
}

/** Width of the side menu on a laptop; things fixed to the bottom of a staff screen start after it. */
export const STAFF_SIDE = "lg:left-[272px]";

/**
 * A staff screen. On a laptop it is laid out like the applicant's desktop app: a white side menu with Saathi, the
 * role's sections (with a count where there is work waiting), whatever the screen adds there (a lender sees the files
 * waiting on them), and at the bottom who is signed in, language and sign out; then wide content. On a phone the
 * side menu becomes a top bar whose sections scroll sideways.
 */
export function StaffShell({
  me,
  side,
  badges,
  children,
}: {
  me: Me | null;
  /** More for the side menu, under the sections (laptop only). */
  side?: React.ReactNode;
  /** A count next to a section, by its href: files waiting, for example. */
  badges?: Record<string, NavBadge>;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  const path = usePathname();
  const router = useRouter();
  const nav = me ? staffNav(me.user.role) : [];

  async function signOut() {
    await api("/auth/sign-out", { method: "POST" }).catch(() => undefined);
    router.replace("/staff");
  }

  return (
    <div className="flex min-h-dvh w-full">
      <aside className="sticky top-0 hidden h-dvh w-[272px] shrink-0 flex-col border-r border-line bg-white lg:flex">
        <Link href={nav[0]?.href ?? "/staff"} className="flex min-h-[72px] shrink-0 items-center gap-2.5 border-b border-line/80 px-6 text-xl font-bold tracking-tight text-brand">
          <Logo size={32} />
          {t("appName")}
        </Link>

        <div className="scroll-thin flex flex-1 flex-col gap-5 overflow-y-auto px-4 py-5">
          {nav.length > 0 && (
            <nav aria-label={t("navMenu")} className="flex flex-col gap-1">
              {nav.map((item) => {
                const on = isActive(item, path);
                const n = badges?.[item.href];
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={on ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors ${on ? "bg-brand-soft font-semibold text-brand" : "text-ink-soft hover:bg-paper hover:text-ink"}`}
                  >
                    <Icon d={item.icon} className="size-5" />
                    <span className="flex-1">{t(item.label)}</span>
                    {!!n?.n && (
                      <span className={`min-w-6 rounded-full px-1.5 text-center text-xs leading-5 font-bold tabular ${n.quiet ? "bg-paper text-ink-soft" : "bg-brand text-white"}`}>{n.n}</span>
                    )}
                  </Link>
                );
              })}
            </nav>
          )}
          {side}
        </div>

        {me && (
          <div className="flex flex-col gap-2 border-t border-line px-4 py-3">
            <div className="flex items-center gap-3 p-2">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand">
                {initials((me.user.name ?? me.user.email ?? "?").replace(/@.*/, ""))}
              </span>
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="truncate font-semibold">{me.user.name ?? me.user.email}</span>
                <span className="truncate text-sm text-ink-soft">{t(`role.${me.user.role}` as MessageKey)}</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <LanguageSwitcher signedIn compact />
              </div>
              <SignOut onClick={signOut} />
            </div>
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* On a phone: a top bar instead of the side menu. */}
        <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur-md supports-[backdrop-filter]:bg-white/80 lg:hidden">
          <div className="flex min-h-16 w-full flex-wrap items-center gap-x-8 gap-y-2 px-4 py-2 md:px-6">
            <Link href={nav[0]?.href ?? "/staff"} className="flex items-center gap-2 rounded-lg text-xl font-bold tracking-tight text-brand">
              <Logo size={30} />
              {t("appName")}
            </Link>
            {nav.length > 0 && (
              <nav aria-label={t("navMenu")} className="no-scrollbar order-last -mx-1 flex w-full gap-1 overflow-x-auto pb-1 md:order-none md:w-auto md:flex-1 md:pb-0">
                {nav.map((item) => {
                  const on = isActive(item, path);
                  const n = badges?.[item.href];
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={on ? "page" : undefined}
                      className={`flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-[15px] font-medium transition-colors ${on ? "bg-brand-soft font-semibold text-brand" : "text-ink-soft hover:bg-paper hover:text-ink"}`}
                    >
                      {t(item.label)}
                      {!!n?.n && <span className={`rounded-full px-1.5 text-xs leading-5 font-bold tabular ${n.quiet ? "bg-paper text-ink-soft" : "bg-brand text-white"}`}>{n.n}</span>}
                    </Link>
                  );
                })}
              </nav>
            )}
            {me && (
              <div className="ml-auto flex items-center gap-2.5 text-sm">
                <LanguageSwitcher signedIn compact />
                <SignOut onClick={signOut} />
              </div>
            )}
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 md:px-6 md:py-8 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

function SignOut({ onClick }: { onClick: () => void }) {
  const { t } = useLanguage();
  return (
    <button
      type="button"
      onClick={onClick}
      title={t("signOut")}
      className="flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-paper hover:text-ink"
    >
      <Icon d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4" className="size-[18px]" />
      <span className="sr-only">{t("signOut")}</span>
    </button>
  );
}

/** A loading or error screen inside the staff frame. */
export function StaffMessage({ me = null, children }: { me?: Me | null; children?: React.ReactNode }) {
  return <StaffShell me={me}>{children ?? <LoadingBlock />}</StaffShell>;
}
