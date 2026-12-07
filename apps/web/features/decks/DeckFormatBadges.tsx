"use client";
import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";
import { publicCardTitle } from "../../app/public-card-presentation";
import {
  RULES_FORMAT_IDS,
  RULES_FORMAT_PRESENTATION,
  type RulesFormatId,
} from "@netgrid/shared";
import type { DeckFormatReport } from "@netgrid/decks";
import { useTranslations } from "use-intl/react";
import { localizedDeckValidationIssues } from "../../i18n/deck-validation";

export function DeckFormatBadges({
  reports,
  detailed = false,
  preferred,
  onPreferred,
}: {
  reports?: DeckFormatReport[];
  detailed?: boolean;
  preferred?: string;
  onPreferred?(id: RulesFormatId): void;
}) {
  const t = useTranslations("Decks.formats");
  const issueT = useTranslations("Decks.issues");
  const cardPresentations = useCatalogCardPresentations();
  const cardTitle = (id: number) => publicCardTitle(id, cardPresentations);
  return (
    <span
      className={`deckFormatBadges ${detailed ? "detailed" : ""}`}
      aria-label={t("formats")}
    >
      {RULES_FORMAT_IDS.map((id) => {
        const report = reports?.find((entry) => entry.rulesFormatId === id);
        if (!detailed && report && !report.formatLegal) return null;
        const { name, symbol } = RULES_FORMAT_PRESENTATION[id];
        const status = !report ? "pending" : report.status;
        const statusText = t(status);
        const reasons = report
          ? localizedDeckValidationIssues(report.validation, issueT, cardTitle)
          : [];
        const title = `${name}: ${statusText}${report?.formatLegal && !report.playable ? ` · ${t("unavailable")}` : ""}${reasons.length ? ` · ${reasons.join(" · ")}` : ""}`;
        const content = (
          <>
            <b aria-hidden="true">{symbol}</b>
            {detailed ? (
              <span>
                {name} <small>{statusText}</small>
              </span>
            ) : null}
          </>
        );
        return onPreferred ? (
          <button
            type="button"
            className={`deckFormatBadge ${status} ${preferred === id ? "preferred" : ""}`}
            key={id}
            title={title}
            aria-label={title}
            aria-pressed={preferred === id}
            onClick={() => onPreferred(id)}
          >
            {content}
          </button>
        ) : (
          <span
            className={`deckFormatBadge ${status} ${preferred === id ? "preferred" : ""}`}
            key={id}
            title={title}
            aria-label={title}
          >
            {content}
          </span>
        );
      })}
    </span>
  );
}
