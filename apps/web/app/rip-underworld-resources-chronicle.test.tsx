import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  underworldFixture,
  underworldResources,
} from "../../../tests/cards/underworld-resources/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board/card-menu";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "schlechte Publicity", "aus dem Spiel"],
  ["en", en, "bad publicity", "from the game"],
  ["fr", fr, "mauvaise publicité", "de la partie"],
] as const)(
  "shows public outcomes and not the hidden target in %s",
  (locale, messages, pub, removed) => {
    const f = underworldFixture();
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const [mode, id] of [
      ["trash_resource", f.unique],
      ["remove_heap", f.heap],
    ] as const) {
      const a = getLegalActions(f.state, "corp").find(
        (a) =>
          a.source === f.op &&
          a.payload?.runnerPublicZoneMode === mode &&
          a.payload?.targetCardId === id,
      )!;
      const target = cards[f.state.cardInstances[id!]!.definitionId]!.title;
      expect(
        boardCardActionLabel(getPlayerView(f.state, "corp"), a, cards, locale),
      ).toContain(target);
      const s = apply(f.state, "corp", (x) => x.actionId === a.actionId);
      for (const side of ["corp", "runner"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(s, side).publicEvents.slice(-1)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale === "de" ? "de" : "en"}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const plain = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
        expect(plain).toContain(cards[underworldResources]!.title);
        expect(plain).toContain(target);
        expect(plain).toContain(pub);
        if (mode === "remove_heap") expect(plain).toContain(removed);
        expect(plain).not.toContain(cards[54]!.title);
      }
    }
  },
);
