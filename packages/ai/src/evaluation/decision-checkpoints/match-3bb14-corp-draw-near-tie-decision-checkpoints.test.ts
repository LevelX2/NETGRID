import { aiVariationKey } from "@netgrid/shared";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { applyAction, getLegalActions, hashGameState } from "@netgrid/engine";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";

import defensiveDrawD9Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-3bb14-03-defensive-draw-d9.json";
import defensiveDrawD10Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-3bb14-04-defensive-draw-d10.json";
import defensiveDrawD11Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-3bb14-05-defensive-draw-d11.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match 3bb14 Corp draw near-tie decision checkpoints", () => {
  it.each([
    [
      "uses a current stopping ICE to establish missing R&D coverage at D9",
      defensiveDrawD9Json,
    ],
    [
      "uses the available ICE to establish missing R&D coverage at D10",
      defensiveDrawD10Json,
    ],
    [
      "uses the last click for missing R&D coverage at D11",
      defensiveDrawD11Json,
    ],
  ])("%s", (_label, json) => {
    expectFirstRdLayer(fixture(json));
  });

  it("uses the productive R&D install when HQ is already full", () => {
    const checkpoint = fixture(defensiveDrawD9Json);
    checkpoint.engine.testOnlyGameState.corp.maxHandSize =
      checkpoint.engine.testOnlyGameState.corp.hq.length;
    checkpoint.engine.stateHash = hashGameState(
      checkpoint.engine.testOnlyGameState,
    );
    expectFirstRdLayer(checkpoint);
  });

  it("does not claim access prevention from Shock.r alone on empty R&D", () => {
    const checkpoint = structuredClone(
      defensiveDrawD9Json,
    ) as unknown as AiDecisionCheckpointV1;
    checkpoint.expectation = {
      acceptableActions: [{ type: "draw_card" }],
      forbiddenActions: [{ type: "install_card", targetServerId: "rd" }],
      planExecution: {
        acceptablePlanKinds: ["corp.defend_servers"],
        acceptableCapabilities: ["develop_score_protection"],
      },
    };
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, result.message).toBe(true);
    const { root, executor, plan, action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "corp.score_agenda", executor: "corp.defend_servers" },
    );
    const project = (root.moduleState as ScoreState).signal;
    const kali = result.input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 429,
    )!;
    expect(project).toMatchObject({
      agendaInstanceId: kali.instanceId,
      serverId: "new_remote",
      protectionNeed: { targetServerId: "new_remote" },
    });
    expect(root.openNeedIds).toContain(project.protectionNeed!.needId);
    expect(executor.parentNeedId).toBe(project.protectionNeed!.needId);
    expect(plan.selectedStep?.needId).toBe(project.protectionNeed!.needId);
    expect(plan.assessmentEvidenceCodes).toContain(
      `score_plan_requires_effective_ice_draw:${project.projectId}:${project.serverId}`,
    );
    expect(action).toMatchObject({
      type: "draw_card",
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
    expect(
      result.input.playerView.servers.find((s) => s.id === "rd")!.ice,
    ).toHaveLength(0);
    expect(result.input.legalActions).toContainEqual(
      expect.objectContaining({
        type: "install_card",
        source: hqCopy(checkpoint, 480),
        payload: expect.objectContaining({ serverId: "rd", placement: "ice" }),
      }),
    );
  });

  it("uses last-click liquidity instead of overflowing HQ", () => {
    const checkpoint = structuredClone(
      defensiveDrawD11Json,
    ) as unknown as AiDecisionCheckpointV1;
    checkpoint.engine.testOnlyGameState.corp.maxHandSize = 4;
    checkpoint.engine.stateHash = hashGameState(
      checkpoint.engine.testOnlyGameState,
    );
    checkpoint.expectation = {
      acceptableActions: [
        {
          type: "gain_credit",
        },
      ],
      forbiddenActions: [{ type: "draw_card" }],
      planExecution: {
        acceptablePlanKinds: ["corp.economy"],
        acceptableCapabilities: ["develop_or_convert_corp_economy"],
        requiredAssessmentEvidence: [
          "corp_last_click_score_install_deferred:new_remote",
        ],
      },
    };

    const result = runAiDecisionCheckpoint(checkpoint);

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  });

  it("does not install unfunded expensive ICE and funds the exact R&D defense route", () => {
    const checkpoint = fixture(defensiveDrawD9Json);
    const state = checkpoint.engine.testOnlyGameState;
    const expensive = hqCopy(checkpoint, 449);
    state.cardInstances[expensive]!.definitionId = 475;
    const offer = getLegalActions(state, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.source === expensive &&
        a.payload?.serverId === "rd",
    )!;
    expect(offer).toMatchObject({
      costs: [{ clicks: 1 }],
      payload: {
        placement: "ice",
        postInstallRezQuoteCardId: expensive,
        postInstallRezQuoteFinalCredits: 8,
      },
    });
    expect(state.corp.credits).toBe(6);
    checkpoint.engine.stateHash = hashGameState(
      checkpoint.engine.testOnlyGameState,
    );
    checkpoint.expectation = {
      acceptableActions: [{ type: "gain_credit" }],
      forbiddenActions: [{ type: "install_card" }],
      planExecution: {
        acceptablePlanKinds: ["corp.economy"],
        acceptableCapabilities: ["develop_or_convert_corp_economy"],
        requiredAssessmentEvidence: [
          `corp_defense_exact_route_funding_required:rd:${offer.actionId}`,
        ],
      },
    };

    const result = runAiDecisionCheckpoint(checkpoint);

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const { root, executor, plan, action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "corp.defend_servers", executor: "corp.economy" },
    );
    const need = executor.parentNeedId;
    expect(need).toBeDefined();
    expect(root.openNeedIds).toContain(need);
    expect(root.moduleState).toMatchObject({
      signals: expect.arrayContaining([
        expect.objectContaining({
          defenseId: need,
          phase: "install_ice",
          serverId: "rd",
          actionIds: [offer.actionId],
          sourceDefinitionIds: [475],
        }),
      ]),
    });
    expect(plan.selectedStep?.needId).toBe(need);
    expect(executor).toMatchObject({
      parentInstanceId: root.instanceId,
      moduleState: {
        signal: {
          kind: "parent_funding",
          gap: 2,
          parentPlanInstanceId: root.instanceId,
          parentNeedId: need,
          incrementalDefenseReserve: {
            targetCredits: 8,
            serverId: "rd",
            iceInstanceId: expensive,
          },
          fundingRouteAssessment: {
            headActionId: action.actionId,
            fundingProgress: { targetCredits: 8, projectedCredits: 8 },
          },
        },
      },
    });
    expect(action).toMatchObject({
      type: "gain_credit",
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
    expect(result.decision?.evidence).toContain(
      `plan_priority_delegated_from:${root.instanceId}`,
    );
  });

  it("does not revive the old seeded action near-tie after every defense need is covered", () => {
    const checkpoint = runAiDecisionCheckpoint(fixture(defensiveDrawD9Json));
    expect(checkpoint.ok, `${checkpoint.code}: ${checkpoint.message}`).toBe(
      true,
    );
    const input = structuredClone(checkpoint.input);
    const hq = input.playerView.servers.find((server) => server.id === "hq");
    const rd = input.playerView.servers.find((server) => server.id === "rd");
    const existingCentralIce = hq?.ice[0];
    if (!rd || !existingCentralIce) {
      throw new Error("Missing captured central test context");
    }
    rd.ice = [
      {
        ...structuredClone(existingCentralIce),
        instanceId: "controlled-rd-ice",
      },
    ];
    const basicEconomyActions = input.legalActions.filter(
      (action) => action.type === "gain_credit" || action.type === "draw_card",
    );
    input.legalActions = basicEconomyActions;
    input.playerView.legalActions = basicEconomyActions;
    input.decisionId = "controlled-corp-basic-economy-near-tie";

    const decisions = Array.from({ length: 32 }, (_, index) =>
      chooseAiAction(
        {
          ...structuredClone(input),
          variationKey: aiVariationKey(`controlled-seed-${index}`),
        },
        { persistTacticalPlanMemory: false },
      ),
    );
    const selected = new Set(decisions.map((decision) => decision.actionId));

    expect(selected.size).toBe(1);
    expect(basicEconomyActions.map((a) => a.type).sort()).toEqual([
      "draw_card",
      "gain_credit",
    ]);
    const selectedAction = basicEconomyActions.find(
      (a) => a.actionId === decisions[0]!.actionId,
    );
    expect(selectedAction).toMatchObject({
      source: "basic_action",
      costs: [{ clicks: 1 }],
      expiresAtStateVersion: input.playerView.stateVersion,
    });
    expect(
      decisions.every(
        (decision) =>
          (decision.decisionDebug?.planKind === "corp.economy" ||
            decision.decisionDebug?.planKind ===
              "corp.hand_and_agenda_management") &&
          !decision.decisionDebug?.scoreBreakdown?.some(
            (component) => component.key === "corp_seeded_near_tie_variation",
          ),
      ),
    ).toBe(true);
  });
});

