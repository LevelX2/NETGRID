import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { weaselFixture, weasel } from "../../../tests/cards/weasel/fixture";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { cardChoiceIsReadonlyPrivateLook } from "./action-board/card-choice";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "Reihenfolge bleibt unverändert", "Stackkarten"],
  ["en", en, "without changing their order", "top of your stack"],
  ["fr", fr, "sans changer leur ordre", "de la pile"],
] as const)(
  "shows the private ordered inspection and only a count to both sides in %s",
  (locale, messages, hidden, prompt) => {
    const f = weaselFixture();
    f.state.corp.clicks = 0;
    const on = apply(f.state, "corp", (a) => a.type === "end_turn");
    const pending = getPlayerView(on, "runner").pendingChoice!;
    expect(cardChoiceIsReadonlyPrivateLook(pending)).toBe(true);
    expect(choicePromptPresentationLabel(pending, locale)).toContain(prompt);
    expect(
      pending.options.slice(0, 2).map((o) => o.card?.definitionId),
    ).toEqual([213, 216]);
    expect(getPlayerView(on, "corp").pendingChoice).toBeUndefined();
    const done = applyChoice(on, "runner", "done");
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(done, side).publicEvents.slice(-2)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const plain = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(plain).toContain(cards[weasel]!.title);
      expect(plain).toContain(hidden);
      expect(plain).toMatch(/\b2\b/u);
      expect(plain).not.toContain(cards[213]!.title);
      expect(plain).not.toContain(cards[216]!.title);
    }
  },
);
