import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  decoder,
  pumpVariableDecoder,
  variableAccessCode,
  variableAccessFixture,
} from "../../../tests/cards/variable-access-code/fixture";
import { boardCardActionLabel } from "./action-board-ui";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { formatCardTypeLine } from "../features/cards/card-text-lines";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Variabler Zugangscode", "insgesamt 3", "ICE – Code Gate / RIP"],
  ["en", en, "Variable Access Code", "3 in total", "ICE – Code Gate / RIP"],
  [
    "fr",
    fr,
    "Variable Access Code",
    "3 au total",
    "Glace – Porte de code / RIP",
  ],
] as const)(
  "shows the exact surcharge, both cards, and resulting marker count to both sides in %s",
  (locale, messages, title, remaining, typeLine) => {
    const f = variableAccessFixture();
    const pumped = pumpVariableDecoder(f.encounter, f.primary);
    const broken = apply(
      pumped,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.primary,
    );
    const passed = apply(broken, "runner", (a) => a.type === "continue_run");
    const cards = listPublicCardViews();
    const card = cards.find((c) => c.cardDefinitionId === variableAccessCode)!;
    const titles = Object.fromEntries(
      cards.map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const classify = createTranslator({
      locale,
      messages,
      namespace: "Cards.classification",
      onError(e) {
        throw e;
      },
    });
    expect(
      formatCardTypeLine(
        { type: card.cardType, subtypes: card.subtypes },
        classify,
        locale,
      ),
    ).toBe(typeLine);
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
      onError(e) {
        throw e;
      },
    });
    const native = getPlayerView(pumped, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const actions = view.legalActions.filter((a) => a.source === f.primary);
      const offer = actions.find((a) => a.type === "break_subroutine");
      expect(offer?.costs).toEqual([{ credits: 4 }]);
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <CardActionsPopover
            actions={actions}
            anchorRef={{ current: null }}
            disabled={false}
            actionLabelForAction={(a) =>
              boardCardActionLabel(view, a, titles, locale)
            }
            onAction={() => {}}
          />
        </IntlProvider>,
      );
      const label = boardCardActionLabel(view, offer!, titles, locale);
      expect(label).toContain(title);
      expect(markup.replace(/<[^>]*>/gu, "").replace(/&amp;/gu, "&")).toContain(
        label,
      );
    }
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(passed, side);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={view.publicEvents.slice(-2)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={titles}
            displayMode="text-card"
            detailMode="full"
            cardLanguage="en"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const body = html.replace(/<[^>]*>/g, " ").replace(/\s+/gu, " ");
      expect(body).toContain(title);
      expect(body).toContain(titles[decoder]!.title);
      expect(body).toContain(remaining);
      const coinText = (copy: string) =>
        copy.replace(/(\d+) (?:credits?|crédits?)/giu, "$1");
      expect(body.replace(/\s+\./gu, ".")).toContain(
        coinText(translate("breakCost", { amount: 4 })),
      );
      expect(html).toContain('data-credit-amount="4"');
      expect(body.replace(/\s+\./gu, ".")).toContain(
        coinText(translate("breakSurcharge", { amount: 3 })),
      );
      expect(html).toContain('data-credit-amount="3"');
      expect(view.run).toBeDefined();
    }
  },
);
