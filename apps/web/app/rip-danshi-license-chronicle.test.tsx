import { spacedMarkupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  corpTrashesLicense,
  danshiFixture,
  danshiRemove,
  nextCorp,
} from "../../../tests/cards/danshi-license/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Danshi-Lizenz",
    "Einen Tag entfernen",
    "Alle Tags entfernen",
    "1 Tag entfernt",
    "2 Tags bleiben",
    "3 Tags entfernt",
    "0 Tags bleiben",
    "2 Karten gezogen",
  ],
  [
    "en",
    en,
    "Danshi License",
    "Remove one tag",
    "Remove all tags",
    "removed 1 tag",
    "2 tags remain",
    "removed 3 tags",
    "0 tags remain",
    "drew 2 cards",
  ],
  [
    "fr",
    fr,
    "Danshi License",
    "Retirer un tag",
    "Retirer tous les tags",
    "1 tag retiré",
    "2 tags restent",
    "3 tags retirés",
    "0 tag reste",
    "pioché 2 cartes",
  ],
] as const)(
  "renders the two precisely priced activations and the Korp-trash draw in %s",
  (
    locale,
    messages,
    title,
    one,
    all,
    oneRemoved,
    twoLeft,
    allRemoved,
    noneLeft,
    drawn,
  ) => {
    const f = danshiFixture();
    f.state.runner.tags = 3;
    const both = [
      danshiRemove(f.state, f.danshi, "one")!,
      danshiRemove(f.state, f.danshi, "all")!,
    ];
    const names = [one, all];
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const own = getPlayerView(f.state, "runner");
    for (let i = 0; i < both.length; i++) {
      for (const offers of [
        own.legalActions,
        buildMatchPlayerOffer(own).legalActions,
      ]) {
        const action = offers.find(
          (a) =>
            a.source === f.danshi &&
            a.payload?.cardImplementationAbilityKey ===
              both[i]?.payload?.cardImplementationAbilityKey,
        )!;
        expect(action).toBeDefined();
        expect(
          action.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0),
        ).toBe(1);
        expect(
          action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
        ).toBe(i ? 4 : 0);
        expect(actionButtonLabel(action, catalog, locale)).toContain(names[i]);
      }
    }
    const after = both.map((a) =>
      apply(f.state, "runner", (b) => b.actionId === a.actionId),
    );
    for (const [i, state] of after.entries()) {
      expect(state.runner.tags).toBe(i ? 0 : 2);
      expect(state.runner.clicks).toBe(f.state.runner.clicks - 1);
      expect(state.runner.credits).toBe(f.state.runner.credits - (i ? 4 : 0));
    }
    const beforeTrash = nextCorp(f.state);
    const drawnInstances = beforeTrash.runner.stack.slice(0, 2);
    const trash = corpTrashesLicense(beforeTrash, f.danshi);
    expect(trash.runner.heap).toContain(f.danshi);
    for (const id of drawnInstances) {
      expect(trash.runner.grip).toContain(id);
      expect(trash.runner.stack).not.toContain(id);
    }
    for (const side of ["runner", "corp"] as const) {
      const markup = (s: GameState) =>
        spacedMarkupText(
          renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={getPlayerView(s, side).publicEvents.slice(-6)}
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
      for (const phrase of [title, oneRemoved, twoLeft])
        expect(markup(after[0]!).toLocaleLowerCase(locale)).toContain(
          phrase.toLocaleLowerCase(locale),
        );
      for (const phrase of [title, allRemoved, noneLeft])
        expect(markup(after[1]!).toLocaleLowerCase(locale)).toContain(
          phrase.toLocaleLowerCase(locale),
        );
      for (const phrase of [title, drawn])
        expect(markup(trash).toLocaleLowerCase(locale)).toContain(
          phrase.toLocaleLowerCase(locale),
        );
    }
  },
);
