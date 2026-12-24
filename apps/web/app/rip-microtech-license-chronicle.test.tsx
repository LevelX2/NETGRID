import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  finishRun,
  limitRd,
  microtechFixture,
  microtechOffer,
} from "../../../tests/cards/microtech-license/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { spacedMarkupText } from "../test-utils/markup";
import { actionButtonLabel } from "./action-board/action-label";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Microtech-Lizenz",
    "verdeckt trashen",
    "verdeckt getrasht",
    "in F&E mischen",
    "aus dem Archiv in F&E gemischt",
    "lässt das Archiv unverändert",
  ],
  [
    "en",
    en,
    "Microtech License",
    "face down",
    "face down",
    "Archives into R&D",
    "cards from Archives into R&D",
    "leaves Archives unchanged",
  ],
  [
    "fr",
    fr,
    "Microtech License",
    "face cachée",
    "face cachée",
    "Archives dans R&D",
    "cartes des Archives mélangées",
    "laisse les Archives intactes",
  ],
] as const)(
  "localizes the real mill and both public Archive decisions in %s",
  (
    locale,
    messages,
    title,
    menuMill,
    milled,
    menuArchive,
    shuffled,
    declined,
  ) => {
    const f = microtechFixture("microtech-chronicle");
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const ready = finishRun(f.state, "rd");
    const offer = microtechOffer(ready, f.source)!;
    for (const actions of [
      getPlayerView(ready, "runner").legalActions,
      buildMatchPlayerOffer(getPlayerView(ready, "runner")).legalActions,
    ]) {
      const a = actions.find(
        (a) =>
          a.source === f.source &&
          a.payload?.runnerAbility === "license_trash_rd_top",
      )!;
      expect(a.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0)).toBe(
        1,
      );
      expect(actionButtonLabel(a, catalog, locale)).toContain(menuMill);
    }
    const mill = apply(ready, "runner", (a) => a.actionId === offer.actionId);
    const top = ready.corp.rd[0]!;
    expect(mill.corp.archives).toContain(top);
    expect(mill.corp.rd).toEqual(ready.corp.rd.slice(1));
    expect(mill.cardInstances[top]?.faceup).toBe(false);
    expect(mill.runner.clicks).toBe(ready.runner.clicks - 1);
    mill.runner.tags = 1;
    const c = toCorpTurnFromRunnerMain(mill);
    c.corp.credits = 7;
    limitRd(c, 3);
    const trash = apply(
      c,
      "corp",
      (a) => a.type === "trash_resource" && a.payload?.resourceId === f.source,
    );
    const choice = getPlayerView(trash, "corp").pendingChoice!;
    expect(choicePromptPresentationLabel(choice, locale)).toContain(
      menuArchive,
    );
    expect(
      choiceOptionPresentationLabel(
        choice,
        choice.options.find((o) => o.value === "shuffle")!,
        locale,
        catalog,
      ).toLocaleLowerCase(locale),
    ).toContain(menuArchive.toLocaleLowerCase(locale));
    const yes = applyChoice(trash, "corp", "shuffle");
    const no = applyChoice(trash, "corp", "decline");
    expect(yes.corp.archives).toHaveLength(0);
    expect([...yes.corp.rd].sort()).toEqual(
      [...trash.corp.rd, ...trash.corp.archives].sort(),
    );
    expect(no.corp.archives).toEqual(trash.corp.archives);
    expect(no.corp.rd).toEqual(trash.corp.rd);
    for (const side of ["runner", "corp"] as const) {
      const shown = (s: GameState) =>
        spacedMarkupText(
          renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={getPlayerView(s, side).publicEvents.slice(-7)}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={catalog}
                displayMode="text-card"
                detailMode="full"
                cardLanguage={locale === "de" ? "de" : "en"}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        );
      for (const text of [title, milled]) expect(shown(mill)).toContain(text);
      for (const text of [title, shuffled]) expect(shown(yes)).toContain(text);
      expect(shown(no)).toContain(declined);
    }
  },
);
