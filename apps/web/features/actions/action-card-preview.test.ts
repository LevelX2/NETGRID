import type { PublicGameEvent } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { actionCardSource, latestActionCard } from "./action-card-preview";

function event(
  actionType: string,
  payload: PublicGameEvent["publicPayload"],
): PublicGameEvent {
  return {
    type: actionType,
    eventId: 3,
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    stateHashAfter: "fnv1a:test",
    publicPayload: { actionType, ...payload },
  };
}

describe("active card preview", () => {
  it.each([
    ["runner", "play_event"],
    ["corp", "play_operation"],
    ["runner", "install_card"],
    ["corp", "rez_ice"],
    ["runner", "pump_breaker"],
    ["runner", "break_subroutine"],
  ] as const)("follows the visible %s card on %s", (actor, type) => {
    expect(
      actionCardSource(event(type, { actor, cardDefinitionId: 645 })),
    ).toBe(645);
  });

  it("keeps the counter source when a breaker is the target of an ability and a later choice", () => {
    const ability = event("activated_card_ability", {
      sourceDefinitionId: 649,
      cardDefinitionId: 645,
      targetCardDefinitionId: 645,
    });
    const target = event("resolve_choice", { cardDefinitionId: 645 });
    expect(latestActionCard([ability, target])).toBe(649);
    expect(
      latestActionCard([
        ability,
        target,
        event("play_operation", {
          actor: "corp",
          cardDefinitionId: 516,
        }),
      ]),
    ).toBe(516);
  });

  it("distinguishes exposed root installs from hidden Corp installs", () => {
    const install = event("install_card", {
      actor: "corp",
      redactedKind: "installed_card",
      cardDefinitionId: 645,
    });
    expect(actionCardSource(install)).toBeUndefined();
    install.publicPayload.corpRootExposedOnInstall = true;
    expect(actionCardSource(install)).toBe(645);
  });

  it("never derives a source from hidden cards, payment targets or unrelated reveals", () => {
    for (const entry of [
      event("install_card", { actor: "corp", installedPositionKey: "slot" }),
      event("install_card", {
        redactedKind: "hidden_runner_resource",
        cardDefinitionId: 645,
      }),
      event("trigger_ability", {
        sourceVisibility: "redacted",
        sourceDefinitionId: 645,
      }),
      event("activated_card_ability", { targetCardDefinitionId: 645 }),
      event("gain_credit", { amount: 1 }),
      event("access_card", { cardDefinitionId: 645 }),
      event("trash_resource", { cardDefinitionId: 645 }),
      event("draw_card", { cardDefinitionId: 645 }),
      event("end_turn", { sourceDefinitionId: 645 }),
      event("trigger_ability", {
        abilityId: "decline_optional_bonus_run",
        sourceDefinitionId: 645,
      }),
    ])
      expect(actionCardSource(entry)).toBeUndefined();
  });
});
