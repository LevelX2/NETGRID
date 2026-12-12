import { applyAction, hashGameState } from "@netgrid/engine";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { describe, expect, it } from "vitest";

import deadFirstSeed002Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c1-01-dead-first-ice-seed002-d5.json";
import deadFirstSeed004Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c1-02-dead-first-ice-seed004-d17.json";
import scorelineSeed003D208Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c1-03-scoreline-seed003-d208.json";
import scorelineSeed003D219Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c1-04-scoreline-seed003-d219.json";
import scorelineSeed004D55Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c1-05-scoreline-seed004-d55.json";
import scorelineSeed004D65Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c1-06-scoreline-seed004-d65.json";
import scorelineSeed004D247Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c1-07-scoreline-seed004-d247.json";
import matchpointSeed004Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c1-08-matchpoint-central-seed004-d295.json";
import nestedChoiceSeed001Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c1-09-nested-choice-seed001-d246.json";
import nestedChoiceSeed005Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c1-10-nested-choice-seed005-d193.json";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyNativeDecision } from "./native-checkpoint-position.test-support";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import type { GameState } from "@netgrid/shared";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

const BEHAVIOR_FIXTURES = [
  [
    "defers dead first positional ICE via parent-bound protection draw in Seed 002",
    deadFirstSeed002Json,
  ],
  [
    "defers unfunded dead first positional ICE via parent-bound protection draw in Seed 004",
    deadFirstSeed004Json,
  ],
  [
    "continues the bound protected Seed 003 scoreline at d208",
    scorelineSeed003D208Json,
  ],
  [
    "continues the bound protected Seed 003 scoreline at d219",
    scorelineSeed003D219Json,
  ],
  [
    "converts burst economy before parent-bound protection at Seed 004 d55",
    scorelineSeed004D55Json,
  ],
  ["continues the bound Seed 004 scoreline at d65", scorelineSeed004D65Json],
  [
    "continues the late bound Seed 004 scoreline at d247",
    scorelineSeed004D247Json,
  ],
  [
    "funds visible liquidity instead of adding an unproven fourth matchpoint defense layer",
    matchpointSeed004Json,
  ],
] as const;

