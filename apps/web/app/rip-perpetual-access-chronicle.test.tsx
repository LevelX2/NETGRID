import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { perpetualAccessPatternTranscript } from "../../../tests/cards/perpetual-access/fixture";
import { cardCounterAmount } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { spacedMarkupText } from "../test-utils/markup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "auf Dauerzugriff gelegt",
    "am Runende mit 5 RIP-Markern getrasht",
  ],
  [
    "en",
    en,
    "on Perpetual Access instead of",
    "trashed at the end of the run with 5",
  ],
  [
    "fr",
    fr,
    "sur Accès permanent au lieu de",
    "effacé à la fin du piratage avec 5",
  ],
] as const)(
  "shows both actual directions of the RIP receipt on the %s chronicle",
  (locale, messages, mark, trash) => {
    const f = perpetualAccessPatternTranscript();
    const [target, other] = f.sinks as [string, string];
    expect(cardCounterAmount(f.marked, target, "rip")).toBe(5);
    expect(cardCounterAmount(f.marked, other, "rip")).toBe(0);
    expect(f.marked.runner.rig.programs).toContain(target);
    expect(f.end.run).toBeUndefined();
    expect(f.end.runner.heap).toContain(target);
    expect(f.end.runner.rig.programs).toContain(other);
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(f.end, side).publicEvents.filter((event) =>
        event.publicPayload.resolvedEffects?.some(
          (effect) =>
            effect.redirectedCounterFromDefinitionId ||
            effect.reason === "run_end_rip_counter_threshold",
        ),
      );
      const effects = events.flatMap(
        (e) => e.publicPayload.resolvedEffects ?? [],
      );
      expect(
        effects
          .filter((e) => e.redirectedCounterFromDefinitionId !== undefined)
          .map((e) => e.redirectedCounterFromDefinitionId),
      ).toEqual([226, 248]);
      expect(
        effects.some(
          (e) =>
            e.reason === "run_end_rip_counter_threshold" &&
            e.amount === 5 &&
            e.sourceTrashed,
        ),
      ).toBe(true);
      const html = spacedMarkupText(
        renderToStaticMarkup(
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
        ),
      );
      expect(html).toContain(mark);
      expect(html).toContain(trash);
      expect(html).not.toContain(f.sinks[0]);
    }
  },
);
