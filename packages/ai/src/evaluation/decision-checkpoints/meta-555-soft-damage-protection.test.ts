import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import type { CardDefinitionId } from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { corpMatureRemoteAffordableDefenseLayerCertification } from "../../corp/defense/corp-defense-layer-certification";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { applyAction } from "@netgrid/engine";
function fixture(name: string) {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/" + name,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(Object.values(cp.validation)).toEqual(Array(9).fill(true));
  return cp;
}
function candidate(
  input: AiDecisionInputWithDeckCapabilities,
  definition: CardDefinitionId,
) {
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const c = candidates.find((c) =>
    c.sourceDefinitionId === definition && input.legalActions.some(
      (a) =>
        a.actionId === c.actionId &&
        a.payload?.serverId === "r1",
    ),
  );
  if (!c) throw Error("Native agenda candidate missing");
  return c;
}
afterEach(resetResidentPlanPortfolioMemory);
it.each<[string, CardDefinitionId]>([
  ["cp-meta-555-r1-g7-d184.json", 411],
  ["cp-meta-555-r1-g36-d132.json", 432],
  ["cp-meta-555-r1-g34-d38.json", 411],
])(
  "does not certify damage without an access barrier: %s",
  (name, definition) => {
    const cp = fixture(name),
      input = cp.input,
      c = candidate(input, definition);
    const unchanged = JSON.stringify([input.playerView, input.legalActions]);
    expect(
      corpMatureRemoteAffordableDefenseLayerCertification(input, c, "r1"),
    ).toBeUndefined();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      cp.runtime,
    );
    const result = chooseAiAction(input);
    expect(result.actionId).not.toBe(c.actionId);
    expect(result.fallbackUsed).toBe(false);
    expect(result.timeoutUsed).toBe(false);
    const action = input.legalActions.find(
      (a) => a.actionId === result.actionId,
    )!;
    expect(action.expiresAtStateVersion).toBe(input.playerView.stateVersion);
    const pf = result.decisionDebug!.planFirstDecision!;
    expect(pf.route).toMatchObject({
      actionId: result.actionId,
      stateVersion: input.playerView.stateVersion,
    });
    expect(JSON.stringify([input.playerView, input.legalActions])).toBe(
      unchanged,
    );
    expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  },
);
it("certifies and executes the native funded ETR agenda installation for a next-turn matchpoint", () => {
  const cp = fixture("cp-meta-475-r2-g20-d355.json"),
    input = cp.input,
    c = candidate(input, 6);
  expect(
    corpMatureRemoteAffordableDefenseLayerCertification(input, c, "r1"),
  ).toMatchObject({
    kind: "affordable_engine_quoted_defense_layers",
    serverId: "r1",
    observedAtStateVersion: input.playerView.stateVersion,
  });
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const result = chooseAiAction(input);
  expect(result.fallbackUsed).toBe(false);
  // Admission of this protected agenda is independent of whether the global
  // chooser first funds the independently threatened central server.
  const { state, input: current } = corpVisibleBoardCompanion(input);
  const install = candidate(current, 6);
  expect(corpMatureRemoteAffordableDefenseLayerCertification(current, install, "r1")).toBeDefined();
  const applied = applyAction(state, { matchId: state.matchId, side: "corp", actionId: install.actionId,
    clientKnownStateVersion: state.stateVersion });
  if (!applied.ok) throw Error(applied.error.message);
  expect(applied.state.corp.servers.find(s => s.id === "r1")!.root).toContain(install.sourceCardInstanceId);
});