describe("Rent-I-Con versus CODE ROT five-game remediation checkpoints", () => {
  it.each(BEHAVIOR_FIXTURES)("%s", (_label, json) => {
    const checkpoint = fixture(json);
    const result = expectCheckpointToPass(checkpoint);
    const { state, after, action } = playCorpAction(checkpoint, result);
    if (json === matchpointSeed004Json) {
      expectLiquidity(result, state, after);
    } else if (json === scorelineSeed004D55Json) {
      expectOperation(result, state, after);
    } else if (json === deadFirstSeed002Json || json === deadFirstSeed004Json) {
      const { root, executor, plan } = expectCurrentPlanBinding(
        result.input,
        result.decision!,
        {
          root: "corp.score_agenda",
          executor: "corp.defend_servers",
        },
      );
      const agendas = state.corp.hq.filter(
        (id) => state.cardInstances[id]!.definitionId === 405,
      );
      expect(agendas).toHaveLength(1);
      const project = (root.moduleState as ScoreState).signal;
      expect(project).toMatchObject({
        agendaInstanceId: agendas[0],
        agendaDefinitionId: 405,
        phase: "install_agenda",
        serverId: "new_remote",
        protectionNeed: {
          targetServerId: "new_remote",
          observedAtStateVersion: state.stateVersion,
        },
      });
      const need = project.protectionNeed!.needId;
      expect(root.openNeedIds).toContain(need);
      expect(executor.parentNeedId).toBe(need);
      expect(plan.selectedStep?.needId).toBe(need);
      expect(plan.assessmentEvidenceCodes).toContain(
        `score_plan_requires_effective_ice_draw:${project.projectId}:${project.serverId}`,
      );
      expect(action).toMatchObject({
        source: "basic_action",
        costs: [{ clicks: 1 }],
      });
      expect(after.corp.hq).toHaveLength(state.corp.hq.length + 1);
      expect(after.corp.hq).toContain(state.corp.rd[0]);
      expect(after.corp.credits).toBe(state.corp.credits);
    } else {
      const { root, executor } = expectCurrentPlanBinding(
        result.input,
        result.decision!,
        {
          root: "corp.score_agenda",
        },
      );
      expect(executor.instanceId).toBe(root.instanceId);
      const agenda = action.source!;
      expect(state.corp.servers.find((s) => s.id === "r1")!.root).toContain(
        agenda,
      );
      expect(root.moduleState).toMatchObject({
        signal: {
          agendaDefinitionId: 405,
          agendaInstanceId: agenda,
          serverId: "r1",
          phase: "advance_agenda",
        },
      });
      expect(action.costs).toEqual([{ clicks: 1, credits: 1 }]);
      expect(after.corp.credits).toBe(state.corp.credits - 1);
      expect(after.cardInstances[agenda]!.advancementCounters).toBe(
        state.cardInstances[agenda]!.advancementCounters + 1,
      );
    }
  });

  it.each([1, 2])(
    "still adds matchpoint R&D defense when only %s layers are staged",
    (layerCount) => {
      const checkpoint = mutateFixture(matchpointSeed004Json, (candidate) => {
        const state = candidate.engine.testOnlyGameState;
        const rd = state.corp.servers.find((server) => server.id === "rd")!;
        const removed = rd.ice.slice(layerCount);
        for (const id of removed) {
          removeFromAllZones(state, id);
          state.corp.hq.push(id);
          Object.assign(state.cardInstances[id]!, {
            zone: { side: "corp", zone: "hq" },
            rezzed: false,
            faceup: false,
          });
        }
        candidate.expectation = {
          acceptableActions: [
            {
              type: "install_card",
              sourceDefinitionId: 433,
              targetServerId: "rd",
            },
          ],
          planExecution: {
            acceptablePlanKinds: ["corp.defend_servers"],
            acceptableCapabilities: ["allocate_server_defense"],
          },
        };
      });
      const result = expectCheckpointToPass(checkpoint);
      const { state, after, action } = playCorpAction(checkpoint, result);
      expectBoundTurnPlan(result, {
        planKind: "corp.defend_servers",
        capability: "allocate_server_defense",
      });
      expect(state.corp.hq).toContain(action.source);
      expect(action.costs).toEqual([{ clicks: 1, credits: layerCount }]);
      expect(after.corp.credits).toBe(state.corp.credits - layerCount);
      const ice = after.corp.servers.find((s) => s.id === "rd")!.ice;
      expect(ice).toHaveLength(layerCount + 1);
      expect(ice).toContain(action.source);
    },
  );

  it.each([
    ["Seed 001", nestedChoiceSeed001Json],
    ["Seed 005", nestedChoiceSeed005Json],
  ] as const)(
    "resolves the nested target choice in %s without an invariant",
    (_label, json) => {
      const checkpoint = fixture(json);
      const decisionResult = runAiDecisionCheckpoint(checkpoint);
      expect(
        decisionResult.ok,
        `${decisionResult.code}: ${decisionResult.message}`,
      ).toBe(true);
      expect(decisionResult.selectedAction).toBeDefined();
      const engineResult = applyAction(
        structuredClone(checkpoint.engine.testOnlyGameState),
        {
          matchId: checkpoint.source.matchId!,
          side: checkpoint.actor,
          actionId: decisionResult.selectedAction!.actionId,
          clientKnownStateVersion: checkpoint.engine.stateVersion,
          ...(decisionResult.decision?.selectedChoices
            ? { selectedChoices: decisionResult.decision.selectedChoices }
            : {}),
          idempotencyKey: `checkpoint-${checkpoint.checkpointId}`,
        },
      );
      expect(
        engineResult.ok,
        engineResult.ok
          ? "nested choice applied"
          : `${engineResult.error.code}: ${engineResult.error.message}`,
      ).toBe(true);
    },
  );

  it("keeps the exact engine-certified score install despite positional layering", () => {
    const checkpoint = mutateFixture(deadFirstSeed004Json, (candidate) => {
      const state = candidate.engine.testOnlyGameState;
      const innerIceId = state.corp.servers.find((server) => server.id === "hq")
        ?.ice[0];
      if (!innerIceId) throw new Error("Missing inner ICE for control");
      const hq = state.corp.servers.find((server) => server.id === "hq")!;
      hq.ice = hq.ice.filter((cardId) => cardId !== innerIceId);
      state.corp.servers.push({
        id: "r1",
        kind: "remote",
        label: "Remote 1",
        ice: [innerIceId],
        root: [],
      });
      state.cardInstances[innerIceId] = {
        ...state.cardInstances[innerIceId]!,
        zone: { side: "corp", zone: "serverIce", serverId: "r1" },
      };
      state.corp.credits = 12;
      candidate.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            sourceDefinitionId: 405,
            targetServerId: "r1",
          },
        ],
        planExecution: {
          acceptablePlanKinds: ["corp.score_agenda"],
          acceptableCapabilities: ["install_score_agenda"],
          requiredAssessmentEvidence: [
            "corp_engine_certified_mature_remote_score_install:r1",
          ],
        },
      };
    });

    const result = expectCheckpointToPass(checkpoint);
    const { state, after, action } = playCorpAction(checkpoint, result);
    expect(state.corp.hq).toContain(action.source);
    expect(after.corp.servers.find((s) => s.id === "r1")!.root).toContain(
      action.source,
    );
  });

  it("keeps exact immediate economy without certifying mature Score protection against a rich runner", () => {
    const checkpoint = mutateFixture(scorelineSeed004D55Json, (candidate) => {
      candidate.engine.testOnlyGameState.runner.credits = 30;
    });

    const result = expectCheckpointToPass(checkpoint);
    const { state, after } = playCorpAction(checkpoint, result);
    expectOperation(result, state, after);
  });

  it("does not force central protection and takes exact basic liquidity below runner matchpoint", () => {
    const checkpoint = mutateFixture(matchpointSeed004Json, (candidate) => {
      const state = candidate.engine.testOnlyGameState;
      const scoredCards = [...state.runner.scoreArea];
      state.runner.scoreArea = [];
      state.runner.heap.push(...scoredCards);
      for (const cardId of scoredCards) {
        state.cardInstances[cardId] = {
          ...state.cardInstances[cardId]!,
          zone: { side: "runner", zone: "heap" },
          faceup: true,
          rezzed: false,
        };
      }
      candidate.expectation = {
        acceptableActions: [{ type: "gain_credit" }],
        forbiddenActions: [
          {
            type: "install_card",
            sourceDefinitionId: 463,
            targetServerId: "r1",
          },
        ],
        planExecution: {
          acceptablePlanKinds: ["corp.economy"],
          acceptableCapabilities: ["develop_or_convert_corp_economy"],
          requiredAssessmentEvidence: [
            "corp_engine_certified_basic_liquidity_development",
          ],
        },
      };
    });

    const result = expectCheckpointToPass(checkpoint);
    const { state, after } = playCorpAction(checkpoint, result);
    expectLiquidity(result, state, after);
  });
});

