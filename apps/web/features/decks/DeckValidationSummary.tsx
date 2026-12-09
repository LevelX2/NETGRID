import type { DeckValidationResult } from "@netgrid/decks";
import { useTranslations } from "use-intl/react";
import { localizedDeckValidationIssues } from "../../i18n/deck-validation";
import { useCardImagePreference } from "../cards/card-display-settings";
import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";

type DeckSnapshotView = {
  deckHash: string;
};

export function DeckValidationSummary({
  validation,
  snapshot,
}: {
  validation: DeckValidationResult | null;
  snapshot: DeckSnapshotView | null;
}) {
  const t = useTranslations("Decks.validation");
  const issueT = useTranslations("Decks.issues");
  const cards = useCatalogCardPresentations();
  const { cardLanguage } = useCardImagePreference();
  if (!validation) return null;
  return (
    <div className={`deckValidation ${validation.ok ? "ok" : "bad"}`}>
      <strong>{validation.ok ? t("valid") : t("invalid")}</strong>
      <span>
        {t("cards", { count: validation.totalCards })}
        {validation.agendaPoints !== null
          ? ` · ${t("agendaPoints", { count: validation.agendaPoints })}`
          : ""}
      </span>
      {snapshot ? <small>{snapshot.deckHash}</small> : null}
      {localizedDeckValidationIssues(validation, issueT, {
        cards,
        cardLanguage,
      }).map((message) => (
        <small key={message}>{message}</small>
      ))}
    </div>
  );
}
