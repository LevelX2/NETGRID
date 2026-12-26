import { expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-r6-g35-d96.json";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { runnerCoverageInstallActionValues } from "../../runner/rig-coverage/coverage-recovery";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

function inputAndCandidates() {
  const input = structuredClone(
    checkpoint.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      input.playerView.own.gripOrHq.flatMap((card) =>
        card.definitionId ? [[card.instanceId, card.definitionId]] : [],
      ),
    ),
  });
  return { input, candidates };
}

it.each(["sentry", "wall", "code_gate"] as const)(
  "binds only the legal %s install variants to that coverage step",
  (subtype) => {
    const { input, candidates } = inputAndCandidates();
    const values = runnerCoverageInstallActionValues(
      input,
      candidates,
      undefined,
      `breaker_${subtype}`,
    );
    const modes = input.legalActions.filter(
      (action) => action.payload?.cardId === "cxe",
    );
    expect(modes.map(a => [a.payload?.selectedSubtype, a.payload?.runnerProgramTrashBeforeInstall === true].join(":")).sort()).toEqual(
      ["code_gate:false", "code_gate:true", "sentry:false", "sentry:true", "wall:false", "wall:true"],
    );
    for (const action of modes) {
      expect(Object.hasOwn(values, action.actionId)).toBe(
        action.payload?.selectedSubtype === subtype,
      );
    }
  },
);

it("projects the chosen Gate mode when valuing its known Quandary path", () => {
  const { input, candidates } = inputAndCandidates();
  input.playerView.own.rig = [];
  const values = runnerCoverageInstallActionValues(
    input,
    candidates,
    "hq",
    "breaker_code_gate",
  );
  const action = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === "cxe" &&
      a.payload?.selectedSubtype === "code_gate" &&
      !a.payload.runnerProgramTrashBeforeInstall,
  )!;
  const wall = input.legalActions.find(a => a.type === "install_card" && a.source === action.source &&
    a.payload?.selectedSubtype === "wall" && !a.payload.runnerProgramTrashBeforeInstall)!;
  const wallValues = runnerCoverageInstallActionValues(input, candidates, "hq", "breaker_wall");
  expect(values[action.actionId]).toBeGreaterThan(wallValues[wall.actionId]!);
});

it("keeps optional install modes distinct from the known-cost information-run admission", () => {
  const { input } = inputAndCandidates();
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    structuredClone(checkpoint.runtime) as unknown as AiRuntimeCheckpointV1,
  );
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision.fallbackUsed).toBe(false);
  const hq = evaluateRunnerRunTargets({ input }).find(
    (t) =>
      t.targetServerId === "hq" &&
      t.runActionProjection.actionType === "start_run",
  )!;
  expect(hq).toMatchObject({
    pathPassability: "reachable",
    pathCost: 2,
    fundingNeed: { reason: "none" },
  });
  expect(decision.actionId).not.toBe(hq.actionId);
  expect(decision.decisionDebug!.planFirstDecision!.portfolio).toContainEqual(
    expect.objectContaining({
      moduleId: "runner.pressure_central",
      target: { kind: "server", id: "hq" },
      viability: "blocked",
      evidenceCodes: expect.arrayContaining([
        "runner_central_information_probe_known_path_not_admitted:hq",
      ]),
    }),
  );
  expect(
    action.type === "install_card" &&
      action.payload?.selectedSubtype === "sentry",
  ).toBe(false);
  expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
  });
});
