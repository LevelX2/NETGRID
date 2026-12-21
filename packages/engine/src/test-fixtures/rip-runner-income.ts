import type { GameState } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import { apply, toRunnerTurnFromCorpMain } from "./mechanic-smoke-fixtures";

export function addIncomeFixtureGripCard(
  state: GameState,
  definitionId: number,
  id: string,
): string {
  state.runner.grip.push(id);
  state.cardInstances[id] = {
    instanceId: id,
    definitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return id;
}

/** Only the opening resources/hand are controlled; card play and payout are native. */
export function ripRunnerIncomeFixture(
  definitionId: 1198,
  credits = 2,
  elena = false,
) {
  let state = createGameAfterSetup({
    seed: `rip-income-${definitionId}-${credits}-${elena}`,
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 20;
  if (elena) {
    const id = addIncomeFixtureGripCard(state, 49, "rip-income-elena");
    state = apply(
      state,
      "runner",
      (action) => action.type === "install_card" && action.source === id,
    );
  }
  const source = addIncomeFixtureGripCard(
    state,
    definitionId,
    `rip-income-${definitionId}`,
  );
  state.runner.credits = credits;
  return { state, source };
}
