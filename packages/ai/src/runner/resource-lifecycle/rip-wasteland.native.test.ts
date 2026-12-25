import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  quoteCorpPunishRoute,
} from "@netgrid/engine";
import type {
  GameState,
  LegalAction,
  PlayerAction,
  Side,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import {
  fridgeId,
  scorchedId,
  soloId,
  wastelandCorpFixture,
  wastelandId,
} from "../../../../../tests/cards/wasteland/fixture";

function inGrip(state: GameState, keep: number) {
  for (const id of state.runner.grip.slice(keep)) {
    removeFromAllZones(state, id);
    state.runner.heap.push(id);
    Object.assign(state.cardInstances[id]!, {
      faceup: true,
      zone: { side: "runner", zone: "heap" },
    });
  }
}
function ai(state: GameState, side: Side) {
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    decisionId: `${state.matchId}:wasteland:${state.stateVersion}`,
    ownDeckSnapshot: {
      deckSnapshotId: "wasteland-native-" + side,
      side,
      cards: (side === "corp"
        ? [scorchedId, soloId]
        : [wastelandId, fridgeId]
      ).map((cardId) => ({ cardId, quantity: 1 })),
    },
  });
  const pick = chooseAiAction(
    input,
    side === "corp"
      ? {
          quoteCorpPunishRoute: (request) =>
            quoteCorpPunishRoute(state, request),
        }
      : undefined,
  );
  expect(pick).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find((a) => a.actionId === pick.actionId)!;
  expect(action).toBeDefined();
  return {
    action,
    choices: pick.selectedChoices,
    ranked: pick.decisionDebug?.actionAlternatives,
  };
}
function play(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    idempotencyKey: `wasteland:${state.stateVersion}:${action.actionId}`,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function replay(state: GameState, next: GameState) {
  expect(
    replayEvents(state, next.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
}

it("native Corp chooses a quoted lethal packet after automatic shielding, not an ineffectual small packet", () => {
  const { corp, earth } = wastelandCorpFixture({
    seed: "native-wasteland-corp",
  });
  inGrip(corp, 1);
  const decision = ai(corp, "corp");
  expect(decision.action.type).toBe("play_operation");
  expect(
    decision.action.source === earth ||
      decision.action.payload?.cardId === earth,
  ).toBe(true);
  const kill = play(corp, decision.action, decision.choices);
  expect(kill.eventLog.at(-1)?.publicPayload).toMatchObject({
    automaticDamagePrevention: "1273:meat:2:0:2",
    damageAmount: 2,
    flatline: true,
  });
  const next = decision.ranked?.find((row) => !row.selected && !row.excluded);
  expect(next).toBeDefined();
  const alternate = getLegalActions(corp, "corp").find(
    (a) => a.actionId === next?.actionId,
  )!;
  expect(alternate).toBeDefined();
  const remaining = play(corp, alternate);
  expect(remaining.eventLog.at(-1)?.publicPayload.flatline).not.toBe(true);
  expect(remaining.runner.grip).toHaveLength(1);
  replay(corp, kill);
  replay(corp, remaining);
});

it("native Runner spends a real Armored Fridge counter only on residual damage; passing loses", () => {
  const { corp, earth } = wastelandCorpFixture({
    seed: "native-wasteland-runner",
    fridge: true,
  });
  inGrip(corp, 1);
  const shown = apply(
    corp,
    "corp",
    (a) =>
      a.type === "play_operation" &&
      (a.source === earth || a.payload?.cardId === earth),
  );
  expect(shown.imminentEvent?.payload.amount).toBe(2);
  const decision = ai(shown, "runner");
  const ids = decision.choices?.selectedOptionIds;
  const selectedId = Array.isArray(ids) ? ids[0] : undefined;
  const selected = shown.pendingChoice!.options.find(
    (o) => o.id === selectedId,
  )!;
  expect(selected?.metadata).toMatchObject({
    optionKind: "prevent_damage",
    sourceCardInstanceId: "wasteland-fridge",
  });
  const partial = play(shown, decision.action, decision.choices);
  expect(partial.cardInstances["wasteland-fridge"]!.counters?.ablative).toBe(6);
  const follow = ai(partial, "runner");
  const final = play(partial, follow.action, follow.choices);
  expect(final.eventLog.at(-1)?.publicPayload.flatline).not.toBe(true);
  const pass = shown.pendingChoice!.options.find((o) => o.metadata?.optionKind === "do_not_prevent")!;
  const lost = play(shown, decision.action, {
    choiceId: shown.pendingChoice!.choiceId,
    selectedOptionIds: [pass.id],
  });
  expect(lost.eventLog.at(-1)?.publicPayload.flatline).toBe(true);
  replay(shown, final);
  replay(shown, lost);
});
