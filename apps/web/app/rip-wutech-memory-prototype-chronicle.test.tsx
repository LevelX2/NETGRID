import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  wutech,
  wutechEncounter,
} from "../../../tests/cards/wutech-memory-prototype/fixture";
import { icepick } from "../../../tests/cards/icepick-prototype/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { spacedMarkupText } from "../test-utils/markup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "Spiel verlassen"],
  ["en", en, "left play"],
  ["fr", fr, "quitté le jeu"],
] as const)(
  "shows public cause and actual self-trash in %s",
  (locale, messages, word) => {
    const f = wutechEncounter();
    const s = apply(
      f.encounter,
      "runner",
      (a) =>
        a.source === f.breaker &&
        a.type === "break_subroutine" &&
        a.payload?.subroutineIndex === 1,
    );
    expect(s.runner.grip).toContain(f.breaker);
    for (const prototype of f.prototypes) {
      expect(s.runner.heap).toContain(prototype);
      expect(s.runner.rig.hardware).not.toContain(prototype);
    }
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(s, side).publicEvents.slice(-1);
      const causes = events
        .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
        .filter((e) => e.reason === "another_runner_installation_left_play");
      expect(
        causes.map((e) => ({
          kind: e.kind,
          source: e.sourceDefinitionId,
          target: e.cardDefinitionId,
        })),
      ).toEqual(
        f.prototypes.map(() => ({
          kind: "trash_card",
          source: icepick,
          target: wutech,
        })),
      );
      const html = renderToStaticMarkup(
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
      );
      const plain = spacedMarkupText(html);
      expect(plain).toContain(cards[wutech]!.title);
      expect(plain).toContain(cards[icepick]!.title);
      expect(plain).toContain(word);
    }
  },
);
