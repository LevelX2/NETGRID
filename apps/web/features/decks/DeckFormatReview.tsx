"use client";
import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";
import { publicCardTitle } from "../../app/public-card-presentation";
import { RULES_FORMAT_PRESENTATION, type RulesFormatId } from "@netgrid/shared";
import type { DeckFormatReport } from "@netgrid/decks";
import { useTranslations } from "use-intl/react";
import { DeckFormatBadges } from "./DeckFormatBadges";
import { localizedDeckValidationIssues } from "../../i18n/deck-validation";

export function DeckFormatReview({
  reports,
  preferred,
  onPreferred,
  error,
}: {
  reports?: DeckFormatReport[];
  preferred: string;
  onPreferred?(id: RulesFormatId): void;
  error?: string;
}) {
  const t = useTranslations("Decks.formats");
  const issueT = useTranslations("Decks.issues");
  const cardPresentations = useCatalogCardPresentations();
  const cardTitle = (id: number) => publicCardTitle(id, cardPresentations);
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
            {localizedDeckValidationIssues(
              report.validation,
              issueT,
              cardTitle,
            ).map((reason, index) => (
              <p key={index}>{reason}</p>
            ))}
          </div>
        ))}
        <p className="meta">{t("generalErrata")}</p>
      </details>
    </section>
  );
}
