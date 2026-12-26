import type { PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { ChroniclePanel } from "./ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
const messages = { de, en, fr };
export function tracePanel(
  cards: readonly {
    cardDefinitionId: number;
    title: string;
    localizations?: Partial<Record<keyof typeof messages, { title: string }>>;
  }[],
) {
  return function panel(
    locale: keyof typeof messages,
    side: "corp" | "runner",
  ) {
    const name = (id: number) => {
      const c = cards.find((card) => card.cardDefinitionId === id)!;
      return c.localizations?.[locale]?.title ?? c.title;
    };
    return {
      name,
      render: (
        events: PublicGameEvent[],
        detailMode: "simple" | "medium" | "full" = "simple",
      ) =>
        accessibleCreditText(
          renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={Object.fromEntries(
                  events
                    .flatMap(publicChronicleCardDefinitionIds)
                    .map((id) => [id, { title: name(id) }]),
                )}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        ),
    };
  };
}
