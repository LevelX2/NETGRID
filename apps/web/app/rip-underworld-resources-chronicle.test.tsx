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
      expect(
        getLegalActions(f.state, "corp").some(
          (x) => x.source === f.op && x.payload?.targetCardId === f.hidden,
        ),
      ).toBe(false);
      const targetDefinitionId = f.state.cardInstances[id!]!.definitionId;
      const target = cards[targetDefinitionId]!.title;
      expect(
        boardCardActionLabel(getPlayerView(f.state, "corp"), a, cards, locale),
      ).toContain(target);
      const s = apply(f.state, "corp", (x) => x.actionId === a.actionId);
      expect(s.corp.credits).toBe(f.state.corp.credits - 4);
      expect(s.corp.badPublicity).toBe(f.state.corp.badPublicity + 2);
      expect(s.runner.rig.resources).toContain(f.hidden);
      expect(s.runner.heap).toContain(f.otherHeap);
      if (mode === "remove_heap") {
        expect(s.specialZones?.removedFromGame).toContain(id);
        expect(s.runner.heap).not.toContain(id);
      } else {
        expect(s.runner.heap).toContain(id);
        expect(s.runner.rig.resources).not.toContain(id);
      }
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(s, side).publicEvents.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          sourceDefinitionId: underworldResources,
          runnerPublicZoneTargetDefinitionId: targetDefinitionId,
          runnerPublicZoneResult:
            mode === "remove_heap" ? "removed" : "trashed",
          runnerPublicZoneBadPublicity: 2,
        });
        expect(JSON.stringify(event)).not.toContain(f.hidden);
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={[event]}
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
