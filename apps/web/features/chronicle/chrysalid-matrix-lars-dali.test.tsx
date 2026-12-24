import { accessibleCreditText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  lars,
  larsFixture,
  matchingAgenda,
  putAgenda,
  requirement,
  score,
  standardEnd,
} from "../../../../tests/chrysalid-matrix/lars-dali/fixture";
import { ChroniclePanel } from "./ChroniclePanel";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders actual Lars upkeep and unpreventable tagged end-turn discard to both seats (%s)",
  (locale) => {
    const f = larsFixture({ credits: 5 });
    const first = putAgenda(f.state, matchingAgenda, "r1");
    const repeat = putAgenda(f.state, matchingAgenda, "r2", requirement + 2);
    const runner = standardEnd(score(score(f.state, first), repeat));
    expect(runner.corp.scoreArea).toEqual(
      expect.arrayContaining([first, repeat]),
    );
    expect(runner.runner.credits).toBe(f.state.runner.credits - 2);
    expect(runner.runner.clicks).toBe(3);
    expect(runner.runner.rig.resources).toContain(f.source);
    runner.runner.tags = 1;
    const final = standardEnd(runner);
    expect(final.runner.heap).toContain(f.source);
    expect(final.runner.rig.resources).not.toContain(f.source);
    const hash = hashState(final);
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const startText = {
      de: "Aktion verloren",
      en: "Lost 1 action",
      fr: "1 action perdue",
    };
    const trashText = {
      de: "Das konnte nicht verhindert werden.",
      en: "This could not be prevented.",
      fr: "Cet effacement ne pouvait pas être empêché.",
    };
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(final, side).publicEvents;
      const effects = events
        .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
        .filter((e) => e.sourceDefinitionId === lars);
      expect(effects.map((e) => [e.kind, e.amount])).toEqual([
        ["lose_credits", 2],
        ["lose_actions", 1],
        ["trash_source", 1],
      ]);
      const markup = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="Europe/Berlin"
          onError={(error) => {
            throw error;
          }}
        >
          <ChroniclePanel
            events={events}
            side={side}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            cardDetailsById={{}}
            cardPresentationsById={catalog}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const visible = accessibleCreditText(markup);
      expect(visible).toContain(catalog[lars]!.title);
      expect(visible).toContain(startText[locale]);
      expect(visible).toContain(
        {
          de: "2 zusätzliche Entwicklungen",
          en: "2 additional advancement counters",
          fr: "2 pions d'avancement supplémentaires",
        }[locale],
      );
      expect(visible).toContain(
        {
          de: "5 Entwicklungen",
          en: "5 advancement counters",
          fr: "5 pions d'avancement",
        }[locale],
      );
      expect(visible).toContain(trashText[locale]);
      expect(visible).toMatch(
        {
          de: /2 Credits/,
          en: /Lost 2 credits/,
          fr: /Crédits 2 perdus/,
        }[locale],
      );
    }
    expect(hashState(final)).toBe(hash);
  },
);
