import { listPublicCardViews } from "@netgrid/cards/server";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { beginWu, wu, wuFixture } from "../../../tests/cards/wu/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { cardChoiceIsReadonlyPrivateLook } from "./action-board/card-choice";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { localizedActionButtonLabel } from "./action-board/localized-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Oberste F&E-Karten",
    "1 Credit für das Mischen",
    "1 Credit zahlen",
    "2 oberste F&E-Karten",
    "zahlt 1 und mischt",
    "lässt F&E unverändert",
  ],
  [
    "en",
    en,
    "top cards of R&D",
    "Pay 1 credit to shuffle",
    "Pay 1 and shuffle",
    "top 2 cards of R&D",
    "pays 1 and shuffles",
    "leaves R&D in order",
  ],
  [
    "fr",
    fr,
    "premières cartes de R&D",
    "Payer 1 crédit pour mélanger",
    "Payer 1 crédit et mélanger",
    "2 premières cartes de R&D",
    "paie 1 et mélange",
    "ne mélange pas R&D",
  ],
] as const)(
  "shows private preview and public preview count/shuffle outcome in %s without exposing R&D contents",
  (locale, messages, viewLabel, shuffleLabel, payLabel, peek, paid, passed) => {
    const f = wuFixture({ corpCredits: 1 });
    const trash = getLegalActions(f.state, "corp").find(
      (a) => a.type === "trigger_ability" && a.source === f.wuIds[0],
    )!;
    expect(trash.abilityRef?.sourceAbilityId).toBe(1106);
    const viewed = beginWu(f);
    const privateChoice = getPlayerView(viewed, "runner").pendingChoice!;
    expect(cardChoiceIsReadonlyPrivateLook(privateChoice)).toBe(true);
    expect(choicePromptPresentationLabel(privateChoice, locale)).toContain(
      viewLabel,
    );
    expect(getPlayerView(viewed, "corp").pendingChoice).toBeUndefined();
    const response = applyChoice(viewed, "runner", "done");
    const choice = getPlayerView(response, "corp").pendingChoice!;
    expect(choicePromptPresentationLabel(choice, locale)).toContain(
      shuffleLabel,
    );
    expect(
      choiceOptionPresentationLabel(choice, choice.options[0]!, locale),
    ).toContain(payLabel);
    const yes = applyChoice(response, "corp", "shuffle");
    const no = applyChoice(response, "corp", "decline");
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    expect(localizedActionButtonLabel(trash, locale, cards)).toContain(
      cards[wu]!.title,
    );
    expect(
      localizedActionButtonLabel(trash, locale, cards, undefined, true),
    ).toMatch(
      locale === "en" ? /Trash/i : locale === "de" ? /Trash/i : /Effacer/i,
    );
    for (const side of ["runner", "corp"] as const)
      for (const [result, expected] of [
        [yes, paid],
        [no, passed],
      ] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(result, side).publicEvents.slice(-2)}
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
        if (result === yes) expect(html).toContain('data-credit-amount="1"');
        const markup = html
          .replace(/<[^>]+>/gu, " ")
          .replaceAll("&amp;", "&")
          .replace(/\s+/gu, " ");
        expect(markup).toContain(cards[wu]!.title);
        expect(markup).toContain(peek);
        expect(markup).toContain(expected);
        for (const id of f.rdTop)
          expect(markup).not.toContain(
            cards[f.state.cardInstances[id]!.definitionId]!.title,
          );
      }
  },
);
