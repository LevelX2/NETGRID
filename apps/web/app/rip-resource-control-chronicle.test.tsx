import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { taggedResourceControlFixture } from "../../../tests/cards/resource-control/fixture";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Wähle eine Handkarte", "würfelt eine 2", "eine Karte abgeworfen"],
  ["en", en, "Choose one card from your grip", "rolls 2", "discarded one card"],
  ["fr", fr, "Choisissez une carte de votre main", "fait 2", "a défaussé une carte"],
] as const)("shows public dice and discard receipts without disclosing grip options in %s", (locale, messages, prompt, roll, discard) => {
  const f = taggedResourceControlFixture();
  const catalog = Object.fromEntries(listPublicCardViews().map((c) => [c.cardDefinitionId, c]));
  const runnerChoice = getPlayerView(f.offered, "runner").pendingChoice!;
  expect(choicePromptPresentationLabel(runnerChoice, locale, catalog)).toContain(prompt);
  expect(getPlayerView(f.offered, "corp").pendingChoice?.options ?? []).toHaveLength(0);
  for (const side of ["corp", "runner"] as const) {
    for (const [actual, prefix] of [[f.offered, roll], [f.next, discard]] as const) {
      const events = getPlayerView(actual, side).publicEvents.filter((e) =>
        e.publicPayload.resolvedEffects?.some((effect) => effect.reason?.startsWith("resource_control_runner_draw_")),
      );
      expect(events.length).toBeGreaterThan(0);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel events={events} side={side} cardDetailsById={{}}
            cardPresentationsById={catalog} displayMode="text-card" detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"} onFocusCard={() => {}} />
        </IntlProvider>,
      ).replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(html).toContain(prefix);
      if (side === "corp")
        for (const entry of runnerChoice.options) {
          expect(html).not.toContain(entry.id);
          if (typeof entry.value === "string") expect(html).not.toContain(entry.value);
        }
    }
  }
});
