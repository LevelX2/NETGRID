import { markupText } from "../test-utils/markup";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  station,
  stationInstalled,
  stationRunnerAccess,
} from "../../../tests/cards/remote-development-station/fixture";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "überschrieben mit 2 Entwicklungsmarkern",
    "6 Karten ziehen",
    "2 Karten aus HQ abwerfen",
    "2 Karten verdeckt",
  ],
  [
    "en",
    en,
    "overwritten with 2 advancement counters",
    "draw 6 cards",
    "discard 2 cards from HQ",
    "discarded 2 cards face down",
  ],
  [
    "fr",
    fr,
    "remplacée avec 2 marqueurs Avancement",
    "piocher 6 cartes",
    "défausse 2 cartes du QG",
    "2 cartes du QG face cachée",
  ],
] as const)(
  "shows old markers and private discard counts to both sides in %s",
  (locale, messages, old, draw, discard, done) => {
    const f = stationInstalled({ markers: 2, trim: true });
    const overwritten = apply(
      f.state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === f.replacementId &&
        a.payload?.replacedRootCardId === f.id,
    );
    const g = stationRunnerAccess();
    const trashed = apply(
      g.access,
      "runner",
      (a) => a.type === "trash_accessed_card",
    );
    const selected = trashed
      .pendingChoice!.options.slice(0, 2)
      .map((o) => o.id);
    const resolved = applyChoices(trashed, "corp", selected);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const render = (s: typeof overwritten) =>
        markupText(renderToStaticMarkup(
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
      expect(render(overwritten)).toContain(cards[station]!.title);
      expect(render(overwritten)).toContain(old);
      expect(render(overwritten)).toContain(draw);
      expect(render(trashed)).toContain(discard);
      expect(render(resolved)).toContain(done);
      if (side === "runner")
        expect(render(trashed)).not.toContain(
          trashed.pendingChoice!.options[0]!.label,
        );
    }
  },
);
