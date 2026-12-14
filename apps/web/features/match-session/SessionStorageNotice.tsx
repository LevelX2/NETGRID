"use client";

import { useTranslations } from "use-intl/react";
import type { SessionStorageIssue } from "../../app/session-recovery";

export function SessionStorageNotice({
  issues,
  hasActiveSession,
  onRetry,
}: {
  issues: readonly SessionStorageIssue[];
  hasActiveSession: boolean;
  onRetry(): void;
}) {
  const t = useTranslations("SessionStorage");
  if (!issues.length) return null;
  return (
    <section className="notice" role="alert" aria-label={t("title")}>
      <strong>{t("title")}</strong>
      {issues.map((issue) => (
        <p key={`${issue.target}:${issue.operation}:${issue.name}`}>
          {t(`${issue.operation}Failed`, { area: t(`areas.${issue.target}`) })}
        </p>
      ))}
      {hasActiveSession &&
      issues.some((issue) => issue.operation === "write") ? (
        <p>{t("activeSessionHint")}</p>
      ) : null}
      <button type="button" className="button" onClick={onRetry}>
        {t("retry")}
      </button>
    </section>
  );
}
