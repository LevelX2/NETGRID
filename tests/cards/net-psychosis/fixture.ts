import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { wastelandCorpFixture } from "../wasteland/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";

type GameState = ReturnType<typeof wastelandCorpFixture>["corp"];

export const netPsychosis = 1150;
export function netPsychosisFixture({
  tags = 1,
  runs = 2,
  copies = 2,
  programs = 2,
  seed = "net-psychosis",
} = {}) {
  const f = wastelandCorpFixture({ seed });
  const state = f.corp;
  state.runner.tags = tags;
  state.runnerTurnFlags!.runAttemptsLastTurn = runs;
  state.corp.credits = 0;
  const sources = Array.from({ length: copies }, (_, i) =>
    addCorpCardToHqForTest(state, netPsychosis, `psychosis-operation-${i}`),
  );
  const targets = Array.from({ length: programs }, (_, i) => {
    const id = `installed-psychosis-program-${i}`;
    addRunnerHandCard(state, id, 259);
    removeFromAllZones(state, id);
    state.runner.rig.programs.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { zone: "rig", side: "runner" },
      faceup: true,
      rezzed: true,
    });
    return id;
  });
  return { state, sources, targets, wasteland: f.source };
}

export function playNetPsychosis(state: GameState, source: string) {
  return apply(
    state,
    "corp",
    (a) => a.type === "play_operation" && a.source === source,
  );
}

export function finishQuotaTurn(state: GameState, side: "corp" | "runner") {
  let result = apply(state, side, (a) => a.type === "end_turn");
  while (result.pendingChoice?.source === "discard_phase") {
    const choice = result.pendingChoice;
    result = applyChoices(
      result,
      side,
      choice.options.slice(0, choice.minSelections).map((o) => o.id),
    );
  }
  return result;
}
