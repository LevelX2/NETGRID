import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  lifeIsGoodAction,
  lifeIsGoodFixture,
} from "../../../tests/cards/life-is-good/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Stack mischen und oberste Karte ansehen",
    "Ablage mischen",
    "Stack gemischt",
    "Ablage gemischt",
    "Privat angesehen:",
  ],
  [
    "en",
    en,
    "Shuffle stack and look at the top card",
    "Shuffle trash",
    "Stack shuffled",
    "Trash shuffled",
    "Seen privately:",
  ],
  [
    "fr",
    fr,
    "Mélanger la pile et regarder la carte du dessus",
    "Mélanger le tas",
    "Pile mélangée",
    "Tas mélangé",
    "Carte vue en privé :",
  ],
] as const)(
  "shows both numbered offers and redacts the looked-at card from the Corp chronicle in %s",
  (
    locale,
    messages,
    stackAction,
    heapAction,
    stackText,
    heapText,
    privateText,
  ) => {
    const f = lifeIsGoodFixture();
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const own = getPlayerView(f.state, "runner");
    for (const actions of [
      own.legalActions,
      buildMatchPlayerOffer(own).legalActions,
    ]) {
      for (const [pile, label] of [
        ["stack", stackAction],
        ["heap", heapAction],
      ] as const) {
        const option = actions.find(
          (a) =>
            a.source === f.source &&
            a.payload?.runnerPileShuffleTarget === pile,
        )!;
        expect(actionButtonLabel(option, catalog, locale)).toContain(label);
      }
    }
    const looked = apply(
      f.state,
      "runner",
      (a) =>
        a.actionId === lifeIsGoodAction(f.state, f.source, "stack")?.actionId,
    );
    expect(looked.runner.stack.slice().sort()).toEqual(
      f.state.runner.stack.slice().sort(),
    );
    expect(looked.runner.grip).toEqual(f.state.runner.grip);
    expect(looked.runner.heap).toEqual(f.state.runner.heap);
    expect(looked.runner.clicks).toBe(f.state.runner.clicks - 1);
    const top = looked.runner.stack[0]!;
    const topDef = looked.cardInstances[top]!.definitionId;
    const privateChoice = buildMatchPlayerOffer(
      getPlayerView(looked, "runner"),
    ).pendingChoice!;
    expect(
      privateChoice.options.find((option) => option.selectable === false)?.card
        ?.definitionId,
    ).toBe(topDef);
    expect(JSON.stringify(getPlayerView(looked, "corp"))).not.toContain(top);
    expect(
      buildMatchPlayerOffer(getPlayerView(looked, "corp")).pendingChoice,
    ).toBeUndefined();
    const acknowledged = applyChoice(looked, "runner", "done");
    expect(acknowledged.runner.stack).toEqual(looked.runner.stack);
    const heap = apply(
      acknowledged,
      "runner",
      (a) =>
        a.actionId ===
        lifeIsGoodAction(acknowledged, f.source, "heap")?.actionId,
    );
    expect(heap.runner.heap.slice().sort()).toEqual(
      acknowledged.runner.heap.slice().sort(),
    );
    expect(heap.runner.stack).toEqual(acknowledged.runner.stack);
    expect(heap.runner.grip).toEqual(acknowledged.runner.grip);
    for (const side of ["runner", "corp"] as const) {
      const out = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(heap, side).publicEvents.slice(-6)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={catalog}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const text = out.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(text).toContain(stackText);
      expect(text).toContain(heapText);
      if (side === "runner") {
        expect(text).toContain(privateText);
        expect(text).toContain(catalog[topDef]!.title);
      } else {
        expect(text).not.toContain(privateText);
        expect(text).not.toContain(catalog[topDef]!.title);
        expect(JSON.stringify(getPlayerView(heap, side))).not.toContain(
          "knownRunnerStackTopDefinitionId",
        );
      }
    }
  },
);
