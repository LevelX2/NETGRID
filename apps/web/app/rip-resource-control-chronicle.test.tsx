import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { taggedResourceControlFixture } from "../../../tests/cards/resource-control/fixture";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import { spacedMarkupText } from "../test-utils/markup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Wähle eine Handkarte", "würfelt eine 2", "eine Karte abgeworfen"],
  ["en", en, "Choose one card from your grip", "rolls 2", "discarded one card"],
  [
    "fr",
    fr,
    "Choisissez une carte de votre main",
    "fait 2",
    "a défaussé une carte",
  ],
] as const)(
  "shows public dice and discard receipts without disclosing grip options in %s",
  (locale, messages, prompt, roll, discard) => {
    const f = taggedResourceControlFixture();
    const catalog = Object.fromEntries(
      listPublicCardViews().map((c) => [c.cardDefinitionId, c]),
    );
    const runnerChoice = getPlayerView(f.offered, "runner").pendingChoice!;
    expect(
      choicePromptPresentationLabel(runnerChoice, locale, catalog),
    ).toContain(prompt);
    const selected = runnerChoice.options.find((o) => o.id === f.option)?.value;
    expect(selected).toBe(f.state.runner.grip[0]);
    const drawn = f.offered.runnerDrawSequence?.drawnCardIds ?? [];
    expect(drawn).toHaveLength(1);
    expect(f.offered.runner.grip).toContain(drawn[0]);
    expect(f.next.runner.heap).toContain(selected);
    expect(f.next.runner.grip).not.toContain(selected);
    expect(f.next.runnerDrawSequence).toBeUndefined();
    expect(
      getPlayerView(f.offered, "corp").pendingChoice?.options ?? [],
    ).toHaveLength(0);
    for (const side of ["corp", "runner"] as const) {
      for (const [actual, prefix] of [
        [f.offered, roll],
        [f.next, discard],
      ] as const) {
        const events = getPlayerView(actual, side).publicEvents.filter((e) =>
          e.publicPayload.resolvedEffects?.some((effect) =>
            effect.reason?.startsWith("resource_control_runner_draw_"),
          ),
        );
        const effects = events.flatMap(
          (e) => e.publicPayload.resolvedEffects ?? [],
        );
        expect(
          effects
            .filter((e) => e.reason === "resource_control_runner_draw_die")
            .map((e) => e.dieRoll),
        ).toEqual(actual === f.offered ? [2] : f.planned);
        expect(
          effects
            .filter((e) => e.reason === "resource_control_runner_draw_discard")
            .map((e) => e.amount),
        ).toEqual(actual === f.offered ? [] : [1]);
        const html = spacedMarkupText(
          renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={catalog}
                displayMode="text-card"
                detailMode="full"
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        );
        expect(html).toContain(prefix);
        if (side === "corp")
          for (const entry of runnerChoice.options) {
            expect(html).not.toContain(entry.id);
            if (typeof entry.value === "string") {
              expect(html).not.toContain(entry.value);
              const definition =
                f.offered.cardInstances[entry.value]?.definitionId;
              if (definition !== undefined && entry.value !== selected) {
                expect(html).not.toContain(catalog[definition]!.title);
              }
            }
          }
      }
    }
  },
);
