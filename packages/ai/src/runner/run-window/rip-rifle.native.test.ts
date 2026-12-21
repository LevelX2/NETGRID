import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type PlayerAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { rifle, riflePass, rifleRoll } from "../../../../../tests/cards/rifle/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { assessStrengthBoundBypass } from "./strength-bound-bypass-assessment";

function execute(state: GameState, id: string, selectedChoices?: PlayerAction["selectedChoices"]) {
  const result = applyAction(state, {
    matchId: state.matchId, side: "runner", actionId: id, clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "rifle-native-" + state.stateVersion + "-" + id, ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  expect(replayEvents(state, result.state.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(result.state));
  return result.state;
}

it("executes the native risk-avoiding action and the payable probabilistic alternative", () => {
  const f = rifleRoll(4);
  const state = f.encounter;
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "runner", deckSnapshotId: "rifle-native",
      cards: [...DEMO_DECKS.demo_runner_001.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
        { cardId: rifle, quantity: 1 }],
    },
  });
  const result = chooseAiAction(input);
  const actions = getLegalActions(state, "runner");
  const chosen = actions.find((a) => a.actionId === result.actionId)!;
  expect(["continue_run", "jack_out"]).toContain(chosen.type);
  expect(result.fallbackUsed).toBe(false);
  const stopped = execute(state, chosen.actionId, result.selectedChoices);
  expect(stopped.run).toBeUndefined();
  expect(stopped.runner.credits).toBe(state.runner.credits);
  expect(stopped.runner.coreDamage).toBe(state.runner.coreDamage);

  const offer = actions.find((a) => a.payload?.runnerAbility === riflePass)!;
  expect(offer.payload?.strengthBoundBypassSuccessFaces).toBe(4);
  expect(offer.payload?.dieRoll).toBeUndefined();
  expect(assessStrengthBoundBypass(input, offer)).toMatchObject({
    admissible: true, evidenceCodes: ["runner_strength_bound_pass_public_four_of_six_risk"],
  });
  const passed = execute(state, offer.actionId);
  expect(passed.run?.lastIcePassage?.kind).toBe("bypassed");
  expect(passed.runner.credits).toBe(state.runner.credits - 2);
});
