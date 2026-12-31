import {
  getLegalActions,
  getPlayerView,
  hashGameState,
  validateGameState,
} from "@netgrid/engine";
import { expect } from "vitest";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";

/** An authored public-board control, never a repair of historical visibility.
 * Current future quotes intentionally refuse any concealed Runner installation. */
export function withPublicRunnerRigCompanion(
  checkpoint: AiDecisionCheckpointV1,
): AiDecisionCheckpointV1 {
  const state = checkpoint.engine.testOnlyGameState;
  const installed = [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ];
  for (const id of installed) {
    const card = state.cardInstances[id];
    if (
      !card ||
      card.controller !== "runner" ||
      card.zone.side !== "runner" ||
      card.zone.zone !== "rig"
    )
      throw new Error(
        `Public-rig companion requires an installed Runner card: ${id}`,
      );
    card.faceup = true;
  }
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const view = getPlayerView(state, "corp");
  expect(
    view.opponent.rig
      ?.filter((card) => installed.includes(card.instanceId))
      .every((card) => card.known),
  ).toBe(true);
  checkpoint.source.kind = "synthetic_companion";
  checkpoint.engine.stateHash = hashGameState(state);
  return checkpoint;
}

// The staged breaker costs two credits. Keep the public card in place but
// make its immediate installation unaffordable for this five-credit control.
export function hqFundingCompanion(checkpoint: AiDecisionCheckpointV1) {
  checkpoint.engine.testOnlyGameState.runner.credits = 1;
  return withPublicRunnerRigCompanion(checkpoint);
}

export function expectConcealedRunnerFutureQuotesClosed(
  checkpoint: AiDecisionCheckpointV1,
): void {
  const state = checkpoint.engine.testOnlyGameState;
  const installed = [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ];
  expect(installed.some((id) => state.cardInstances[id]?.faceup !== true)).toBe(
    true,
  );
  const installs = getLegalActions(state, "corp").filter(
    (action) =>
      action.type === "install_card" && action.payload?.placement === "ice",
  );
  expect(installs.length).toBeGreaterThan(0);
  for (const action of installs) {
    for (const key of [
      "postInstallFortRunQuoteJson",
      "postInstallSourceRezBranchesQuoteJson",
    ] as const) {
      expect(JSON.parse(String(action.payload?.[key]))).toMatchObject({
        complete: false,
        reason: "hidden_background_source",
        unavailableIceId: null,
      });
    }
    expect(action.payload).not.toHaveProperty(
      "postInstallEffectiveRunQuoteJson",
    );
  }
}
