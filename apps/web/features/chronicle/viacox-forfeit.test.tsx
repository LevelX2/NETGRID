import { listPublicCardViews } from "@netgrid/cards/server";
import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  installRunnerResourceForTest,
  MECHANIC_SMOKE_DECKS,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };

it("shows the single forfeited Viacox click to both seats when drawing is impossible", () => {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  const state = createGameAfterSetup({
    seed: "viacox-forfeit-2",
    runnerDeck: { ...runner, cards: [{ id: 189, quantity: 1 }, ...runner.cards] },
    corpDeck: corp,
  });
  installRunnerResourceForTest(state, 189);
  for (const id of state.runner.stack.splice(0)) {
    const card = state.cardInstances[id]!;
    card.zone = { side: "runner", zone: "heap" };
    card.faceup = true;
    state.runner.heap.push(id);
  }
  const before = toRunnerTurn(state);
  expect(before.actionEconomy?.grants?.[0]?.dieRoll).toBe(1);
  const after = apply(
    before,
    "runner",
    (a) => a.payload?.actionEconomyAbility === "forced_action_not_possible",
  );
  expect(after.runner.clicks).toBe(4);

  for (const locale of ["de", "en", "fr"] as const) {
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(after, side).publicEvents.slice(-1);
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages[locale]} timeZone="Europe/Berlin">
          <ChroniclePanel
            events={events}
            side={side}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            cardDetailsById={{}}
            cardPresentationsById={catalog}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const text = accessibleCreditText(markup);
      expect(text).toContain(catalog[189]!.title);
      expect(text).toMatch({
        de: /1 Aktion verloren/i,
        en: /lost 1 action/i,
        fr: /1 action perdue/i,
      }[locale]);
    }
  }
});
