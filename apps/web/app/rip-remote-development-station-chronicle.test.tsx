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
    expect(overwritten.corp.rd.length).toBe(f.state.corp.rd.length - 6);
    expect(overwritten.corp.hq).toHaveLength(6);
    expect(overwritten.corp.archives).toContain(f.id);
    expect(
      overwritten.corp.servers.find((s) => s.id === f.server)!.root,
    ).toContain(f.replacementId);
    const g = stationRunnerAccess();
    const trashed = apply(
      g.access,
      "runner",
      (a) => a.type === "trash_accessed_card",
    );
    const ownChoice = getPlayerView(trashed, "corp").pendingChoice!;
    expect(ownChoice.minSelections).toBe(2);
    expect(ownChoice.maxSelections).toBe(2);
    expect(
      getPlayerView(trashed, "runner").pendingChoice?.options ?? [],
    ).toEqual([]);
    const selected = ownChoice.options.slice(0, 2);
    const resolved = applyChoices(
      trashed,
      "corp",
      selected.map((o) => o.id),
    );
    expect(resolved.corp.hq.length).toBe(trashed.corp.hq.length - 2);
    expect(resolved.corp.rd).toEqual(trashed.corp.rd);
    for (const option of selected) {
      expect(resolved.corp.archives).toContain(option.value);
      expect(resolved.cardInstances[String(option.value)]!.faceup).toBe(false);
    }
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const render = (s: typeof overwritten) =>
        markupText(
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
          ),
        );
      expect(render(overwritten)).toContain(cards[station]!.title);
      expect(render(overwritten)).toContain(old);
      expect(render(overwritten)).toContain(draw);
      expect(render(trashed)).toContain(discard);
      expect(render(resolved)).toContain(done);
      for (const option of selected) {
        const definitionId =
          trashed.cardInstances[String(option.value)]!.definitionId;
        expect(render(trashed)).not.toContain(cards[definitionId]!.title);
        expect(render(resolved)).not.toContain(cards[definitionId]!.title);
      }
    }
  },
);
