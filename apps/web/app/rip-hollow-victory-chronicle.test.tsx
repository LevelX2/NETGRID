import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  hollowVictory,
  hostileTakeover,
  prepareHiddenScore,
  scoreWithHidden,
} from "../../../tests/cards/negotiated-exchange/score-interrupt-fixture";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Agendapunkte bleiben", "6 Credits zahlen", "Bonus zulassen"],
  [
    "en",
    en,
    "agenda points still count",
    "pay 6 credits",
    "Let the bonus resolve",
  ],
  [
    "fr",
    fr,
    "points d’objectif imprimés sont conservés",
    "payer 6 crédits",
    "Laisser le bonus se résoudre",
  ],
] as const)(
  "shows the exact reaction and public receipt in %s",
  (locale, messages, chronicle, pay, pass) => {
    const f = prepareHiddenScore(hollowVictory, hostileTakeover);
    const offered = scoreWithHidden(f.state, f.agenda);
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    const view = getPlayerView(offered, "runner");
    const choice = view.pendingChoice!;
    expect(
      choiceOptionPresentationLabel(
        choice,
        choice.options[0]!,
        locale,
        cards,
        view,
      ),
    ).toContain(pass);
    expect(
      choiceOptionPresentationLabel(
        choice,
        choice.options[1]!,
        locale,
        cards,
        view,
      ),
    ).toContain(pay);
    expect(getPlayerView(offered, "corp").pendingChoice).toBeUndefined();
    const after = applyChoice(offered, "runner", `interrupt:${f.source}`);
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(after, side).publicEvents.slice(-1)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      )
        .replace(/<[^>]+>/gu, " ")
        .replace(/\s+/gu, " ");
      expect(html).toContain(chronicle);
    }
  },
);
