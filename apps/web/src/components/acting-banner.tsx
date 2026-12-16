"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/app-shell";
import { useLanguage } from "@/i18n/language";
import { api } from "@/lib/api";
import type { Acting } from "@/lib/groups-api";

/** Screens where nobody can be acting (signed out, staff); the banner doesn't ask there. */
const QUIET = /^\/($|sign-in|staff|desk|admin|federation)/;

/**
 * Shown on every applicant screen while a helper or a group's leader works for someone else, so it is always clear
 * whose application this is, with a way back to their own page.
 */
export function ActingBanner() {
  const pathname = usePathname();
  const router = useRouter();
  const { t, ready } = useLanguage();
  const [acting, setActing] = useState<Acting | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (QUIET.test(pathname)) return;
    let live = true;
    api<{ acting: Acting | null }>("/acting")
      .then((res) => live && setActing(res.acting))
      .catch(() => live && setActing(null));
    return () => {
      live = false;
    };
  }, [pathname]);

  if (!acting || !ready || QUIET.test(pathname)) return null;

  async function stop() {
    if (!acting) return;
    setBusy(true);
    const back = acting.as === "helper" ? "/helper" : "/group";
    await api("/acting/stop", { method: "POST" }).catch(() => undefined);
    setActing(null);
    setBusy(false);
    router.replace(back);
  }

  const name = acting.name ?? "";
  return (
    // On a laptop: one full-width bar above the app, the note on the left and the way out on the right.
    <div role="status" className="sticky top-0 z-10 border-b-2 border-brand bg-brand-soft px-5 py-3 lg:static lg:px-6">
      <div className="mx-auto flex w-full max-w-md flex-col gap-2 lg:max-w-none lg:flex-row lg:items-center lg:gap-4">
        <span aria-hidden className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-brand text-white lg:flex">
          <Icon d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM1 21a8 8 0 0 1 16 0M17 3.5a4 4 0 0 1 0 7M19 14a7 7 0 0 1 4 7" className="size-[18px]" />
        </span>
        <div className="flex flex-col gap-0.5 lg:flex-1">
          <p className="font-medium">{acting.as === "helper" ? t("gActingHelper", { name }) : t("gActingLeader", { name })}</p>
          {acting.as === "helper" && <p className="text-sm text-ink-soft">{t("hrActingFree")}</p>}
        </div>
        <button
          type="button"
          onClick={stop}
          disabled={busy}
          className="self-start text-brand underline underline-offset-4 lg:min-h-10 lg:shrink-0 lg:self-auto lg:rounded-xl lg:border-[1.5px] lg:border-brand/70 lg:bg-white lg:px-4 lg:font-semibold lg:no-underline lg:transition-colors lg:hover:bg-brand-tint"
        >
          {acting.as === "helper" ? t("gStopActing") : t("gStopGroup")}
        </button>
      </div>
    </div>
  );
}
