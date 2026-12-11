"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SummaryLine } from "@/components/group-ui";
import { AppShell, GROUP_TAB, ShellMessage, useLastNav, type Nav } from "@/components/app-shell";
import { Button, Card, EmptyState, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import type { GroupListItem } from "@/lib/groups-api";
import { GroupForm } from "./group-form";

/** A leader's groups, and setting up a new one. */
export default function GroupsPage() {
  const router = useRouter();
  const { t, ready } = useLanguage();
  const [groups, setGroups] = useState<GroupListItem[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [home, setHome] = useState("/home");
  // Whose tabs to show: known once /me answers; until then the ones shown last, or none.
  const [nav, setNav] = useState<Nav | null>(null);
  const lastNav = useLastNav();
  const shownNav = nav ?? lastNav;
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    getMe()
      .then(async (me) => {
        if (!me) return router.replace("/");
        if (me.user.role === "helper") setHome("/helper");
        setNav(me.user.role === "helper" ? "helper" : "applicant");
        // While acting for someone, this page belongs to the helper or leader: the banner offers the way back.
        const res = await api<{ groups: GroupListItem[] }>("/groups");
        setGroups(res.groups);
        if (res.groups.length === 0 && me.user.role === "applicant" && !me.user.actingBy) setAdding(true);
      })
      .catch((e) => setError(errorKey(e)));
  }, [router]);

  if (!ready || (groups === null && !error)) return <ShellMessage tab={GROUP_TAB[shownNav ?? "applicant"]} nav={shownNav}>{null}</ShellMessage>;

  return (
    <AppShell title={adding ? t("gNewGroup") : t("gGroupsTitle")} back={home === "/home" ? "/me" : home} tab={GROUP_TAB[shownNav ?? "applicant"]} nav={shownNav}>
      <ErrorText>{error && t(error)}</ErrorText>

      {adding ? (
        <GroupForm onSaved={(view) => router.push(`/group/${view.group.id}`)} onCancel={groups?.length ? () => setAdding(false) : undefined} />
      ) : (
        <>
          {groups?.length === 0 && <EmptyState title={t("gGroupsNone")} icon="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM1 21a8 8 0 0 1 16 0M17 3.5a4 4 0 0 1 0 7M19 14a7 7 0 0 1 4 7" />}
          <ul className="grid gap-3 lg:grid-cols-2 lg:gap-4">
            {groups?.map((g) => (
              <li key={g.id}>
                <Link href={`/group/${g.id}`} className="block h-full">
                  <Card className="flex h-full flex-col gap-2 transition-shadow hover:border-brand hover:shadow-raised">
                    <h2 className="text-lg font-semibold">{g.name}</h2>
                    <p className="text-sm text-ink-soft">{t(`gKind.${g.kind}`)}</p>
                    <SummaryLine summary={g.summary} />
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
          <Button className="lg:w-auto lg:self-start lg:px-8" onClick={() => setAdding(true)}>
            {t("gNewGroup")}
          </Button>
        </>
      )}

    </AppShell>
  );
}
