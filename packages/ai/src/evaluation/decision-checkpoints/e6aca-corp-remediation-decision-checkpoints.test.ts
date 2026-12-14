import { isRemoteServerId } from "@netgrid/shared";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import {
  applyAction,
  getLegalActions,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { describe, expect, it } from "vitest";

import rezFreeEtrDecoyJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e6aca-01-rez-free-etr-decoy-d70.json";
import continueZurichScoreJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e6aca-02-continue-zurich-score-d84.json";
import rezFreeEtrAgendaJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e6aca-03-rez-free-etr-agenda-d89.json";
import activateBbsEconomyJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e6aca-04-activate-bbs-economy-d102.json";
import preserveAccountsThresholdJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e6aca-05-preserve-accounts-threshold-d120.json";
import bindVaporDecoyRouteJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e6aca-06-bind-vapor-decoy-route-d66.json";
import preserveVeniceTargetJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e6aca-07-preserve-venice-target-d103.json";
import avoidUnfundedRdOverstackJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e6aca-08-avoid-unfunded-rd-overstack-d110.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { corpSpendConsumesKnownCentralRezReserve } from "../../corp/defense/corp-defense-domain-signals";

describe("e6aca Corp remediation decision checkpoints", () => {
  it("keeps an unfunded fort's uncertified joint variable rez distinct from its source-only control", () => {
    const state = structuredClone(
      avoidUnfundedRdOverstackJson.engine.testOnlyGameState,
    ) as unknown as AiDecisionCheckpointV1["engine"]["testOnlyGameState"];
    state.corp.credits = 20;
    const action = fifthRdOffer(state);
    expect(action.payload).toHaveProperty(
      "postInstallRezQuoteDomain",
      "joint_rez_composition",
    );
    expect(
      JSON.parse(String(action.payload?.postInstallSourceRezBranchesQuoteJson)),
    ).toMatchObject({ complete: false, reason: "other_ice_unrezzed" });
    expect(
      JSON.parse(String(action.payload?.postInstallFortRunQuoteJson)),
    ).toMatchObject({
      complete: false,
      reason: "variable_rez_choice_required",
    });
  });
  it.each([
    [
      "rejects declining a free effective ETR in the decoy remote",
      rezFreeEtrDecoyJson,
    ],
    [
      "rejects declining a free effective ETR over the agenda",
      rezFreeEtrAgendaJson,
    ],
    [
      "prices an unfunded fifth R&D layer against its opportunity cost",
      avoidUnfundedRdOverstackJson,
    ],
    [
      "draws for missing concrete R&D defense before playing Accounts Receivable",
      preserveAccountsThresholdJson,
    ],
    [
      "does not extend the unprotected Zurich score line",
      continueZurichScoreJson,
    ],
    [
      "does not drift away from the bound Venice score remote",
      preserveVeniceTargetJson,
    ],
    [
      "keeps urgent R&D drawing independent of lower-priority score support and source-bound BBS economy",
      activateBbsEconomyJson,
    ],
  ])("passes the corrected Corp behavior: %s", (_label, json) => {
    const checkpoint = structuredClone(
      json,
    ) as unknown as AiDecisionCheckpointV1;
    const freeEtr =
      json === rezFreeEtrDecoyJson || json === rezFreeEtrAgendaJson;
    if (json === preserveVeniceTargetJson) {
      const state = checkpoint.engine.testOnlyGameState;
      const bbsForts = state.corp.servers.filter((s) =>
        s.root.some((id) => state.cardInstances[id]?.definitionId === 521),
      );
      expect(bbsForts).toHaveLength(2);
      const protectedFort = bbsForts.find((s) => s.ice.length > 0)!;
      const exposedFort = bbsForts.find((s) => s.ice.length === 0)!;
      // Bind both Fort roles to the actual position before checking the forbidden placement.
      expect(checkpoint.expectation.acceptableActions).toContainEqual({
        type: "install_card",
        targetServerId: protectedFort.id,
      });
      expect(checkpoint.expectation.forbiddenActions).toContainEqual({
        type: "install_card",
        sourceDefinitionId: 456,
        targetServerId: exposedFort.id,
      });
    }
    if (json === avoidUnfundedRdOverstackJson)
      fifthRdOffer(checkpoint.engine.testOnlyGameState);
    if (json === activateBbsEconomyJson) {
      // The old selected BBS sequence borrowed a remote_1 score-draw quote
      // for the independent urgent R&D draw. That replaced its P2 priority
      // with the unrelated score-support priority and postponed protection
      // against the visible six-point Runner. BBS remains an admitted head
      // under its own source-bound owner; it must not suppress this P2 need.
      checkpoint.expectation = {
        acceptableActions: [{ type: "draw_card" }],
        planExecution: {
          acceptablePlanKinds: ["corp.defend_servers"],
          acceptableCapabilities: ["allocate_server_defense"],
        },
      };
    }
    const result = runAiDecisionCheckpoint(checkpoint);
    if (json === continueZurichScoreJson) {
      const projects = residentPlanPortfolioSnapshot(result.input)!
        .instances.filter((p) => p.moduleId === "corp.score_agenda")
        .map(
          (p) =>
            (
              p.moduleState as {
                signal: {
                  agendaDefinitionId?: number;
                  feasible: boolean;
                  routeAssessment?: string;
                };
              }
            ).signal,
        );
      expect(projects).toContainEqual(
        expect.objectContaining({
          agendaDefinitionId: 66,
          feasible: false,
          routeAssessment: "corp_score_protection_required",
        }),
      );
    }

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    if (freeEtr) {
      const view = result.input.playerView;
      const run = view.run!;
      const server = view.servers.find((s) => s.id === run.attackedServerId)!;
      expect(server.root.map((c) => c.definitionId)).toContain(
        json === rezFreeEtrDecoyJson ? 559 : 66,
      );
      if (run.position?.kind !== "ice") throw Error("Expected an ICE approach");
      const ice = server.ice[run.position.iceIndex]!;
      expect(result.selectedAction).toMatchObject({
        type: "rez_ice",
        source: ice.instanceId,
        costs: [{ credits: 0 }],
      });
    }
    if (json === activateBbsEconomyJson) {
      const { plan, root, executor, action, portfolio } =
        expectCurrentPlanBinding(result.input, result.decision!, {
          root: "corp.defend_servers",
        });
      expect(executor.instanceId).toBe(root.instanceId);
      expect(plan.selectedPlan).toMatchObject({
        moduleId: root.moduleId,
        instanceId: root.instanceId,
      });
      expect(action).toMatchObject({
        type: "draw_card",
        source: "basic_action",
        costs: [{ clicks: 1 }],
      });
      expect(plan?.priority?.effectiveClass).toBe("P2");
      expect(plan?.assessmentEvidenceCodes).toContain(
        "corp_missing_concrete_defense_draw:rd",
      );
      const protectedBbs = result.input.playerView.servers.filter(
        (s) => s.ice.length > 0 && s.root.some((c) => c.definitionId === 521),
      );
      expect(protectedBbs).toHaveLength(1);
      const fort = protectedBbs[0]!;
      const bbs = fort.root.find((c) => c.definitionId === 521)!;
      const rez = result.input.legalActions.find(
        (a) =>
          a.type === "rez_card" &&
          a.source === bbs.instanceId &&
          a.payload?.serverId === fort.id,
      )!;
      expect(rez.costs).toEqual([{ credits: 0 }]);
      const economy = portfolio.instances.find(
        (p) =>
          p.moduleId === "corp.economy" &&
          p.target?.kind === "card" &&
          p.target.id === bbs.instanceId,
      )!;
      expect(economy.moduleState).toMatchObject({
        signal: { kind: "develop_campaign", actionIds: [rez.actionId] },
      });
      const bbsRoot = economy.instanceId;
      expect(plan?.turnPlanning?.heads).toContainEqual(
        expect.objectContaining({
          moduleId: "corp.economy",
          rootPlanInstanceId: bbsRoot,
          executorPlanInstanceId: bbsRoot,
          actionId: rez.actionId,
          witnessValid: true,
        }),
      );
    }
  });

  it("preserves the reachable seven-credit R&D rez before installing HQ support", () => {
    const checkpoint = mutateFixture(bindVaporDecoyRouteJson, (fixture) => {
      const decoys = fixture.engine.testOnlyGameState.corp.servers.filter(
        (s) =>
          isRemoteServerId(s.id) && s.ice.length === 2 && s.root.length === 0,
      );
      expect(decoys).toHaveLength(1);
      // The captured decoy head spends a funding click without adding liquid
      // credits. The current immediate operation funds the reserve first.
      fixture.expectation = {
        ...fixture.expectation,
        acceptableActions: [
          { type: "play_operation", sourceDefinitionId: 502 },
        ],
        planExecution: {
          acceptablePlanKinds: ["corp.economy"],
          acceptableCapabilities: ["develop_or_convert_corp_economy"],
          requiredAssessmentEvidence: [
            "corp_engine_certified_immediate_operation_conversion:502",
          ],
        },
      };
    });
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, result.message).toBe(true);
    const rd = result.input.playerView.servers.find(
      (server) => server.id === "rd",
    )!;
    expect(
      rd.ice.find((ice) => ice.definitionId === 443)?.effectiveRezCostQuote,
    ).toMatchObject({ complete: true, finalCredits: 7 });
    expect(result.input.playerView.own).toMatchObject({
      credits: 4,
      clicks: 3,
    });
    // The reserve guard budgets guaranteed basic-credit actions: 4+3 reaches
    // seven; spending an install click reduces that bound to 4+(3-1).
    expect(
      corpSpendConsumesKnownCentralRezReserve(result.input, undefined, 4, 2),
    ).toBe(true);
    const { action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "corp.economy" },
    );
    expect(action).toMatchObject({
      type: "play_operation",
      costs: [{ clicks: 1, credits: 0 }],
      payload: { gainCreditsAmount: 3 },
    });
    const initial = checkpoint.engine.testOnlyGameState;
    const funded = applyAction(initial, {
      matchId: initial.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: initial.stateVersion,
    });
    expect(funded.ok).toBe(true);
    if (!funded.ok) throw new Error(funded.error.message);
    expect(funded.state.corp).toMatchObject({ credits: 7, clicks: 2 });
    expect(funded.state.corp.archives).toContain(action.source);

    // Controlled native continuation: HQ support can now spend its click
    // without borrowing the seven credits required by the installed R&D ICE.
    const support = getLegalActions(funded.state, "corp").find(
      (candidate) =>
        candidate.type === "install_card" &&
        funded.state.cardInstances[candidate.source]?.definitionId === 578 &&
        candidate.payload?.serverId === "hq",
    );
    expect(support).toBeDefined();
    if (!support) throw new Error("Missing HQ support after native funding");
    const installed = applyAction(funded.state, {
      matchId: funded.state.matchId,
      side: "corp",
      actionId: support.actionId,
      clientKnownStateVersion: funded.state.stateVersion,
    });
    expect(installed.ok).toBe(true);
    if (!installed.ok) throw new Error(installed.error.message);
    expect(installed.state.corp).toMatchObject({ credits: 7, clicks: 1 });
    const replay = replayEvents(
      initial,
      installed.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashGameState(replay.state)).toBe(hashGameState(installed.state));
  });

  it("still puts Red Herrings on pressured HQ when the seven-credit rez stays reachable", () => {
    const checkpoint = mutateFixture(bindVaporDecoyRouteJson, (fixture) => {
      fixture.engine.testOnlyGameState.corp.credits = 7;
      fixture.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            sourceDefinitionId: 578,
            targetServerId: "hq",
          },
        ],
        planExecution: {
          acceptablePlanKinds: ["corp.defend_servers"],
          acceptableCapabilities: ["allocate_server_defense"],
        },
      };
    });
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, result.message).toBe(true);
    expect(
      corpSpendConsumesKnownCentralRezReserve(result.input, undefined, 7, 2),
    ).toBe(false);
    expect(
      result.decision?.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
  });

  it("still permits a funded fifth R&D layer", () => {
    const checkpoint = mutateFixture(
      avoidUnfundedRdOverstackJson,
      (fixture) => {
        fixture.engine.testOnlyGameState.corp.credits = 20;
        // This positive source-rez control begins after the existing four
        // layers are rezzed; their unknown joint composition is a separate case.
        for (const id of fixture.engine.testOnlyGameState.corp.servers.find(
          (server) => server.id === "rd",
        )!.ice) {
          fixture.engine.testOnlyGameState.cardInstances[id]!.rezzed = true;
          fixture.engine.testOnlyGameState.cardInstances[id]!.faceup = true;
        }
        fixture.expectation = {
          acceptableActions: [
            {
              actionId: fifthRdOffer(fixture.engine.testOnlyGameState).actionId,
            },
          ],
        };
      },
    );

    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, result.message).toBe(true);
    const before = checkpoint.engine.testOnlyGameState;
    const action = result.selectedAction!;
    const installed = applyAction(before, {
      matchId: before.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: before.stateVersion,
    });
    if (!installed.ok) throw Error(installed.error.message);
    const rd = installed.state.corp.servers.find((s) => s.id === "rd")!;
    expect(rd.ice).toHaveLength(5);
    expect(rd.ice).toContain(action.source);
    expect(installed.state.corp.credits).toBe(16);
    expect(installed.state.corp.clicks).toBe(before.corp.clicks - 1);
  });

  it("draws for missing concrete R&D defense before an unfunded third layer", () => {
    const checkpoint = mutateFixture(
      avoidUnfundedRdOverstackJson,
      (fixture) => {
        const state = fixture.engine.testOnlyGameState;
        const rd = state.corp.servers.find((server) => server.id === "rd");
        if (!rd) throw new Error("Missing R&D server");
        const movedIce = rd.ice.slice(2);
        for (const cardId of movedIce) {
          removeFromAllZones(state, cardId);
          state.corp.archives.push(cardId);
          state.cardInstances[cardId] = {
            ...state.cardInstances[cardId]!,
            zone: { side: "corp", zone: "archives" },
            faceup: true,
            rezzed: false,
          };
        }
        fixture.expectation = {
          acceptableActions: [{ type: "draw_card" }],
          planExecution: {
            acceptablePlanKinds: ["corp.defend_servers"],
            acceptableCapabilities: ["allocate_server_defense"],
            requiredAssessmentEvidence: [
              "corp_missing_concrete_defense_draw:rd",
            ],
          },
        };
      },
    );

    expectCheckpointToPass(checkpoint);
  });
});

function fifthRdOffer(
  state: AiDecisionCheckpointV1["engine"]["testOnlyGameState"],
) {
  expect(state.corp.servers.find((s) => s.id === "rd")?.ice).toHaveLength(4);
  const offers = getLegalActions(state, "corp").filter(
    (a) =>
      a.type === "install_card" &&
      a.payload?.placement === "ice" &&
      a.payload.serverId === "rd" &&
      state.cardInstances[a.source]?.definitionId === 71,
  );
  expect(offers).toHaveLength(1);
  const offer = offers[0]!;
  expect(offer).toMatchObject({
    costs: [{ clicks: 1, credits: 4 }],
    payload: { postInstallRezQuoteCostKind: "variable" },
  });
  return offer;
}

function mutateFixture(
  value: unknown,
  mutation: (fixture: AiDecisionCheckpointV1) => void,
): AiDecisionCheckpointV1 {
  const fixture = structuredClone(value) as unknown as AiDecisionCheckpointV1;
  mutation(fixture);
  fixture.source.kind = "synthetic_companion";
  fixture.engine.stateHash = hashGameState(fixture.engine.testOnlyGameState);
  return fixture;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1): void {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
}
