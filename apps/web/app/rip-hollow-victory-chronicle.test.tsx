import { spacedMarkupText } from "../test-utils/markup";
import { agendaPoints } from "../../../packages/engine/src/game/win-conditions";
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
    const passOption = choice.options.find((option)=>option.id==="pass")!;
    const payOption = choice.options.find((option)=>option.id===`interrupt:${f.source}`)!;
    expect(
      choiceOptionPresentationLabel(
        choice,
        passOption,
        locale,
        cards,
        view,
      ),
    ).toContain(pass);
    expect(
      choiceOptionPresentationLabel(
        choice,
        payOption,
        locale,
        cards,
        view,
      ),
    ).toContain(pay);
    expect(getPlayerView(offered, "corp").pendingChoice).toBeUndefined();
    const after = applyChoice(offered, "runner", payOption.id);
    const declined = applyChoice(offered, "runner", passOption.id);
    expect(after.corp.scoreArea).toContain(f.agenda);
    expect(agendaPoints(after,"corp")).toBe(agendaPoints(f.state,"corp") + 1);
    expect(agendaPoints(declined,"corp")).toBe(agendaPoints(after,"corp"));
    expect(after.runner.credits).toBe(offered.runner.credits - 6);
    expect(after.runner.heap).toContain(f.source);
    expect(after.corp.credits).toBe(offered.corp.credits);
    expect(declined.corp.credits).toBe(offered.corp.credits + 5);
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
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(spacedMarkupText(html)).toContain(chronicle);
    }
  },
);
