import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import { reserveFixture } from "../../../../tests/cards/rez-reserves/fixture";
import { apply } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ScoredAgendaOverlay } from "./ScoredAgendaOverlay";

const messages = { de, en, fr };

function renderScoreArea(
  state: GameState,
  side: Side,
  locale: keyof typeof messages,
  numbered: boolean,
) {
  const native = getPlayerView(state, side);
  const view = numbered ? buildMatchPlayerOffer(native) : native;
  const cards = side === "corp" ? view.own.scoreArea : view.opponent.scoreArea;
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="Europe/Berlin"
    >
      <ScoredAgendaOverlay
        side="corp"
        cards={cards}
        agendaPoints={2}
        agendaPointsToWin={7}
        open
        position={{ kind: "default" }}
        cardDisplayMode="placeholder"
        enrichCard={(card) => card}
        cardActionsFor={() => []}
        actionDisabled={false}
        selectedContext={null}
        onAction={() => undefined}
        onClose={() => undefined}
        onPosition={() => undefined}
      />
    </IntlProvider>,
  );
}

describe("Startup Reserve in the scored agenda window", () => {
  it("shows five coins after scoring and the actual remainder after paying for ICE", () => {
    const fixture = reserveFixture();
    const afterRez = apply(
      fixture.state,
      "corp",
      (action) => action.type === "rez_ice",
    );
    const emptyFixture = reserveFixture({ iceTitle: "Cerberus", cash: 100 });
    const afterEmpty = apply(
      emptyFixture.state,
      "corp",
      (action) => action.type === "rez_ice",
    );
    for (const [state, amount] of [
      [fixture.state, 5],
      [afterRez, 2],
      [afterEmpty, 0],
    ] as const) {
      for (const side of ["corp", "runner"] as const)
        for (const locale of ["de", "en", "fr"] as const)
          for (const numbered of [false, true]) {
            const markup = renderScoreArea(state, side, locale, numbered);
            if (amount > 0)
              expect(markup).toContain('data-testid="restricted-credit-badge"');
            else
              expect(markup).not.toContain(
                'data-testid="restricted-credit-badge"',
              );
            expect(
              markup.match(/class="cardCreditCounterIcon"/gu) ?? [],
            ).toHaveLength(amount);
          }
    }
  });
});
