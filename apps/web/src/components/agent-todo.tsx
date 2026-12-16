"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api } from "@/lib/api";
import type { TodoItem, TodoKind } from "@/lib/agent-api";

const LINKS: Partial<Record<TodoKind, { href: string; label: MessageKey }>> = {
  missing_documents: { href: "/apply/documents", label: "todoOpenDocuments" },
  income_proof: { href: "/apply/income", label: "todoOpenIncome" },
  approval: { href: "/apply/review", label: "todoOpenReview" },
  next_option: { href: "/apply/next-option", label: "todoOpenNext" },
};

const DOCS = new Set(["identity", "address", "photo", "aadhaar", "quotation", "project_report", "projections", "caste", "business_address", "age"]);

/** What the application is waiting for, from the agent's to-do list. Shown on the home screen. */
export function AgentTodo({ applicationId }: { applicationId: string }) {
  const { t, language } = useLanguage();
  const [tasks, setTasks] = useState<TodoItem[] | null>(null);

  useEffect(() => {
    api<{ tasks: TodoItem[] }>(`/applications/${applicationId}/todo`)
      .then((res) => setTasks(res.tasks))
      .catch(() => setTasks(null));
  }, [applicationId]);

  if (!tasks) return null;
  const date = new Intl.DateTimeFormat(language === "en" ? "en-IN" : `${language}-IN`, { day: "numeric", month: "long" });

  return (
    <Card>
      <h2 className="text-lg font-bold">{t("todoTitle")}</h2>
      {tasks.length === 0 ? (
        <p className="mt-2 text-ink-soft">{t("todoNone")}</p>
      ) : (
        <ul className="mt-2 flex flex-col divide-y divide-line">
          {tasks.map((task) => {
            const link = LINKS[task.kind];
            const items = task.missing.map((id) => t((DOCS.has(id) ? `doc.${id}` : "doc.other") as MessageKey)).join(", ");
            return (
              <li key={task.id} className="flex flex-col gap-1 py-2">
                <span>{t(`todo.${task.kind}` as MessageKey, { items, date: task.opens ? date.format(new Date(task.opens)) : "" })}</span>
                {task.waitingOn === "applicant" && (task.step === "followed_up" || task.step === "escalated") && <span className="text-sm text-ink-soft">{t("todoFollowedUp")}</span>}
                {link && (
                  <Link href={link.href} className="text-brand underline underline-offset-4">
                    {t(link.label)}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-2 text-sm text-ink-soft">{t("todoHint")}</p>
    </Card>
  );
}
