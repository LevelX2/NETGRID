import { expect, it } from "vitest";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import {
  apply,
  applyChoices,
  encounterIce,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  TRIBUNAL,
  tribunalFixture,
} from "../../../../engine/src/test-fixtures/mw-tribunal-fixture";
import { runnerInstalledTrashSelection } from "./run-window-installed-trash";

it("assesses both exact Runner-only target offers and applies the lower material choices", () => {
  const f = tribunalFixture([240, 266, 357, 351]);
  let state = encounterIce(f.state, "rd", TRIBUNAL);
  for (const targets of [
    [240, 266],
    [357, 351],
  ]) {
    state = apply(state, "runner", (a) => a.type === "continue_run");
    const playerView = getPlayerView(state, "runner");
    const legalActions = getLegalActions(state, "runner");
    const selected = runnerInstalledTrashSelection(
      {
        matchId: state.matchId,
        eventTail: [], difficulty: "hard", variationKey: state.seed,
        actionNumber: state.stateVersion, profileId: "maintenance-window-native",
        decisionId: `tribunal:${state.stateVersion}`,
        side: "runner",
        playerView,
        legalActions,
      },
      legalActions.find((a) => a.type === "resolve_choice")!,
    );
    expect(selected).toHaveLength(1);
    const option = playerView.pendingChoice!.options.find(
      (o) => o.id === selected[0],
    )!;
    const chosen = playerView.own.rig!.find(
      (c) => c.instanceId === option.value,
    )!;
    const pool = playerView.own.rig!.filter((c) =>
      targets.includes(c.definitionId!),
    );
    expect(chosen.installCost).toBe(
      Math.min(...pool.map((c) => c.installCost!)),
    );
    state = applyChoices(state, "runner", selected);
    expect(state.runner.heap).toContain(chosen.instanceId);
  }
});
