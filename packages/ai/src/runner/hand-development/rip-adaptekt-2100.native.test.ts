import { applyAction, getLegalActions } from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  adaptektFixture,
  adaptektRunnerDeck,
} from "../../../../../tests/cards/adaptekt-2100/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
function install(
  state: ReturnType<typeof adaptektFixture>["state"],
  id: string,
) {
  const action = getLegalActions(state, "runner").find(
    (a) => a.source === id && a.type === "install_card",
  );
  if (!action) throw Error(`native install offer missing ${id}`);
  const r = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `native-adaptekt-${action.actionId}`,
  });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}
function decide(state: ReturnType<typeof adaptektFixture>["state"]) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "adaptekt-native",
      side: "runner",
      cards: adaptektRunnerDeck,
    },
  });
  const chosen = chooseAiAction(input);
  expect(chosen).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return {
    chosen,
    action: input.legalActions.find((a) => a.actionId === chosen.actionId)!,
  };
}
it("takes the funding-saving native installation prefix; the strongest ordinary purchases cost more", () => {
  const f = adaptektFixture(8, true);
  // Remove the other prep, so the comparison concerns purchasing the chips
  // before or after their persistent discount source.
  f.state.runner.grip = f.state.runner.grip.filter((id) => id !== f.prep);
  f.state.cardInstances[f.prep]!.zone = { side: "runner", zone: "heap" };
  f.state.runner.heap.push(f.prep);
  const { action } = decide(f.state);
  expect(action.source).toBe(f.deck);
  expect(action.runnerInstallDiscountQuote).toMatchObject({
    complete: true,
    assumption: "native_source_install_then_known_grip_hardware",
  });
  const prepared = install(f.state, action.source);
  const chosen = install(install(prepared, f.targets[0]!), f.targets[1]!);
  const alternative = install(f.state, f.targets[0]!);
  expect(chosen.runner.rig.hardware).toEqual(expect.arrayContaining(f.targets));
  expect(alternative.runner.rig.hardware).not.toContain(f.targets[1]);
  const alternativeComplete = install(alternative, f.targets[1]!);
  expect(alternativeComplete.runner.credits).toBe(0);
  expect(chosen.runner.credits).toBeGreaterThan(
    alternativeComplete.runner.credits,
  );
  expect(chosen.runner.credits).toBe(2);
  expect(alternative.runner.credits).toBe(3);
});
