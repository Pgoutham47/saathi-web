"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe, type ApplicationView } from "./api";
import { errorKey } from "./errors";
import { nextScreen } from "./routing";

/**
 * The signed-in applicant's application, once they have chosen a scheme or the bank loan.
 * Sends everyone else where they belong: sign-in, the notice, home, or the results to choose.
 */
export function useChosenApplication() {
  const router = useRouter();
  const [view, setView] = useState<ApplicationView | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    getMe()
      .then(async (me) => {
        if (!me) return router.replace("/");
        if (nextScreen(me) !== "/home") return router.replace(nextScreen(me));
        const { current } = await api<{ current: ApplicationView | null }>("/applications/current");
        if (!current) return router.replace("/home");
        if (current.application.stage !== "chosen") return router.replace(current.application.stage === "interview" ? "/apply" : "/apply/results");
        setView(current);
      })
      .catch((e) => setError(errorKey(e)));
  }, [router]);

  return { view, error };
}