function playCorpAction(
  checkpoint: AiDecisionCheckpointV1,
  result: ReturnType<typeof runAiDecisionCheckpoint>,
) {
  const state = checkpoint.engine.testOnlyGameState;
  state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
  const after = applyNativeDecision(
    structuredClone(state),
    "corp",
    result.decision!,
  );
  expect(after.corp.clicks).toBe(state.corp.clicks - 1);
  return { state, after, action: result.selectedAction! };
}

function expectLiquidity(
  result: ReturnType<typeof runAiDecisionCheckpoint>,
  state: GameState,
  after: GameState,
) {
  const { root, action } = expectBoundTurnPlan(result, {
    planKind: "corp.economy",
    capability: "develop_or_convert_corp_economy",
    assessmentEvidence: "corp_engine_certified_basic_liquidity_development",
  });
  expect(action).toMatchObject({
    source: "basic_action",
    costs: [{ clicks: 1 }],
    payload: { gainCreditsAmount: 1 },
  });
  expect(root.moduleState).toMatchObject({ signal: { targetCredits: 8 } });
  expect(after.corp.credits).toBe(8);
  expect(after.corp.credits).toBe(state.corp.credits + 1);
}

function expectOperation(
  result: ReturnType<typeof runAiDecisionCheckpoint>,
  state: GameState,
  after: GameState,
) {
  const source = result.selectedAction!.source!;
  const { root, executor, action } = expectCurrentPlanBinding(
    result.input,
    result.decision!,
    {
      root: "corp.economy",
      target: { kind: "card", id: source },
    },
  );
  expect(executor.instanceId).toBe(root.instanceId);
  expect(result.decision!.evidence).toEqual(
    expect.arrayContaining([
      `plan_first_root:${root.instanceId}`,
      `plan_first_executor:${executor.instanceId}`,
    ]),
  );
  expect(action).toMatchObject({
    costs: [{ clicks: 1, credits: 0 }],
    payload: { gainCreditsAmount: 3 },
  });
  expect(state.corp.hq).toContain(source);
  expect(after.cardInstances[source]!.zone.zone).toBe("archives");
  expect(after.corp.credits).toBe(state.corp.credits + 3);
}

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return structuredClone(value) as AiDecisionCheckpointV1;
}

