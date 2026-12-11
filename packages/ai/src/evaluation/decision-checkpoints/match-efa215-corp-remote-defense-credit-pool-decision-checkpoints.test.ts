import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { hashGameState } from "@netgrid/engine";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { describe, expect, it } from "vitest";

import projectBabylonCreditPoolJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-efa215-01-protect-project-babylon-with-visible-breaker-credit.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

const PROJECT_BABYLON = "c2mt";
const TYCHO_EXTENSION = "c2o5";

describe("match EFA215 Corp remote-defense credit-pool decision checkpoints", () => {
  it("preserves the exposed agenda conversion clock before nonterminal R&D reinforcement", () => {
    const checkpoint = fixture(projectBabylonCreditPoolJson);
    checkpoint.expectation = {
      acceptableActions: [{ type: "advance_card", sourceDefinitionId: 426 }],
      planExecution: {
        acceptablePlanKinds: ["corp.score_agenda"],
        acceptableCapabilities: ["advance_score_agenda"],
      },
    };
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const { plan } = expectCurrentPlanBinding(result.input, result.decision!, {
      root: "corp.score_agenda",
    });
    expect(plan.priority?.effectiveClass).toBe("P3");
    expect(plan.assessmentEvidenceCodes).toContain(
      "corp_exposed_agenda_progress_preserves_conversion_clock:r1",
    );
    expect(plan.turnPlanning?.heads).toContainEqual(
      expect.objectContaining({ moduleId: "corp.defend_servers" }),
    );
  });

  it("defends the urgent Archives agenda before preparing an empty remote", () => {
    const noResidentPayoff = mutateFixture(
      projectBabylonCreditPoolJson,
      (checkpoint) => {
        const state = checkpoint.engine.testOnlyGameState;
        const remote = state.corp.servers.find((server) => server.id === "r1");
        if (!remote) throw new Error("Missing Remote 1 in EFA215 counterprobe");
        removeFromAllZones(state, PROJECT_BABYLON);
        state.corp.archives.push(PROJECT_BABYLON);
        const project = state.cardInstances[PROJECT_BABYLON];
        if (!project)
          throw new Error("Missing Project Babylon in EFA215 counterprobe");
        project.zone = { side: "corp", zone: "archives" };
        project.faceup = true;
        checkpoint.expectation = {
          acceptableActions: [
            { type: "install_card", targetServerId: "archives" },
          ],
          forbiddenActions: [
            { type: "advance_card" },
            { type: "install_card", targetServerId: "r1" },
          ],
          planExecution: {
            acceptablePlanKinds: ["corp.defend_servers"],
            acceptableCapabilities: ["allocate_server_defense"],
          },
        };
      },
    );

    expectCheckpointToPass(noResidentPayoff);
  });

  it("keeps terminal R&D protection ahead of a resident score-protection sibling", () => {
    const terminalCentral = mutateFixture(
      projectBabylonCreditPoolJson,
      (checkpoint) => {
        const state = checkpoint.engine.testOnlyGameState;
        state.corp.rd = state.corp.rd.filter(
          (cardId) => cardId !== TYCHO_EXTENSION,
        );
        state.runner.scoreArea.push(TYCHO_EXTENSION);
        const tycho = state.cardInstances[TYCHO_EXTENSION];
        if (!tycho) throw new Error("Missing Tycho Extension in EFA215 probe");
        tycho.zone = { side: "runner", zone: "scoreArea" };
        tycho.faceup = true;
        tycho.rezzed = true;
        checkpoint.expectation = {
          acceptableActions: [
            {
              type: "install_card",
              targetServerId: "rd",
              sourceDefinitionId: 482,
            },
          ],
          forbiddenActions: [{ type: "install_card", targetServerId: "r1" }],
          planExecution: {
            acceptablePlanKinds: ["corp.defend_servers"],
            acceptableCapabilities: ["allocate_server_defense"],
          },
        };
      },
    );

    expectCheckpointToPass(terminalCentral);
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return structuredClone(value) as AiDecisionCheckpointV1;
}

function mutateFixture(
  value: unknown,
  mutation: (checkpoint: AiDecisionCheckpointV1) => void,
): AiDecisionCheckpointV1 {
  const checkpoint = fixture(value);
  mutation(checkpoint);
  checkpoint.engine.stateHash = hashGameState(
    checkpoint.engine.testOnlyGameState,
  );
  return checkpoint;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1): void {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
}
