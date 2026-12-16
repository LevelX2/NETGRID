import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  icepickId,
  ninjaId,
  registrationCardId,
  registrationFixture,
  wutechId,
  zz37Id,
} from "../../../../../tests/cards/electronic-registration/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

function choose(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    profileId: "registration-native",
    ownDeckSnapshot: {
      deckSnapshotId: "registration-native-deck",
      side: "runner",
      cards: [registrationCardId, icepickId, ninjaId, wutechId, zz37Id].map(
        (id) => ({ cardId: id, quantity: 1 }),
      ),
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const apply = (id: string, selections?: typeof decision.selectedChoices) => {
    const r = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: id,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: `registration-native:${id}`,
      ...(selections ? { selectedChoices: selections } : {}),
    });
    if (!r.ok) throw Error(r.error.message);
    expect(
      replayEvents(state, r.state.eventLog.slice(state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(r.state));
    return r.state;
  };
  return { input, action, apply, selectedChoices: decision.selectedChoices };
}

it.each([
  { avoidance: true, hardware: false, shouldReinstall: true },
  { avoidance: false, hardware: false, shouldReinstall: false },
  { avoidance: true, hardware: true, shouldReinstall: false },
])(
  "chooses from the real best reinstall offer, with the departure and tag consequences: %o",
  (o) => {
    const f = registrationFixture({
      ...o,
      programs: [icepickId, ninjaId],
      seed: `ai-registration-${o.avoidance}-${o.hardware}`,
    });
    f.before.runner.credits = 0;
    const pick = f.installed[0]!;
    f.before.cardInstances[pick.instanceId]!.counters = { rip: 1 };
    const ai = choose(f.before);
    const bestReinstall = ai.input.legalActions.find(
      (a) =>
        a.type === "play_event" &&
        a.source === f.source &&
        a.payload?.targetCardId === pick.instanceId,
    )!;
    const takeCredit = ai.input.legalActions.find(
      (a) => a.type === "gain_credit",
    )!;
    expect(bestReinstall).toBeDefined();
    expect(ai.action.actionId === bestReinstall.actionId).toBe(
      o.shouldReinstall,
    );
    const played = ai.apply(ai.action.actionId, ai.selectedChoices);
    const refreshed = o.shouldReinstall
      ? played
      : ai.apply(bestReinstall.actionId);
    const credit = ai.apply(takeCredit.actionId);
    for (const s of [played, refreshed, credit])
      expect(s.pendingChoice).toBeUndefined();
    expect(refreshed.runner.credits).toBe(1);
    expect(credit.runner.credits).toBe(1);
    expect(refreshed.runner.tags).toBe(o.avoidance ? 0 : 1);
    expect(credit.runner.tags).toBe(0);
    expect(
      refreshed.cardInstances[pick.instanceId]?.counters?.rip,
    ).toBeUndefined();
    expect(credit.cardInstances[pick.instanceId]?.counters?.rip).toBe(1);
    expect(refreshed.runner.rig.hardware).toEqual([]);
    expect(credit.runner.rig.hardware).toHaveLength(o.hardware ? 2 : 0);
  },
);
