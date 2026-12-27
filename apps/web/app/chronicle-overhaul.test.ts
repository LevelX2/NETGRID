import { testCardTitle } from "../../../tests/fixtures/card-title";
import { boardCardActionLabel } from "./action-board-ui";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  buildMatchPlayerOffer,
  applyAction,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import { overhaulFixture } from "../../../tests/maintenance-window/final-support/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";

const messages = { de, en, fr };

describe("native zero-credit Overhaul chronicle", () => {
  it.each([true, false])(
    "describes the actual repair with public target %s",
    (targetPublic) => {
      const f = overhaulFixture();
      f.state.corp.credits = 0;
      f.state.cardInstances[f.target]!.rezzed = targetPublic;
      f.state.cardInstances[f.target]!.faceup = targetPublic;
      const fort = f.state.corp.servers.find((server) =>
        server.root.includes(f.target),
      )!;
      const position = fort.root.indexOf(f.target) + 1;
      const action = getLegalActions(f.state, "corp").find(
        (candidate) =>
          candidate.type === "play_operation" && candidate.source === f.source,
      )!;
      expect(action.payload?.targetCardId).toBe(f.target);
      const result = applyAction(f.state, {
        matchId: f.state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: f.state.stateVersion,
      });
      if (!result.ok) throw Error(result.error.message);
      expect(result.state.cardInstances[f.target]!.maintenance).toBeUndefined();
      expect(result.state.cardInstances[f.target]!.rezzed).toBe(targetPublic);
      expect(result.state.corp.credits).toBe(0);
      for (const viewer of ["corp", "runner"] as const) {
        const event = getPlayerView(result.state, viewer).publicEvents.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          repairedCardCount: 1,
          paidRepairCredits: 0,
        });
        expect(event.publicPayload.targetCardDefinitionId).toBe(
          targetPublic ? 674 : undefined,
        );
        const targets = JSON.parse(
          String(event.publicPayload.maintenanceRepairTargets),
        );
        expect(targets).toMatchObject([
          { serverId: fort.id, zone: "root", position },
        ]);
        if (targetPublic) expect(targets[0].definitionId).toBe(674);
        else expect(targets[0].definitionId).toBeUndefined();
        for (const locale of ["de", "en", "fr"] as const) {
          const source = testCardTitle(669, locale);
          const target = testCardTitle(674, locale);
          const translate = createTranslator({
            locale,
            messages: messages[locale],
            namespace: "Chronicle",
            onError: (error) => {
              throw error;
            },
          }) as unknown as ChronicleTranslate;
          const cardPresentationsById = { 669: { title: source }, 674: { title: target } };
          const item = formatChronicleEvent(event, viewer, { translate, cardPresentationsById });
          if (locale === "de")
            expect(formatChronicleEvent(event, viewer, { cardPresentationsById })).toEqual(item);
          expect(item.title).toContain(source);
          expect(item.title).toMatch(/0 (?:Credits|credits|crédits?)/u);
          expect(item.title).toMatch(
            /Überlastungsmarker|overload counter|pion Surcharge/u,
          );
          expect(item.actionUse?.clicks).toBe(1);
          if (targetPublic) expect(item.title).toContain(target);
          else expect(item.title).not.toContain(target);
        }
      }
    },
  );
});

it.each([1, 2])(
  "shows a distinct wear amount %i and the public result on both sides",
  (amount) => {
    const f = overhaulFixture();
    const id = addRezzedCorpIceForTest(f.state, 491, "hq", "worn_wall");
    f.state.cardInstances[id]!.counters = { strain: 3 };
    const native = getPlayerView(f.state, "corp");
    const action = getLegalActions(f.state, "corp").find(
      (a) => a.source === f.source && a.payload?.iceRepairAmount === amount,
    )!;
    expect(action).toBeDefined();
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    for (const locale of ["de", "en", "fr"] as const) {
      const source = testCardTitle(669, locale),
        target = testCardTitle(491, locale);
      const cards = { 669: { title: source }, 491: { title: target } };
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const offered = view.legalActions.find(
          (a) => a.payload?.iceRepairAmount === amount,
        )!;
        const label = boardCardActionLabel(view, offered, cards, locale);
        expect(label).toContain(target);
        expect(label).toContain("−" + amount);
      }
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(result.state, side).publicEvents.at(-1)!;
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: cards,
        });
        expect(item.title).toContain(source);
        expect(item.title).toContain(target);
        expect(item.title).toContain(String(amount));
      }
    }
  },
);
