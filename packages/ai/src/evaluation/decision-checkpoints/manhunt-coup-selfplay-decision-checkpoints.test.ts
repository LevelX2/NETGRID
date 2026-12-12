import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { applyAction } from "@netgrid/engine";
import { hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import unsafeAgendaJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manhunt-coup-selfplay-001.json";
import lowValueArchivesJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manhunt-coup-selfplay-003.json";
import deckoutCloseoutJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manhunt-coup-selfplay-005.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";

describe("Manhunt vs. Coup exact selfplay decision checkpoints", () => {
  it("does not expose Corporate War without a timely safe completion line", () => {
    const result = runAiDecisionCheckpoint(fixture(unsafeAgendaJson));

    expect(result.ok, diagnostic(result)).toBe(true);
  });

  it("still starts a protected Corporate War line when it can finish now", () => {
    const safeImmediateScore = mutateFixture(unsafeAgendaJson, (checkpoint) => {
      checkpoint.engine.testOnlyGameState.corp.clicks = 4;
      checkpoint.engine.testOnlyGameState.corp.credits = 12;
      checkpoint.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            sourceDefinitionId: CORPORATE_WAR,
          },
        ],
      };
    });

    const result = runAiDecisionCheckpoint(safeImmediateScore);

    expect(result.ok, diagnostic(result)).toBe(true);
  });

  it("does not spend the last click on one unknown Archives card without pressure", () => {
    const result = runAiDecisionCheckpoint(fixture(lowValueArchivesJson));

    expect(result.ok, diagnostic(result)).toBe(true);
  });

  it("still runs Archives when a visible agenda is waiting there", () => {
    const knownAgenda = mutateFixture(lowValueArchivesJson, (checkpoint) => {
      moveCorpCardToArchives(checkpoint, CORPORATE_WAR);
      checkpoint.expectation = {
        acceptableActions: [{ type: "start_run", targetServerId: "archives" }],
      };
    });

    const result = runAiDecisionCheckpoint(knownAgenda);

    expect(result.ok, diagnostic(result)).toBe(true);
  });

  it("funds the protected Corporate War plan instead of exposing the agenda at deckout", () => {
    const checkpoint = fixture(deckoutCloseoutJson);
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, diagnostic(result)).toBe(true);
    const { root, executor, action, plan } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "corp.score_agenda", executor: "corp.economy" },
    );
    const signal = (root.moduleState as ScoreState).signal;
    expect(signal).toMatchObject({
      agendaDefinitionId: CORPORATE_WAR,
      terminalScore: true,
      protectionNeed: { targetServerId: signal.serverId },
    });
    expect(executor.parentInstanceId).toBe(root.instanceId);
    expect(executor.moduleState).toMatchObject({
      signal: {
        kind: "parent_funding",
        gap: 1,
        parentPlanInstanceId: root.instanceId,
      },
    });
    expect(plan.selectedStep?.needId).toBe(executor.parentNeedId);
    expect(action).toMatchObject({
      type: "gain_credit",
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
    const before = checkpoint.engine.testOnlyGameState;
    const applied = applyAction(before, {
      matchId: before.matchId,
      side: "corp",
      clientKnownStateVersion: before.stateVersion,
      actionId: action.actionId,
    });
    if (!applied.ok) throw Error(applied.error.message);
    expect(applied.state.corp.credits).toBe(before.corp.credits + 1);
    expect(applied.state.corp.clicks).toBe(before.corp.clicks - 1);
    expect(applied.state.corp.hq).toContain(signal.agendaInstanceId);
  });

  it("still requires protection with a relaxed deckout clock", () => {
    const relaxedClock = mutateFixture(deckoutCloseoutJson, (checkpoint) => {
      moveArchivesCardsToRd(checkpoint, 6);
      checkpoint.expectation = {
        acceptableActions: [{ type: "gain_credit" }],
        forbiddenActions: [
          { type: "install_card", sourceDefinitionId: CORPORATE_WAR },
        ],
        planExecution: {
          acceptablePlanKinds: ["corp.economy"],
          acceptableCapabilities: ["develop_or_convert_corp_economy"],
          requiredAssessmentEvidence: ["corp_score_protection_required:r1"],
        },
      };
    });

    const result = runAiDecisionCheckpoint(relaxedClock);

    expect(result.ok, diagnostic(result)).toBe(true);
  });
});

const CORPORATE_WAR = 408;

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
  );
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

function moveCorpCardToArchives(
  checkpoint: AiDecisionCheckpointV1,
  definitionId: number,
): void {
  const state = checkpoint.engine.testOnlyGameState;
  const instanceId = [...state.corp.hq, ...state.corp.rd].find(
    (candidate) =>
      state.cardInstances[candidate]?.definitionId === definitionId,
  );
  if (!instanceId) throw new Error(`missing_corp_card:${definitionId}`);
  state.corp.hq = state.corp.hq.filter((candidate) => candidate !== instanceId);
  state.corp.rd = state.corp.rd.filter((candidate) => candidate !== instanceId);
  state.corp.archives.push(instanceId);
  state.cardInstances[instanceId] = {
    ...state.cardInstances[instanceId]!,
    zone: { side: "corp", zone: "archives" },
    faceup: true,
    rezzed: false,
  };
}

function moveArchivesCardsToRd(
  checkpoint: AiDecisionCheckpointV1,
  count: number,
): void {
  const state = checkpoint.engine.testOnlyGameState;
  const moved = state.corp.archives.splice(0, count);
  if (moved.length !== count) throw new Error("insufficient_archives_cards");
  state.corp.rd.push(...moved);
  for (const instanceId of moved) {
    state.cardInstances[instanceId] = {
      ...state.cardInstances[instanceId]!,
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    };
  }
}

function diagnostic(
  result: ReturnType<typeof runAiDecisionCheckpoint>,
): string {
  return [
    result.code ?? "pass",
    result.message,
    result.selectedAction?.actionId ?? "no-action",
    result.decision?.reasonCode ?? "no-reason",
  ].join(" | ");
}
