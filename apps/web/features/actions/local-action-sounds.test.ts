import { describe, expect, it } from "vitest";
import type {
  PublicGameEvent,
  PublicResolvedGameEffect,
} from "@netgrid/shared";

import { confirmedEventSounds, publicEventsAfter, resourceEffectSounds } from "./local-action-sounds";
import { actionSoundForActionType } from "../../app/action-cues";

describe("confirmed resource effect sounds", () => {
  it("keeps the first payout before the handover and the opening draw after it", () => {
    const change = event("end_turn", [
      effect("gain_credits", 2),
      { ...effect("gain_credits", 1), atTurnStart: true },
      { ...effect("draw_cards", 2), atTurnStart: true },
      { ...effect("lose_credits", 1), atTurnStart: true, visibility: "private_to_side" },
    ]);
    change.publicPayload.nextTurnSide = "runner";
    expect(confirmedEventSounds(change, undefined).map(cue => [cue.sound, cue.soundCount])).toEqual([
      ["credit", 1], ["runner_turn", 1], ["draw", 2],
    ]);
  });

  it("keeps opening damage after the turn cue unless the hit is fatal", () => {
    const change = event("end_turn", [
      { ...effect("damage", 1), damageType: "net", atTurnStart: true },
    ]);
    change.publicPayload.nextTurnSide = "runner";
    expect(confirmedEventSounds(change, undefined).map(cue => cue.sound)).toEqual([
      "runner_turn", "damage_net",
    ]);
    change.publicPayload.flatline = true;
    expect(confirmedEventSounds(change, undefined)).toEqual([{ sound: "flatline", soundCount: 1 }]);
  });

  it("counts a settled allocation once while the next one is opening", () => {
    const split = event("resolve_choice", [effect("gain_credits", 2)]);
    split.publicPayload.creditGainReplacement = {
      resolved: {
        choiceId: "first", requestedCredits: 3, poolCredits: 2,
        redirectedCredits: 1, hostedCredits: 2, interceptedCredits: 0,
      },
      opened: { choiceId: "next", requestedCredits: 4 },
    };
    expect(actionSoundForActionType(split.type, "public", split.publicPayload)).toBeUndefined();
    expect(resourceEffectSounds(split)).toEqual([{ sound: "credit", soundCount: 1 }]);
  });

  it("plays a single public withdrawal instead of a generic activation", () => {
    const paid = event("activated_card_ability", [
      effect("take_hosted_credits", 3),
      effect("gain_credits", 1),
    ]);
    expect(resourceEffectSounds(paid)).toEqual([{ sound: "credit", soundCount: 1 }]);
    expect(actionSoundForActionType(paid.type, "public", paid.publicPayload)).toBeUndefined();
    const withdrawal = event("resolve_choice", [effect("take_hosted_credits", 2)]);
    expect(resourceEffectSounds(withdrawal)).toEqual([{ sound: "credit", soundCount: 1 }]);
    expect(actionSoundForActionType(withdrawal.type, "public", withdrawal.publicPayload)).toBeUndefined();
  });

  it("keeps deposits, quotes, counter payments and hidden withdrawals out of the economy sounds", () => {
    const action = event("activated_card_ability", [
      effect("add_hosted_credits", 3),
      effect("take_hosted_credits", 0),
      { ...effect("counter_change", 2), reason: "icebreaker_payment" },
      { ...effect("take_hosted_credits", 2), visibility: "private_to_side" },
    ]);
    expect(resourceEffectSounds(action)).toEqual([]);
    expect(actionSoundForActionType(action.type, "public", action.publicPayload)).toBe("ability");
  });

  it.each([
    ["runner", "play_event"],
    ["corp", "play_operation"],
  ] as const)("plays one coin cluster for a %s credit card", (actor, type) => {
    const confirmed = event(type, [effect("gain_credits", 9)]);
    confirmed.publicPayload.actor = actor;

    expect(resourceEffectSounds(confirmed)).toEqual([
      { sound: "credit", soundCount: 1 },
    ]);
  });

  it("uses the actual drawn count instead of the requested amount", () => {
    const confirmed = event("play_event", [effect("draw_cards", 3)]);
    confirmed.publicPayload.amount = 5;

    expect(resourceEffectSounds(confirmed)).toEqual([
      { sound: "draw", soundCount: 3 },
    ]);
  });

  it("sounds a completed replacement once and keeps another draw from the same source", () => {
    const draw = { ...effect("draw_cards", 2), side: "corp" as const, sourceDefinitionId: 411, reason: "card_resolver" };
    const done = event("resolve_choice", [draw, draw, { ...draw, awaitingCorpDrawChoice: true }]);
    done.publicPayload = {
      ...done.publicPayload, actor: "corp", strategicPlanningGroupChoiceResolved: true,
      drawReplacementSourceDefinitionId: 29, strategicPlanningGroupBaseDrawCount: 1,
      strategicPlanningGroupAdditionalDrawCount: 1, strategicPlanningGroupDrawnCardCount: 2,
      strategicPlanningGroupNetDrawCount: 1, bottomedCardCount: 1, destinationZone: "rd_bottom",
      corpDrawResultEffectId: 1,
    };
    expect(resourceEffectSounds(done)).toEqual([{ sound: "draw", soundCount: 4 }]);
    for (const id of [2, 3]) {
      done.publicPayload.corpDrawResultEffectId = id;
      expect(() => resourceEffectSounds(done)).toThrow("chronicle_corp_draw_effect_unbound");
    }
  });

  it("keeps both sounds for a card that draws and grants credits", () => {
    expect(
      resourceEffectSounds(
        event("play_operation", [
          effect("draw_cards", 2),
          effect("gain_credits", 1),
        ]),
      ),
    ).toEqual([
      { sound: "draw", soundCount: 2 },
      { sound: "credit", soundCount: 1 },
    ]);
  });

  it("also sounds effects that resolve after a choice", () => {
    expect(
      resourceEffectSounds(
        event("resolve_choice", [
          effect("gain_credits", 4),
          effect("draw_cards", 1),
        ]),
      ),
    ).toEqual([
      { sound: "credit", soundCount: 1 },
      { sound: "draw", soundCount: 1 },
    ]);
  });

  it("groups repeated effects and bounds a large draw to five snaps", () => {
    expect(
      resourceEffectSounds(
        event("play_event", [
          effect("draw_cards", 3),
          effect("gain_credits", 2),
          effect("draw_cards", 4),
          effect("gain_credits", 4),
        ]),
      ),
    ).toEqual([
      { sound: "draw", soundCount: 5 },
      { sound: "credit", soundCount: 1 },
    ]);
  });

  it.each([
    ["gain_credit", "gain_credits"],
    ["draw_card", "draw_cards"],
    ["mandatory_draw", "draw_cards"],
  ] as const)("does not double the primary %s sound", (type, kind) => {
    expect(resourceEffectSounds(event(type, [effect(kind, 1)]))).toEqual([]);
  });

  it("preserves additional draw effects on a credit action", () => {
    expect(
      resourceEffectSounds(
        event("gain_credit", [
          effect("gain_credits", 2),
          effect("draw_cards", 2),
        ]),
      ),
    ).toEqual([{ sound: "draw", soundCount: 2 }]);
  });

  it("keeps hidden, empty, invalid and unrelated effects silent", () => {
    expect(
      resourceEffectSounds(
        event("play_event", [
          { ...effect("draw_cards", 3), visibility: "private_to_side" },
          { ...effect("gain_credits", 4), visibility: "hidden_info_barrier" },
          { ...effect("gain_credits", 4), visibility: "replay_only" },
          effect("draw_cards", 0),
          effect("gain_credits", -2),
          effect("draw_cards", 1.5),
          effect("draw_cards", Number.NaN),
          effect("gain_credits", Infinity),
          effect("draw_cards"),
          effect("lose_credits", 0),
        ]),
      ),
    ).toEqual([]);
  });

  it("distinguishes resolved losses from payments and private changes", () => {
    const lost = event("trigger_ability", [effect("lose_credits", 3)]);
    expect(resourceEffectSounds(lost)).toEqual([
      { sound: "credit_loss", soundCount: 1 },
    ]);
    expect(
      resourceEffectSounds(
        event("resolve_choice", [
          { ...effect("lose_credits", 2), visibility: "private_to_side" },
        ]),
      ),
    ).toEqual([]);
    const paid = event("install_card");
    paid.publicPayload.installCostPaid = 3;
    expect(resourceEffectSounds(paid)).toEqual([]);
  });

  it("does not infer effects from quotes, labels or resource totals", () => {
    const unresolved = event("play_event");
    unresolved.publicPayload = {
      actionType: "play_event",
      label: "Gain 9 credits and draw 3 cards",
      gainedCredits: 9,
      drawnCards: 3,
      amounts: { credits: 9, cards: 3 },
    };
    expect(resourceEffectSounds(unresolved)).toEqual([]);
  });

  it("only sounds newly received events, including when an older cursor disappeared", () => {
    const old = event("play_event", [effect("gain_credits", 9)]);
    const next = {
      ...event("play_operation", [effect("draw_cards", 2)]),
      eventId: 4,
    };
    const events = [old, next];
    expect(
      publicEventsAfter(events, old.eventId).flatMap(resourceEffectSounds),
    ).toEqual([{ sound: "draw", soundCount: 2 }]);
    expect(
      publicEventsAfter(events, next.eventId).flatMap(resourceEffectSounds),
    ).toEqual([]);
    expect(publicEventsAfter(events, 1).flatMap(resourceEffectSounds)).toEqual(
      [],
    );
  });
});

function effect(
  kind: PublicResolvedGameEffect["kind"],
  amount?: number,
): Omit<PublicResolvedGameEffect, "effectId"> {
  return {
    kind,
    ...(amount !== undefined ? { amount } : {}),
    visibility: "public",
  };
}

function event(
  type: string,
  resolvedEffects?: Array<Omit<PublicResolvedGameEffect, "effectId">>,
): PublicGameEvent {
  return {
    eventId: 3,
    type,
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    publicPayload: {
      actionType: type,
      ...(resolvedEffects
        ? {
            resolvedEffects: resolvedEffects.map((effect, effectId) => ({
              ...effect,
              effectId,
            })),
          }
        : {}),
    },
  };
}
