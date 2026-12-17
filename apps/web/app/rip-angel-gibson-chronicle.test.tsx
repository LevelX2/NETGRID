import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  angelGibsonFixture,
  angelGibsonId,
} from "../../../tests/cards/discard-price-hq-inspection/fixture";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { cardChoiceIsReadonlyPrivateLook } from "./action-board/card-choice";
import { boardCardActionLabel } from "./action-board/card-menu";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Wähle genau 2",
    "gezeigten HQ-Karten",
    "nur dem Runner",
    "beendet die private",
  ],
  [
    "en",
    en,
    "Choose exactly 2",
    "Review the shown",
    "Runner only",
    "finishes the private",
  ],
  [
    "fr",
    fr,
    "exactement 2",
    "cartes du QG montrées",
    "au Runner uniquement",
    "termine la consultation privée",
  ],
] as const)(
  "localizes exact HQ selection, runner-only viewing and redacted chronicles (%s)",
  (locale, messages, select, view, shown, done) => {
    const f = angelGibsonFixture({ targetCards: [493, 432] });
    const initial = getPlayerView(f.before, "runner");
    const offer = initial.legalActions.find(
      (a) => a.payload?.runnerDiscardPriceInspectionTarget === f.hand[0]!.id,
    )!;
    const choosing = apply(
      f.before,
      "runner",
      (a) => a.payload?.runnerDiscardPriceInspectionTarget === f.hand[0]!.id,
    );
    const corp = getPlayerView(choosing, "corp").pendingChoice!;
    expect(choicePromptPresentationLabel(corp, locale)).toContain(select);
    expect(getPlayerView(choosing, "runner").pendingChoice).toBeUndefined();
    const showing = applyChoices(
      choosing,
      "corp",
      corp.options.map((o) => o.id),
    );
    const runner = getPlayerView(showing, "runner").pendingChoice!;
    expect(getPlayerView(showing, "corp").pendingChoice).toBeUndefined();
    expect(choicePromptPresentationLabel(runner, locale)).toContain(view);
    expect(cardChoiceIsReadonlyPrivateLook(runner)).toBe(true);
    expect(
      runner.options.map((o) => o.card?.definitionId).filter(Boolean),
    ).toEqual([493, 432]);
    const finished = applyChoices(showing, "runner", ["done"]);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const menu = boardCardActionLabel(initial, offer, cards, locale);
    expect(menu).toContain(cards[f.hand[0]!.definitionId]!.title);
    expect(menu).toContain("5");
    expect(menu).toContain(
      locale === "de" ? "abwerfen" : locale === "en" ? "Discard" : "Défausser",
    );
    for (const side of ["corp", "runner"] as const) {
      const last = getPlayerView(finished, side).publicEvents.slice(-3);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={last}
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
      for (const phrase of [cards[angelGibsonId]!.title, shown, done])
        expect(plain).toContain(phrase);
      for (const id of [493, 432])
        expect(plain).not.toContain(cards[id]!.title);
    }
  },
);
