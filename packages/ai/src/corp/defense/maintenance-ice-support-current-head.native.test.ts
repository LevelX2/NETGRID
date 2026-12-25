import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
} from "@netgrid/engine";
import { maintenanceReceiverFunctions } from "../../../../engine/src/game/view/maintenance-receiver-functions";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { assessMaintenancePreparation } from "./maintenance-preparation";
import {
  main,
  start,
  choose,
  movement,
} from "../../../../../tests/maintenance-window/switchyard/fixture";

const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/maintenance-current-head-311.json", import.meta.url),
    "utf8",
  ),
);

function inspect(active: boolean) {
  // Captured board used with the current registry, not a claim about its old rules/hash.
  const state: GameState = structuredClone(fixture.state);
  state.corp.clicks = 1;
  state.cardInstances.c411!.rezzed = active;
  state.cardInstances.c411!.faceup = active;
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-ai-v1.4.2-normal",
    ownDeckSnapshot: fixture.ownDeckSnapshot,
  });
  const action = input.legalActions.find(
    (a) => a.source === "c3v9" && a.type === "rez_card",
  );
  if (!action)
    throw Error("Missing current maintenance-protection preparation");
  const candidate = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).find((c) => c.actionId === action.actionId);
  if (!candidate) throw Error("Missing current preparation candidate");
  return { state, input, action, candidate };
}

it.each([false, true])(
  "keeps the approved run-start receiver explicitly unmodeled by the old install-discount/post-pass support contract (active=%s)",
  (active) => {
    const { input, action, candidate } = inspect(active);
    expect(
      action.corpMaintenancePreparationQuote!.currentReceiverFunctions,
    ).toMatchObject([
      { cardInstanceId: "c411", definitionId: 652, active, kind: "unknown" },
    ]);
    const assessment = assessMaintenancePreparation(
      input,
      candidate,
      [],
      undefined,
      [],
    );
    expect(assessment!.currentHead.status).toBe("unknown");
    expect(
      JSON.stringify(
        action.corpMaintenancePreparationQuote!.currentReceiverFunctions,
      ),
    ).not.toContain("fort_ice_install_and_postpass_move");
  },
);

it("does not reinterpret the new real run-start movement as a discounted installation or a post-pass maintenance route", () => {
  const f = start(main());
  const current = (state: GameState) =>
    maintenanceReceiverFunctions(
      state,
      f.targetId,
      [f.sourceId],
      getLegalActions(state, "corp"),
    );
  expect(current(f.initial)).toMatchObject([{ active: true, kind: "unknown" }]);
  expect(current(f.state)).toMatchObject([{ active: true, kind: "unknown" }]);
  const option = movement(f.state, f.sourceId, f.iceId);
  const moved = choose(f.state, option.id);
  expect(moved.corp.servers.find((server) => server.id === f.targetId)!.ice.at(-1))
    .toBe(f.iceId);
  expect(moved.corp.servers.find((server) => server.id === f.originId)!.ice)
    .not.toContain(f.iceId);
  expect(moved.cardInstances[f.iceId]!.rezzed).toBe(true);
  expect(moved.corp.credits).toBe(f.state.corp.credits - 2);
  expect(moved.cardInstances[f.sourceId]!.maintenance).toBeUndefined();
  expect(current(moved)).toMatchObject([{ active: true, kind: "unknown" }]);
  expect(
    getLegalActions(moved, "corp").some(
      (a) =>
        a.payload?.fortRunWindowAbility ===
        "move_rezzed_ice_from_other_fort_to_innermost",
    ),
  ).toBe(false);
});

it("keeps current private receiver-function facts out of the opponent view and normal match offer", () => {
  const { state, action } = inspect(true);
  expect(
    action.corpMaintenancePreparationQuote!.currentReceiverFunctions,
  ).toMatchObject([{ kind: "unknown" }]);
  for (const value of [
    getPlayerView(state, "runner"),
    buildMatchPlayerOffer(getPlayerView(state, "runner")),
    buildMatchPlayerOffer(getPlayerView(state, "corp")),
  ]) {
    expect(JSON.stringify(value)).not.toContain("currentReceiverFunctions");
    expect(JSON.stringify(value)).not.toContain("creditsWithoutSource");
  }
});
