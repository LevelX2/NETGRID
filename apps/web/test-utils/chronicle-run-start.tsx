import { accessibleCreditText } from "./markup";
import type { PublicCardView } from "@netgrid/cards/public";
import type { PublicGameEvent } from "@netgrid/shared";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { formatChronicleEvent, type ChronicleTranslate } from "../features/chronicle/chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

export const messages = { de, en, fr };

export function presentation(
  cards: readonly Pick<PublicCardView, "cardDefinitionId" | "title" | "localizations">[],
  locale: keyof typeof messages,
  side: "corp" | "runner" | "observer",
) {
  const translate = createTranslator({
    locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
  }) as unknown as ChronicleTranslate;
  const cardPresentationsById = Object.fromEntries(cards.map(c => [
    c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
  ]));
  const context = { cardPresentationsById, translate };
  function show(event: PublicGameEvent, runGroupServerId?: string) {
    return formatChronicleEvent(event, side, {
      ...context, ...(runGroupServerId ? { runGroupServerId } : {}),
    });
  }
  function renderMarkup(events: PublicGameEvent[], mode: "simple" | "medium" | "full") {
    return renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
        <ChroniclePanel events={events} side={side} displayMode="text-card" detailMode={mode}
          cardLanguage={locale} cardDetailsById={{}} cardPresentationsById={cardPresentationsById}
          onFocusCard={() => {}} />
      </IntlProvider>,
    );
  }
  function render(events: PublicGameEvent[], mode: "simple" | "medium" | "full") {
    return accessibleCreditText(renderMarkup(events, mode));
  }
  return { ...context, render, renderMarkup, show };
}
