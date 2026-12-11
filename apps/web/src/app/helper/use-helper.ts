"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { MessageKey } from "@/i18n/messages";
import { getMe, type Me } from "@/lib/api";
import { errorKey } from "@/lib/errors";

/** The signed-in helper, for the helper's own screens; anyone else is sent where they belong. */
export function useHelper() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    getMe()
      .then((found) => {
        if (!found) return router.replace("/");
        // While acting, /me is the person helped: their screens are the place to be.
        if (found.user.actingBy) return router.replace("/home");
        if (found.user.role !== "helper") return router.replace("/home");
        if (!found.consent.given) return router.replace("/notice");
        setMe(found);
      })
      .catch((e) => setError(errorKey(e)));
  }, [router]);

  return { me, error };
}
