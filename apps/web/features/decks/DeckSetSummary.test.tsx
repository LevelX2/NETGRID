import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import { DeckSetSummary } from "./DeckSetSummary";
import type { DeckCardEntry } from "./deck-table-model";

function render(cards: DeckCardEntry[]) {
  return renderToStaticMarkup(
    <IntlProvider locale="de" messages={de} timeZone="UTC">
      <DeckSetSummary
        cards={cards}
        cardDetailsById={{
          1: { setId: "maintenance-window" },
          2: { setId: "proteus" },
          3: { setId: "maintenance-window" },
          4: { setId: "system" },
          5: { setId: "testset" },
          6: { setId: "unknown" },
          7: { setId: "originalset-v1" },
        }}
      />
    </IntlProvider>,
  );
}

describe("deck set summary", () => {
  it("shows only sets with cards in the draft, once in catalogue order", () => {
    const markup = render([
      { cardId: 1, quantity: 3 },
      { cardId: 2, quantity: 1 },
      { cardId: 3, quantity: 2 },
      { cardId: 7, quantity: 0 },
      { cardId: 4, quantity: 1 },
      { cardId: 5, quantity: 1 },
    ]);
    expect(markup.match(/data-pack="[^"]+"/g)).toEqual([
      'data-pack="proteus"',
      'data-pack="maintenance-window"',
    ]);
    expect(markup).toContain('aria-label="Proteus, Wartungsfenster"');
  });
  it("omits the strip for an empty deck", () => expect(render([])).toBe(""));
  it.each([6, 99])(
    "reports incomplete catalogue data for card %s without showing partial results",
    (cardId) => {
      const markup = render([
        { cardId: 2, quantity: 1 },
        { cardId, quantity: 1 },
      ]);
      expect(markup).toContain(de.CardSets.deckSetsUnavailable);
      expect(markup).not.toContain("data-pack=");
    },
  );
});
