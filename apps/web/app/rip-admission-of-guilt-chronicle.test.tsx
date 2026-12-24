import { spacedMarkupText } from "../test-utils/markup";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  admission,
  admissionPosition,
  installAdmission,
  runAtAdmission,
} from "../../../tests/cards/admission-of-guilt/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Marker für schlechte Publicity entfernt",
    "Bad Publicity erhalten",
  ],
  ["en", en, "bad publicity counters", "bad publicity through"],
  [
    "fr",
    fr,
    "marqueurs de mauvaise publicité retirés",
    "mauvaise publicité reçue",
  ],
] as const)(
  "renders the exposure, removal and score from either player's actual events in %s",
  (locale, messages, removed, gained) => {
    const { state, id } = admissionPosition();
    const installed = installAdmission(state, id);
    expect(installed.cardInstances[id]?.faceup).toBe(true);
    expect(installed.cardInstances[id]?.rezzed).toBe(false);
    expect(getLegalActions(installed,"corp").some((a)=>a.type==="score_agenda" && a.source===id)).toBe(false);
    installed.corp.badPublicity = 5;
    installed.cardInstances[id]!.advancementCounters = 3;
    const scored = apply(
      installed,
      "corp",
      (a) => a.type === "score_agenda" && a.source === id,
    );
    const run = runAtAdmission(installed, id);
    const accessed = apply(run, "runner", (a) => a.type === "access_card");
    expect(scored.corp.scoreArea).toContain(id);
    expect(scored.corp.badPublicity).toBe(6);
    expect(run.corp.badPublicity).toBe(5);
    expect(accessed.corp.badPublicity).toBe(0);
    expect(accessed.runner.scoreArea).not.toContain(id);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const markup = (s: typeof state) =>
        spacedMarkupText(renderToStaticMarkup(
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
        ));
      expect(markup(installed)).toContain(cards[admission]!.title);
      expect(markup(accessed)).toContain(removed);
      expect(markup(scored)).toContain(gained);
    }
  },
);
