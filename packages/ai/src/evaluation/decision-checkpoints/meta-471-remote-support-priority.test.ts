import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-471-r4-g4-d44.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import { corpGenericDefensePriorityClass } from "../../plans/corp-defense-funding-contract";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";

const signals = checkpoint.runtime.residentPlanPortfolio.instances.find(
  (p) => p.moduleId === "corp.defend_servers",
)!.moduleState as unknown as { signals: CorpGenericDefenseSignal[] };
const remote = signals.signals.find((s) => s.parentKind === "remote")!;
const hq = signals.signals.find((s) => s.serverId === "hq")!;

it("keeps ordinary parent-bound remote staging at normal progress priority", () => {
  expect(remote.immediateInstallSupport).toBe(true);
  expect(corpGenericDefensePriorityClass([remote])).toBe("P6");
  expect(corpGenericDefensePriorityClass([{ ...remote, value: 10000 }])).toBe(
    "P6",
  );
});

it("preserves concrete material and terminal central protection priorities", () => {
  expect(corpGenericDefensePriorityClass([hq])).toBe("P3");
  expect(
    corpGenericDefensePriorityClass([
      { ...hq, urgent: true, centralPressure: "terminal" },
    ]),
  ).toBe("P2");
  expect(
    corpGenericDefensePriorityClass([{ ...hq, immediateInstallSupport: true }]),
  ).toBe("P3");
});

it("allocates the fully funded HQ stop before ordinary empty-remote prebuild in the real decision", () => {
  expect(Object.values(checkpoint.validation).every((v) => v === true)).toBe(
    true,
  );
  const captured = structuredClone(
    checkpoint.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  const { input } = corpVisibleBoardCompanion(captured, {
    missingVisibility: "standard_installation",
    modify: (state) => {
      // The full post-install price must include every unrezzed layer. This
      // funded-head control begins with the existing HQ layer already rezzed.
      for (const id of state.corp.servers.find((server) => server.id === "hq")!
        .ice) {
        state.cardInstances[id]!.rezzed = true;
        state.cardInstances[id]!.faceup = true;
      }
    },
  });
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    structuredClone(checkpoint.runtime) as unknown as AiRuntimeCheckpointV1,
  );
  const decision = chooseAiAction(input);
  const wall = input.playerView.own.gripOrHq.find((card) => card.definitionId === 450)!;
  expect(input.legalActions.find((a) => a.actionId === decision.actionId)).toMatchObject({
    type: "install_card", source: wall.instanceId, payload: { serverId: "hq" },
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  expect(decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
    expectedPlanId("corp.defend_servers", "server-defense-portfolio"),
  );
  expect(
    decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
  ).toBe(expectedPlanId("corp.defend_servers", "server-defense-portfolio"));
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
});
