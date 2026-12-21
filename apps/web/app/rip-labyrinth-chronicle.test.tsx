import { markupText, spacedMarkupText } from "../test-utils/markup";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  decoder,
  labyrinth,
  labyrinthEncounter,
} from "../../../tests/cards/labyrinth/fixture";
import { boardCardActionLabel } from "./action-board-ui";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { formatCardTypeLine } from "../features/cards/card-text-lines";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const locales = [
  ["de", de, "Labyrinth", "insgesamt 3", "ICE – Code Gate / RIP"],
  ["en", en, "Labyrinth", "3 in total", "ICE – Code Gate / RIP"],
  ["fr", fr, "Labyrinthe", "3 au total", "Glace – Porte de code / RIP"],
] as const;
it.each(
  [false, true].flatMap((temporary) =>
    [0, 3].flatMap((extra) =>
      locales.map((locale) => [temporary, extra, ...locale] as const),
    ),
  ),
)(
  "shows payment and marker changes (Dreff %s, extra %i) to both sides in %s",
  (temporary, extra, locale, messages, title, remaining, typeLine) => {
    const f = labyrinthEncounter({
      amount: extra,
      credits: 4 + 2 * (1 + extra),
      temporary,
    });
    const cost = 1 + extra;
    let pumped = f.encounter;
    for (let i = 0; i < 4; i++)
      pumped = apply(
        pumped,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    let broken = pumped;
    for (let i = 0; i < 2; i++)
      broken = apply(
        broken,
        "runner",
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      );
    const passed = apply(broken, "runner", (a) => a.type === "continue_run");
    const cards = listPublicCardViews();
    const card = cards.find((c) => c.cardDefinitionId === labyrinth)!;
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
      const actions = view.legalActions.filter((a) => a.source === f.breaker);
      const offer = actions.find((a) => a.type === "break_subroutine");
      expect(offer?.costs).toEqual([{ credits: cost }]);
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
      if (extra && !temporary) expect(label).toContain(title);
      expect(markupText(markup)).toContain(
        label,
      );
    }
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(passed, side);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={view.publicEvents.slice(-3)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={titles}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const body = spacedMarkupText(html);
      expect(body).toContain(title);
      expect(body).toContain(titles[decoder]!.title);
      expect(body).toContain(extra ? remaining : remaining.replace("3", "1"));
      const coinText = (copy: string) =>
        copy.replace(/(\d+) (?:credits?|crédits?)/giu, "$1");
      expect(html).toContain(`data-credit-amount="${cost}"`);
      const surchargeLabel = coinText(
        translate("breakSurcharge", { amount: 3 }),
      );
      if (extra) {
        expect(body.replace(/\s+\./gu, ".")).toContain(
          coinText(translate("breakCost", { amount: cost })),
        );
        expect(body.replace(/\s+\./gu, ".")).toContain(surchargeLabel);
        expect(html).toContain('data-credit-amount="3"');
      } else {
        expect(body.replace(/\s+\./gu, ".")).not.toContain(surchargeLabel);
      }
      expect(view.run).toBeDefined();
    }
  },
);
