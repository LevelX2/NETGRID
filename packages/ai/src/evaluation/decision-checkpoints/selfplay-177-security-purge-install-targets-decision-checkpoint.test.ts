import { afterEach, describe, expect, it } from "vitest";
import securityPurgeJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-177-security-purge-install-targets-d48.json";
import { moveCard } from "../../../../engine/src/game/state/move-card";
import {
  createRemote,
  removeFromAllZones,
} from "../../../../engine/src/game/state/zone-mutation";
import {
  apply,
  applyChoice,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import type { DefenseState } from "../../plans/corp-core-plan-contracts";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  checkpointInput,
  currentNativeDecision,
  applyNativeDecision,
  expectNativeReplay,
} from "./native-checkpoint-position.test-support";

afterEach(resetResidentPlanPortfolioMemory);

function beforeScoring(bare?: "hq" | "rd") {
  // Rewind the captured score and Runner review so the engine binds the
  // revealed cards and install costs to the board in each test case.
  const checkpoint = structuredClone(
    securityPurgeJson,
  ) as unknown as AiDecisionCheckpointV1;
  const initial = checkpoint.engine.testOnlyGameState;
  const history = checkpoint.engine.eventPrefix;
  const score = history.at(-2)!;
  expect(score.type).toBe("score_agenda");
  expect(history.at(-1)!.type).toBe("resolve_choice");
  initial.eventLog = history.slice(0, -2);
  initial.stateVersion = score.stateVersionBefore;
  delete initial.pendingChoice;
  expect(initial.corp.scoreArea).toHaveLength(1);
  const agenda = initial.corp.scoreArea[0]!;
  expect(initial.cardInstances[agenda]!.definitionId).toBe(428);
  removeFromAllZones(initial, agenda);
  const remote = createRemote(initial);
  expect(remote.id).toBe(score.publicPayload.scoredFromServerId);
  remote.root.push(agenda);
  initial.cardInstances[agenda] = {
    ...initial.cardInstances[agenda]!,
    zone: { side: "corp", zone: "serverRoot", serverId: remote.id },
    faceup: false,
    rezzed: false,
    advancementCounters: 3,
  };
  if (bare) {
    for (const id of [...initial.corp.servers.find((s) => s.id === bare)!.ice])
      moveCard(
        initial,
        id,
        { side: "corp", zone: "archives" },
        { faceup: true, rezzed: false },
      );
  }
  return { initial, checkpoint, agenda };
}

function allocate(bare?: "hq" | "rd") {
  const { initial, checkpoint, agenda } = beforeScoring(bare);
  const scored = apply(
    initial,
    "corp",
    (a) => a.type === "score_agenda" && a.source === agenda,
  );
  const state = applyChoice(scored, "runner", "done");
  expect(state.stateVersion).toBe(checkpoint.engine.stateVersion);
  expect(state.pendingChoice?.agendaPurgeOrigin).toMatchObject({
    sourceCardId: agenda,
    revealedIds: initial.corp.rd.slice(0, 3),
  });
  resetResidentPlanPortfolioMemory();
  const input = checkpointInput(state, checkpoint);
  restoreAiRuntimeCheckpoint(
    input,
    checkpoint.deckSnapshot.deckSnapshotId,
    checkpoint.runtime,
  );
  const result = currentNativeDecision(input);
  expect(result.action.type).toBe("resolve_choice");
  expect(result.root?.moduleId).toBe("corp.defend_servers");
  expect(result.executor?.moduleId).toBe("corp.defend_servers");
  const choice = input.playerView.pendingChoice!;
  expect(result.decision.selectedChoices?.choiceId).toBe(choice.choiceId);
  const selectedIds = result.decision.selectedChoices!
    .selectedOptionIds as string[];
  expect(selectedIds).toHaveLength(choice.minSelections);
  const allocation = (result.root!.moduleState as DefenseState)
    .centralAllocation;
  expect(allocation?.status).toBe("known");
  if (allocation?.status !== "known")
    throw Error("Missing native central-defense allocation");
  const placements = selectedIds.map((selectedId) => {
    const option = choice.options.find((o) => o.id === selectedId)!;
    expect(option.selectable).not.toBe(false);
    const [iceId, serverId] = String(option.value).split("|");
    if (!bare) expect(serverId).toBe(allocation.selectedServerId);
    if (bare) expect(serverId).toBe(bare);
    expect(
      state.corp.servers.find((s) => s.id === serverId)!.ice,
    ).not.toContain(iceId);
    expect(option.metadata?.creditCost).toBeGreaterThanOrEqual(0);
    return {
      iceId: iceId!,
      serverId: serverId!,
      credits: option.metadata!.creditCost!,
    };
  });
  const after = applyNativeDecision(state, "corp", result.decision);
  for (const placement of placements)
    expect(
      after.corp.servers.find((s) => s.id === placement.serverId)!.ice,
    ).toContain(placement.iceId);
  expect(after.corp.credits).toBe(
    state.corp.credits - placements.reduce((sum, p) => sum + p.credits, 0),
  );
  for (const server of state.corp.servers)
    for (const oldIce of server.ice)
      expect(after.corp.servers.find((s) => s.id === server.id)!.ice).toContain(
        oldIce,
      );
  expectNativeReplay(initial, after);
}
describe("selfplay 177 Security Purge install targets decision checkpoint", () => {
  it("binds the choice to the current central-defense allocation", () =>
    allocate());
  it.each(["hq", "rd"] as const)(
    "allocates the revealed ICE to the currently bare %s central",
    (bare) => allocate(bare),
  );
});
