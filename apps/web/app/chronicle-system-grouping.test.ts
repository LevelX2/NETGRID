import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { describe, expect, it } from "vitest";
import type { PublicGameEvent } from "@netgrid/shared";

import {
  chronicleItemBelongsToSystemSetup,
  chronicleStartTurnEffectGroupFromEvent,
  formatChronicleEffectItems,
  formatChronicleEvent,
} from "./chronicle";

describe("chronicle system and start-turn grouping", () => {
  it("does not treat a public system-category start effect as setup", () => {
    const endTurn = event("end_turn", {
      actor: "corp",
      nextTurnSide: "runner",
      resolvedEffects: [
        {
          atTurnStart: true,
          effectId: 0,
          kind: "public_start_effect",
          visibility: "public",
          side: "runner",
          amount: 1,
          reason: "start_of_turn",
          sourceDefinitionId: "public_start_card",
          sourceTitle: "Public Start Card",
        },
      ],
    });
    const [item] = withChroniclePresentationForTest(endTurn, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", undefined, undefined);

    expect(item).toMatchObject({
      category: "system",
      visibility: "public",
      actor: "runner",
    });
    expect(item ? chronicleItemBelongsToSystemSetup(item) : null).toBe(false);
    const group = chronicleStartTurnEffectGroupFromEvent(endTurn, 1, item!);
    expect(group?.kind).toBe("runner");
    expect(group?.label).toMatch(/\b2\b/);
    const notStart = event("end_turn", {
      ...endTurn.publicPayload,
      resolvedEffects: [{ effectId: 0, kind: "public_start_effect", visibility: "public",
        side: "runner", amount: 1, reason: "unrelated_effect",
        sourceDefinitionId: "public_start_card", sourceTitle: "Public Start Card" }],
    });
    expect(chronicleStartTurnEffectGroupFromEvent(notStart, 1, item!)).toBeNull();
    expect(chronicleStartTurnEffectGroupFromEvent(endTurn, 1, {
      ...item!, title: "Cosmetic revised text",
    })?.kind).toBe("runner");
  });

  it("keeps mulligan setup decisions in the system group", () => {
    const mulligan = formatChronicleEvent(
      event("resolve_choice", {
        actor: "runner",
        setupStep: "mulligan",
        setupSide: "runner",
        setupDecision: "keep",
      }),
      "runner",
    );

    expect(mulligan).toMatchObject({
      category: "system",
      visibility: "system",
      groupLabel: "System",
    });
    expect(chronicleItemBelongsToSystemSetup(mulligan)).toBe(true);
  });
});

function event(
  actionType: string,
  payload: Record<string, unknown>,
): PublicGameEvent {
  return {
    eventId: 1,
    type: actionType,
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    visibilityClass: "public",
    publicPayload: { actionType, ...payload },
  };
}
