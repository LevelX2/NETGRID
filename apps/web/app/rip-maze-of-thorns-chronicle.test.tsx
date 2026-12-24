import { markupText } from "../test-utils/markup";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  thorns,
  thornsRoute,
} from "../../../tests/cards/maze-of-thorns/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "spätere ungebrochene Subroutine",
    "Subroutine 1 auf Labyrinth",
    "1 Netzwerkschaden",
  ],
  [
    "en",
    en,
    "subsequent unbroken subroutine",
    "subroutine 1 on Labyrinth",
    "1 Net damage",
  ],
  [
    "fr",
    fr,
    "routine ultérieure non neutralisée",
    "routine 1 de Labyrinth",
    "1 dégât réseau",
  ],
] as const)(
  "attributes the future effect and its actual damage to the same public source in %s",
  (locale, messages, activation, target, amount) => {
    const f = thornsRoute();
    const hit = apply(f.inner, "runner", (a) => a.type === "continue_run");
    expect(f.outerPassed.runner.grip).toHaveLength(f.encounter.runner.grip.length);
    expect(hit.runner.grip).toHaveLength(f.inner.runner.grip.length - 2);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const render = (s: typeof hit) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(s, side).publicEvents.slice(-1)}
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
      expect(markupText(render(f.outerPassed))).toContain(cards[thorns]!.title);
      expect(markupText(render(f.outerPassed))).toContain(activation);
      expect(markupText(render(hit))).toContain(cards[thorns]!.title);
      expect(markupText(render(hit))).toContain(target);
      expect(markupText(render(hit))).toContain(amount);
    }
  },
);
