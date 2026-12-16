import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { softwareHouseTranscript } from "../../../tests/cards/insidious-software-house/fixture";
import {
  apply,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Das soeben installierte Programm markieren",
    "Softwaremarker auf",
    "für 1 Aktion und 2 getrasht",
  ],
  [
    "en",
    en,
    "Mark the newly installed program",
    "place a software counter",
    "for 1 action and 2",
  ],
  [
    "fr",
    fr,
    "Marquer le programme qui vient d’être installé",
    "placer un marqueur logiciel",
    "pour 1 action et 2",
  ],
] as const)(
  "shows the exact software payment and trash in the %s choice and chronicle",
  (locale, messages, prompt, mark, trash) => {
    const f = softwareHouseTranscript();
    const catalog = Object.fromEntries(
      listPublicCardViews().map((c) => [c.cardDefinitionId, c]),
    );
    const corpView = getPlayerView(f.offer, "corp");
    const choice = corpView.pendingChoice!;
    expect(choicePromptPresentationLabel(choice, locale, catalog)).toContain(
      prompt,
    );
    const markOption = choice.options.find((row) => row.id === "mark")!;
    expect(
      choiceOptionPresentationLabel(
        choice,
        markOption,
        locale,
        catalog,
        corpView,
      ),
    ).toMatch(/2.*Icepick/);
    const corp = toCorpTurnFromRunnerMain(f.marked);
    corp.runner.tags = 1;
    const end = apply(
      corp,
      "corp",
      (a) => a.payload?.corpAbility === "trash_software_marked_program",
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(end, side).publicEvents.filter((e) =>
        e.publicPayload.resolvedEffects?.some((effect) =>
          effect.reason?.includes("software_marker"),
        ),
      );
      expect(events.length).toBeGreaterThanOrEqual(3);
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={catalog}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(markup).toContain(
        `aria-label="${{ de: "2 Credits", en: "2 credits", fr: "2 crédits" }[locale]}"`,
      );
      const html = markup.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(html).toContain(mark);
      expect(html).toContain(trash);
      expect(html).not.toContain(f.second);
    }
  },
);
