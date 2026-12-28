"use client";
import { RULES_FORMAT_PRESENTATION, type RulesFormatId } from "@netgrid/shared";
import type { DeckFormatReport } from "@netgrid/decks";
import { useTranslations } from "use-intl/react";
import { DeckFormatBadges } from "./DeckFormatBadges";
import { useDeckValidationIssues } from "./useDeckValidationIssues";

export type DeckFormatReviewProps = {
  reports?: DeckFormatReport[];
  preferred: string;
  onPreferred?(id: RulesFormatId): void;
  error?: string;
};

export function DeckFormatReview({
  reports,
  preferred,
  onPreferred,
  error,
}: DeckFormatReviewProps) {
  const t = useTranslations("Decks.formats");
  const validationIssues = useDeckValidationIssues();
  return (
    <section className="deckFormatReview" aria-label={t("formats")}>
      <small>{t(onPreferred ? "preferred" : "formats")}</small>
      <DeckFormatBadges
        {...(reports ? { reports } : {})}
        detailed
        preferred={preferred}
        {...(onPreferred ? { onPreferred } : {})}
      />
      {error ? (
        <p className="error" role="alert">
          {t("error")} <code>{error}</code>
        </p>
      ) : null}
      <details>
        <summary>{t("details")}</summary>
        {reports?.map((report) => (
          <div key={report.rulesFormatId} className="deckFormatReasons">
            <strong>
              {RULES_FORMAT_PRESENTATION[report.rulesFormatId].name}:{" "}
              {t(report.status)}
            </strong>
            <p>{t(`rules.${report.rulesFormatId}`)}</p>
            {report.formatLegal && !report.playable ? (
              <p>{t("unavailable")}</p>
            ) : null}
            {validationIssues(report.validation).map((reason, index) => (
              <p key={index}>{reason}</p>
            ))}
          </div>
        ))}
        <p className="meta">{t("generalErrata")}</p>
      </details>
    </section>
  );
}