function mutateFixture(
  value: unknown,
  mutation: (fixture: AiDecisionCheckpointV1) => void,
): AiDecisionCheckpointV1 {
  const result = fixture(value);
  mutation(result);
  result.source.kind = "synthetic_companion";
  result.source.findingId = `${result.source.findingId}-control`;
  result.engine.stateHash = hashGameState(result.engine.testOnlyGameState);
  return result;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1) {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  return result;
}

function expectBoundTurnPlan(
  result: ReturnType<typeof runAiDecisionCheckpoint>,
  expected: Readonly<{
    planKind: string;
    capability: string;
    assessmentEvidence?: string;
  }>,
) {
  const binding = expectCurrentPlanBinding(result.input, result.decision!, {
    root: expected.planKind,
    executor: expected.planKind,
  });
  const {
    portfolio,
    executor,
    action: { actionId },
  } = binding;
  expect(portfolio.executorInstanceId).toBe(executor.instanceId);
  expect(result.decision?.decisionDebug?.planKind).toBe(expected.planKind);
  expect(result.decision?.evidence).toEqual(
    expect.arrayContaining([
      `plan_step_capability:${expected.capability}`,
      ...(expected.assessmentEvidence
        ? [`plan_assessment_evidence:${expected.assessmentEvidence}`]
        : []),
    ]),
  );
  expect(
    result.decision?.decisionDebug?.planFirstDecision?.selectionAuthority,
  ).toBe("turn_plan_commitment");
  const planning =
    result.decision?.decisionDebug?.planFirstDecision?.turnPlanning;
  expect(planning).toMatchObject({
    mode: "cutover",
    shadowComparison: {
      liveActionId: actionId,
      shadowActionId: actionId,
      agreement: true,
    },
    commitment: {
      status: "active",
      rematerialization: {
        status: "executable",
        actionId: actionId,
      },
    },
  });

  expect(portfolio).toMatchObject({
    turnPlanCommitment: { status: "active" },
    turnPlanExecutionLease: {
      currentBinding: { actionId: actionId },
    },
  });
  expect(portfolio?.turnPlanExecutionLease?.sourcePlanId).toBe(
    portfolio?.turnPlanCommitment?.sourcePlanId,
  );
  expect(portfolio?.turnPlanExecutionLease?.commitmentId).toBe(
    portfolio?.turnPlanCommitment?.commitmentId,
  );
  const cursor = portfolio.turnPlanCommitment!.cursor;
  const committedNode = cursor
    ? portfolio?.turnPlanCommitment?.phases[cursor.phaseIndex]?.nodes[
        cursor.nodeIndex
      ]
    : undefined;
  expect(committedNode).toBeDefined();
  expect(portfolio.turnPlanExecutionLease!.routeKey).toBe(
    committedNode?.invocation.routeKey,
  );
  return binding;
}
