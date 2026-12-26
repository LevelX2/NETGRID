import { expect, it } from "vitest";
import { chroniclePerspectives } from "../../../tests/project-lion/schlaghund-chronicle";
import { schlaghundHit } from "../../../packages/engine/src/test-fixtures/schlaghund-damage";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { markupText } from "../test-utils/markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

function renderedChronicleText(
  events: PublicGameEvent[],
  side: Side,
  locale: keyof typeof messages,
  detailMode: "simple" | "full",
  cards: Record<number, { title: string; type: string }>,
) {
  return markupText(
    renderToStaticMarkup(
      <IntlProvider
        locale={locale}
        messages={messages[locale]}
        timeZone="UTC"
        onError={(error) => {
          throw error;
        }}
      >
        <ChroniclePanel
          events={events}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={cards}
          displayMode="text-card"
          detailMode={detailMode}
          cardLanguage="en"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    ),
  );
}

const cards = {
  199: { title: "Get Ready to Rumble", type: "resource" },
  333: { title: "Armored Fridge", type: "hardware" },
  551: { title: "Schlaghund", type: "asset" },
};

it("names the fridge only on the pass that actually declined it", () => {
  const { initial } = schlaghundHit({
    grip: 10,
    replacement: false,
    response: true,
    fridge: true,
    extraRunnerCards: [198],
  });
  initial.reinforcedWindowHold = { runner: true };
  const opened = apply(
    initial,
    "corp",
    (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
  );
  const early = applyChoice(opened, "runner", "pass");
  expect(early.pendingChoice!.options.map((o) => o.id)).toEqual(["pass"]);
  const fridge = applyChoice(early, "runner", "pass");
  expect(fridge.pendingChoice!.options.length).toBeGreaterThan(1);
  const response = applyChoice(fridge, "runner", "pass");
  for (const side of ["corp", "runner"] as const) {
    for (const locale of ["de", "en", "fr"] as const) {
      for (const mode of ["simple", "full"] as const) {
        for (const events of chroniclePerspectives(
          fridge,
          early.eventLog.length,
          side,
        )) {
          expect(
            renderedChronicleText(events, side, locale, mode, cards),
          ).not.toContain(cards[333].title);
        }
        for (const events of chroniclePerspectives(
          response,
          fridge.eventLog.length,
          side,
        )) {
          expect(
            renderedChronicleText(events, side, locale, mode, cards),
          ).toContain(cards[333].title);
        }
      }
    }
  }
});

it.each(["direct", "response", "prevention"] as const)(
  "renders actual Schlaghund damage in live and replay for both seats after %s",
  (path) => {
    const { initial, opened } = schlaghundHit({
      grip: 10,
      replacement: false,
      response: path === "response",
      fridge: path === "prevention",
    });
    const final =
      path === "direct" ? opened : applyChoice(opened, "runner", "pass");
    const start = initial.eventLog.length;
    for (const side of ["corp", "runner"] as const) {
      for (const events of chroniclePerspectives(final, start, side)) {
        for (const locale of ["de", "en", "fr"] as const) {
          for (const mode of ["simple", "full"] as const) {
            const text = renderedChronicleText(
              events,
              side,
              locale,
              mode,
              cards,
            );
            expect(text).toContain("Schlaghund");
            expect(text).not.toContain(cards[199].title);
            const amount = text.match(
              /10\s+(?:Fleischschaden|meat damage|dégâts physiques)/gi,
            );
            expect(amount, [side, locale, mode, path].join(" ")).toHaveLength(
              1,
            );
          }
        }
      }
    }
  },
);
