import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { murphyAccessTranscript, murphyRunFixture } from "../../../tests/cards/murphy/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Wähle ein installiertes Programm", "Marker auf", "Murphy würfelt"],
  ["en", en, "Choose an installed program", "placed 1 counter", "Murphy rolls"],
  ["fr", fr, "Choisissez un programme installé", "1 marqueur placé", "Murphy fait"],
] as const)("shows the exact target and the two paid dice on both %s views", (locale, messages, prompt, assignment, roll) => {
  const f = murphyAccessTranscript();
  const catalog = Object.fromEntries(listPublicCardViews().map((c) => [c.cardDefinitionId, c]));
  const choice = getPlayerView(f.offered, "corp").pendingChoice!;
  expect(choicePromptPresentationLabel(choice, locale, catalog)).toContain(prompt);
  const approach = murphyRunFixture(4, 2, true);
  const used = apply(approach.encounter, "runner", (a) => a.type === "break_subroutine" && a.source === approach.breaker);
  for (const side of ["corp", "runner"] as const) {
    for (const [actual, prefix] of [[f.after, assignment],[used, roll]] as const) {
      const events = getPlayerView(actual, side).publicEvents.filter((e) =>
        e.publicPayload.resolvedEffects?.some((effect) => effect.reason?.startsWith("murphy_program_")),
      );
      expect(events).toHaveLength(1);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel events={events} side={side} cardDetailsById={{}}
            cardPresentationsById={catalog} displayMode="text-card" detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"} onFocusCard={() => {}} />
        </IntlProvider>,
      ).replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(html).toContain(prefix);
      if (prefix === roll) expect(html).toMatch(/[1-6], [1-6]/);
      expect(html).not.toContain(f.target);
    }
  }
});
