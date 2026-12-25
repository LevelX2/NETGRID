import { accessibleCreditText, spacedMarkupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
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
    "F&E unverändert lassen",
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
    "Leave R&D in order",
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
    "Laisser R&D dans cet ordre",
    "2 premières cartes de R&D",
    "paie 1 et mélange",
    "ne mélange pas R&D",
  ],
] as const)(
  "shows private preview and public preview count/shuffle outcome in %s without exposing R&D contents",
  (
    locale,
    messages,
    viewLabel,
    shuffleLabel,
    payLabel,
    declineLabel,
    peek,
    paid,
    passed,
  ) => {
    const f = wuFixture({ corpCredits: 1 });
    const trash = getLegalActions(f.state, "corp").find(
      (a) => a.type === "trigger_ability" && a.source === f.wuIds[0],
    )!;
    expect(trash.costs).toMatchObject([{ clicks: 1, credits: 1 }]);
    const viewed = beginWu(f);
    const privateChoice = getPlayerView(viewed, "runner").pendingChoice!;
    expect(cardChoiceIsReadonlyPrivateLook(privateChoice)).toBe(true);
    expect(choicePromptPresentationLabel(privateChoice, locale)).toContain(
      viewLabel,
    );
    const inspected = f.rdTop.slice(0, 2);
    const nativeLook = viewed.pendingChoice!.options.filter(o => o.selectable === false);
    expect(nativeLook.map(o => o.value)).toEqual(inspected);
    const visibleLook = privateChoice.options.filter(o => o.selectable === false);
    const inspectionRefs = inspected.map((_, index) => "inspection-" + (index + 1));
    expect(visibleLook.map(o => o.card?.instanceId)).toEqual(inspectionRefs);
    expect(visibleLook.map(o => o.card?.definitionId)).toEqual(inspected.map(id => viewed.cardInstances[id]!.definitionId));
    for (const id of inspected) expect(JSON.stringify(privateChoice)).not.toContain(id);
    expect(getPlayerView(viewed, "corp").pendingChoice).toBeUndefined();
    const response = applyChoice(viewed, "runner", "done");
    const corpView = getPlayerView(response, "corp");
    for (const choice of [
      corpView.pendingChoice!,
      buildMatchPlayerOffer(corpView).pendingChoice!,
    ]) {
      expect(choice.options).toHaveLength(2);
      expect(choicePromptPresentationLabel(choice, locale)).toContain(
        shuffleLabel,
      );
      const pay = choice.options.find((o) => o.metadata?.creditCost === 1)!;
      const decline = choice.options.find((o) => o.id !== pay.id)!;
      expect(pay.metadata?.creditCost).toBe(1);
      expect(choiceOptionPresentationLabel(choice, pay, locale)).toContain(
        payLabel,
      );
      expect(choiceOptionPresentationLabel(choice, decline, locale)).toContain(
        declineLabel,
      );
      for (const id of inspected)
        expect(JSON.stringify(choice.options)).not.toContain(id);
    }
    const yes = applyChoice(response, "corp", "shuffle");
    const no = applyChoice(response, "corp", "decline");
    expect(response.corp.rd).toEqual(f.state.corp.rd);
    expect(yes.corp.credits).toBe(response.corp.credits - 1);
    expect(yes.corp.clicks).toBe(response.corp.clicks);
    expect(yes.corp.rd.slice().sort()).toEqual(response.corp.rd.slice().sort());
    expect(yes.randomCounter).toBeGreaterThan(response.randomCounter);
    expect(getPlayerView(yes, "runner").own.runnerRdPreview).toBeUndefined();
    expect(no.corp.credits).toBe(response.corp.credits);
    expect(no.corp.rd).toEqual(response.corp.rd);
    expect(no.randomCounter).toBe(response.randomCounter);
    expect(
      getPlayerView(no, "runner").own.runnerRdPreview?.map((c) => c.instanceId),
    ).toEqual(inspectionRefs);
    expect(getPlayerView(no, "runner").own.runnerRdPreview?.map(c => c.definitionId)).toEqual(inspected.map(id => no.cardInstances[id]!.definitionId));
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
        const events = getPlayerView(result, side).publicEvents.slice(-2);
        for (const id of f.rdTop)
          expect(JSON.stringify(events)).not.toContain(id);
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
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
        if (result === yes)
          expect(accessibleCreditText(html)).toContain(
            "1 " + { de: "Credit", en: "credit", fr: "crédit" }[locale],
          );
        const markup = spacedMarkupText(html);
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
