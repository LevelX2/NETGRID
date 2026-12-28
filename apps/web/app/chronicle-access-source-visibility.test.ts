import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import {
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { trodesDamageAccessFixture } from "../../../tests/cards/skin-inductance-trodes/fixture";
import { formatChronicleEffectItems } from "../features/chronicle/chronicle";
import type { ChronicleTranslate } from "../features/chronicle/model/types";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

function accessDamage() {
  const f = trodesDamageAccessFixture();
  const initial = f.state;
  removeFromAllZones(initial, f.ap);
  initial.corp.hq.push(f.ap);
  Object.assign(initial.cardInstances[f.ap]!, {
    zone: { side: "corp", zone: "hq" },
    rezzed: false,
    faceup: false,
  });
  const hand = initial.runner.grip.length;
  let state = apply(
    initial,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  for (
    let step = 0;
    step < 12 && state.run && !state.run.accessedCardId;
    step++
  )
    state = apply(
      state,
      state.activeSide,
      (a) => a.type === "continue_run" || a.type === "access_card",
    );
  expect(state.run?.accessedCardId).toBe(f.fetal);
  expect(state.runner.grip).toHaveLength(hand - 2);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
  return state;
}
const catalog = {
  62: { title: "Fetal AI", type: "agenda" },
  126: { title: "Foreign hidden source", type: "agenda" },
};
it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
  ["direct", undefined],
] as const)(
  "keeps native public access damage bound to its revealed source in %s",
  (locale, messages) => {
    const state = accessDamage();
    const t = messages && createTranslator({
      locale,
      messages,
      namespace: "Chronicle",
    }) as unknown as ChronicleTranslate;
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        actionType: "access_card",
        publicRevealKind: "reveal",
        publicRevealDefinitionId: 62,
        ambushDefinitionId: 62,
        damageResolved: true,
        damageAmount: 2,
      });
      const effect = event.publicPayload.resolvedEffects!.find(
        (entry) => entry.kind === "damage" && entry.reason === "access_effect",
      )!;
      expect(effect).toMatchObject({
        kind: "damage",
        reason: "access_effect",
        sourceDefinitionId: 62,
        visibility: "hidden_info_barrier",
        amount: 2,
      });
      const [visible] = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, catalog, t);
      expect(visible).toMatchObject({
        visibility: "public",
        cardDefinitionId: 62,
        cardTitle: "Fetal AI",
      });
      expect(visible!.title).toContain("Fetal AI");
      for (const kind of ["damage", "trash_card", "counter_change"] as const) {
        for (const variant of ["foreign_source", "unbound_source"] as const) {
          const inconsistent = structuredClone(event);
          const consequence = inconsistent.publicPayload.resolvedEffects!.find(
            (entry) => entry.effectId === effect.effectId,
          )!;
          consequence.kind = kind;
          if (variant === "foreign_source") {
            Object.assign(consequence, {
              sourceDefinitionId: 126,
              sourceTitle: catalog[126].title,
            });
          } else {
            for (const key of [
              "cardDefinitionId",
              "title",
              "ambushDefinitionId",
              "accessEffectSourceDefinitionId",
              "publicRevealDefinitionId",
              "publicRevealKind",
            ])
              delete inconsistent.publicPayload[key];
          }
          const items = withChroniclePresentationForTest(inconsistent, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, catalog, t);
          expect(items).toHaveLength(1);
          expect(items[0]!.visibility, variant).toBe("redacted");
          expect(items[0]!.cardDefinitionId, variant).toBeUndefined();
          expect(items[0]!.cardTitle, variant).toBeUndefined();
          expect(JSON.stringify(items), variant).not.toContain(
            "Foreign hidden source",
          );
          expect(JSON.stringify(items), variant).not.toContain("Fetal AI");
        }
      }
    }
  },
);
