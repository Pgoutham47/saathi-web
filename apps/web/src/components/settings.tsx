"use client";

import Link from "next/link";
import { Icon, initials } from "@/components/app-shell";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button, Card } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";

/** Line icons for settings rows. */
export const SETTING_ICONS = {
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3z",
  group: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM1 21a8 8 0 0 1 16 0M17 3.5a4 4 0 0 1 0 7M19 14a7 7 0 0 1 4 7",
  helpers: "M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20a6 6 0 0 1 12 0M14 14.5a6 6 0 0 1 8 5.5",
  history: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  privacy: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  staff: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
};

export type SettingRow = { href: string; title: MessageKey; detail?: MessageKey; icon: string };

/**
 * A Me tab on a laptop, laid out as a settings page: who is signed in with sign out beside it, then one list with
 * the language first and the pages behind Me as rows. Phones keep their own simpler Me screen.
 */
export function DesktopSettings({
  name,
  detail,
  rows,
  busy,
  onSignOut,
  error,
}: {
  name: string | null;
  /** The line under the name: the phone number, or the role. */
  detail?: React.ReactNode;
  rows: SettingRow[];
  busy: boolean;
  onSignOut: () => void;
  error?: React.ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <>
      <Card className="flex items-center gap-5 p-6">
        <span aria-hidden className="flex size-16 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xl font-bold text-brand">
          {name ? initials(name) : <Icon d={SETTING_ICONS.person} className="size-7" />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="truncate text-2xl font-bold tracking-tight">{name ?? t("hello")}</h2>
          {detail && <p className="text-ink-soft">{detail}</p>}
        </div>
        <Button variant="secondary" size="md" className="w-auto shrink-0 px-5" onClick={onSignOut} disabled={busy}>
          <Icon d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4" className="size-[18px]" />
          {t("signOut")}
        </Button>
      </Card>
      {error}

      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="flex items-center gap-4 px-6 py-5">
          <SettingIcon d={SETTING_ICONS.globe} />
          <h3 className="flex-1 font-semibold">{t("language")}</h3>
          <div className="w-80 shrink-0">
            <LanguageSwitcher signedIn />
          </div>
        </div>
        {rows.length > 0 && (
          <ul className="divide-y divide-line border-t border-line">
            {rows.map((row) => (
              <li key={row.href}>
                <Link href={row.href} className="group flex items-center gap-4 px-6 py-5 transition-colors hover:bg-brand-tint/60">
                  <SettingIcon d={row.icon} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-semibold">{t(row.title)}</span>
                    {row.detail && <span className="text-sm text-ink-soft">{t(row.detail)}</span>}
                  </span>
                  <Icon d="M9 5l7 7-7 7" className="shrink-0 text-ink-soft transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function SettingIcon({ d }: { d: string }) {
  return (
    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
      <Icon d={d} className="size-5" />
    </span>
  );
}