function hqCopy(checkpoint: AiDecisionCheckpointV1, definitionId: number) {
  const state = checkpoint.engine.testOnlyGameState;
  const copies = state.corp.hq.filter(
    (id) => state.cardInstances[id]?.definitionId === definitionId,
  );
  expect(copies).toHaveLength(1);
  return copies[0]!;
}

function expectFirstRdLayer(checkpoint: AiDecisionCheckpointV1) {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, result.message).toBe(true);
  const { root, executor, action } = expectCurrentPlanBinding(
    result.input,
    result.decision!,
    { root: "corp.defend_servers" },
  );
  expect(executor.instanceId).toBe(root.instanceId);
  const state = structuredClone(checkpoint.engine.testOnlyGameState);
  state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
  expect(state.corp.servers.find((s) => s.id === "rd")!.ice).toHaveLength(0);
  const ice = hqCopy(checkpoint, 449);
  expect(action).toMatchObject({
    type: "install_card",
    source: ice,
    costs: [{ clicks: 1 }],
    payload: {
      serverId: "rd",
      placement: "ice",
      postInstallRezQuoteCardId: ice,
      postInstallRezQuoteFinalCredits: 1,
    },
  });
  const after = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!after.ok) throw Error(after.error.message);
  expect(after.state.corp.servers.find((s) => s.id === "rd")!.ice).toEqual([
    ice,
  ]);
  expect(after.state.corp.credits).toBe(state.corp.credits);
  expect(after.state.corp.clicks).toBe(state.corp.clicks - 1);
}

function fixture(value: unknown): AiDecisionCheckpointV1 {
  const checkpoint = structuredClone(
    value,
  ) as unknown as AiDecisionCheckpointV1;
  // Current positive control: Shock.r's next-encounter lock cannot protect
  // an empty server. Give this installation test a canonical stopping ICE.
  checkpoint.engine.testOnlyGameState.cardInstances[
    hqCopy(checkpoint, 480)
  ]!.definitionId = 449;
  const state = checkpoint.engine.testOnlyGameState;
  const agendas = state.corp.hq.filter(
    (id) =>
      planningCardFactsByDefinitionId(state.cardInstances[id]!.definitionId)
        ?.type === "agenda",
  );
  state.corp.hq = state.corp.hq.filter((id) => !agendas.includes(id));
  state.corp.rd.push(...agendas);
  for (const id of agendas)
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  checkpoint.engine.stateHash = hashGameState(state);
  checkpoint.source.kind = "synthetic_companion";
  for (const action of checkpoint.expectation.acceptableActions ?? []) {
    if (action.sourceDefinitionId === 480) action.sourceDefinitionId = 449;
  }
  return checkpoint;
}
