import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  apply,
  sourceActions,
  strong,
} from "../../../tests/maintenance-window/front-money/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders the two actual source-income modes in %s, from both views",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const overloaded of [false, true]) {
      const f = fixture(0);
      const action = overloaded
        ? strong(f.state, f.source, "rd")
        : sourceActions(f.state, f.source).find(
            (a) => a.type === "activated_card_ability" && !a.payload?.serverId,
          )!;
      const after = apply(f.state, action);
      expect(after.runner.credits).toBe(overloaded ? 4 : 2);
      expect(after.cardInstances[f.source]!.maintenance === true).toBe(
        overloaded,
      );
      for (const side of ["runner", "corp"] as const)
        for (const detailMode of ["simple", "full"] as const) {
          const event = getPlayerView(after, side).publicEvents.at(-1)!;
          const html = accessibleCreditMarkup(
            renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
              >
                <ChroniclePanel
                  events={[event]}
                  side={side}
                  cardDetailsById={{}}
                  cardPresentationsById={cards}
                  displayMode="text-card"
                  detailMode={detailMode}
                  cardLanguage={locale}
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            ),
          );
          const text = html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ");
          expect(text).toContain(cards[651]!.title);
          expect(text).toMatch(
            new RegExp(
              `\\b${overloaded ? 4 : 2} (?:Credits|credits|crédits)\\b`,
            ),
          );
          if (overloaded) expect(text).toMatch(/F&amp;E|R&amp;D/);
          for (const id of [...after.corp.hq, ...after.corp.rd])
            expect(html).not.toContain(id);
        }
    }
  },
);
