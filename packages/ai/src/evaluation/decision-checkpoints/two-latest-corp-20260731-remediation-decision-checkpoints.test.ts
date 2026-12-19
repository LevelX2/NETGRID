import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { describe, expect, it } from "vitest";

import earlyDefenseD3Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-723d40-latest-01-early-defense-d3.json";
import sameTurnScoreD34Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-723d40-latest-02-same-turn-score-d34.json";
import sirenEarlyDefenseD3Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-daed3ad-latest-01-early-defense-d3.json";
import startScoreRemoteD19Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-daed3ad-latest-02-start-score-remote-d19.json";
import bindNewRemoteD20Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-daed3ad-latest-02-bind-new-remote-d20.json";
import hardenBoundRemoteD88Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-daed3ad-latest-03-harden-bound-remote-d88.json";
import continueTychoD89Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-daed3ad-latest-03-continue-tycho-d89.json";
import installBeforeOverflowD94Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-daed3ad-latest-04-install-score-before-overflow-d94.json";
import rezHauntingD78Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-daed3ad-latest-05-rez-haunting-d78.json";
import rezDataWallD84Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-daed3ad-latest-06-rez-data-wall-d84.json";
import preserveScoreReserveD52Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-daed3ad-latest-07-preserve-score-reserve-d52.json";
import retainTychoDiscardCfoD97Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-daed3ad-latest-08-retain-tycho-discard-cfo-d97.json";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import {
  applyAction,
  getPlayerView,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { readCorpAgendaInstallRiskProjection } from "../../corp/defense/agenda-install-risk-projection";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";

describe("two latest Corp matches 2026-07-31 remediation checkpoints", () => {
  it.each([
    ["Rent to Own", earlyDefenseD3Json],
    ["Siren Fortress", sirenEarlyDefenseD3Json],
  ])(
    "chooses a productive early defense route over an unbound basic credit for %s",
    (_deck, json) => {
      const result = runAiDecisionCheckpoint(fixture(json));
      expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    },
  );

  it("funds the terminal central reserve before a same-turn score that consumes it", () => {
    // Liche needs 14 credits; 12 credits and three actions can fund it.
    // The rejected extra HQ installation would leave at most 13 credits.
    const checkpoint = fixture(sameTurnScoreD34Json);
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    // The available closeout spends 12 on Consultants before gaining 5.
    // Even its remaining basic-credit click cannot fund the 14-credit Liche.
    const paths = corpSameTurnScoreConversionPaths(result.input);
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths)
      expect(path).toMatchObject({ creditsRequired: 12, clicksRequired: 2 });
    const { root, action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "corp.defend_servers", executor: "corp.economy" },
    );
    const rd = result.input.playerView.servers.find((s) => s.id === "rd")!;
    const protectedIce = rd.ice.filter((c) => c.definitionId === 466);
    expect(protectedIce).toHaveLength(1);
    const ice = protectedIce[0]!;
    expect(ice).toMatchObject({
      rezzed: false,
      effectiveRezCostQuote: { complete: true, finalCredits: 14 },
    });
    expect(result.input.playerView.own).toMatchObject({
      credits: 12,
      clicks: 3,
    });
    expect(action.costs).toEqual([{ credits: 0 }]);
    expect(result.decision?.evidence).toEqual(
      expect.arrayContaining([
        `plan_priority_delegated_from:${root.instanceId}`,
        `plan_assessment_evidence:corp_terminal_central_rez_reserve_required:rd:${ice.instanceId}:gap_2`,
      ]),
    );
    expect(
      result.decision?.decisionDebug?.planFirstDecision?.turnPlanning?.heads,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          moduleId: "corp.score_agenda",
          witnessValid: true,
        }),
      ]),
    );
  });

  it.each([
    [
      "starts a scoring remote or honors terminal central defense",
      startScoreRemoteD19Json,
    ],
    ["binds the created scoring remote", bindNewRemoteD20Json],
  ])("%s", (_label, json) => {
    const result = runAiDecisionCheckpoint(fixture(json));
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    if (json === bindNewRemoteD20Json) {
      const matching = result.input.playerView.own.gripOrHq.filter(
        (c) => c.definitionId === 416,
      );
      expect(matching).toHaveLength(1);
      const agenda = matching[0]!;
      expect(result.decision?.evidence).toContain(
        `plan_assessment_evidence:score_plan_requires_effective_ice_draw:agenda:${agenda.instanceId}:r1:r1`,
      );
      expect(result.decision?.evidence).not.toContain(
        `plan_assessment_evidence:score_plan_requires_effective_ice_draw:agenda:${agenda.instanceId}:r2:r2`,
      );
    }
  });

  it("keeps score material in HQ when the overflow remote has no certified protection", () => {
    const checkpoint = fixture(installBeforeOverflowD94Json);
    const state = checkpoint.engine.testOnlyGameState;
    // Lack of certified protection is the precondition, not an old chosen
    // fort. Remove the actual remote ICE before asking for the hold decision.
    for (const remote of state.corp.servers.filter((s) => s.kind === "remote"))
      for (const id of remote.ice.slice()) {
        removeFromAllZones(state, id);
        state.corp.archives.push(id);
        Object.assign(state.cardInstances[id]!, {
          zone: { side: "corp", zone: "archives" },
          faceup: true,
          rezzed: false,
        });
      }
    checkpoint.engine.stateHash = hashGameState(state);
    checkpoint.expectation = {
      contractKind: "correctness",
      forbiddenActions: getPlayerView(state, "corp")
        .own.gripOrHq.filter((card) => card.type === "agenda")
        .map((card) => ({
          type: "install_card",
          sourceDefinitionId: card.definitionId!,
        })),
      planExecution: {
        acceptablePlanKinds: ["corp.economy", "corp.defend_servers"],
      },
    };
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  });

  it("binds each defense action to the score project revalidated after its Engine transition", () => {
    const checkpoint = fixture(hardenBoundRemoteD88Json);
    const hardening = runAiDecisionCheckpoint(checkpoint);
    expect(hardening.ok, hardening.message).toBe(true);
    // The existing HQ layer remains affordable even after developing the
    // remote. An additional HQ install is legal but would displace that step.
    const hq = hardening.input.playerView.servers.find((s) => s.id === "hq")!;
    const blocker = hq.ice.find((ice) => !ice.rezzed);
    const quote = blocker?.effectiveRezCostQuote;
    if (quote?.complete !== true) throw Error("Missing current HQ rez quote");
    expect(hardening.input.playerView.own.credits).toBeGreaterThanOrEqual(quote.finalCredits);
    expect(hardening.input.legalActions.some((action) =>
      action.payload?.serverId === "hq" && action.payload.placement === "ice",
    )).toBe(true);
    const initial = structuredClone(checkpoint.engine.testOnlyGameState);
    initial.eventLog = structuredClone(checkpoint.engine.eventPrefix);
    const first = applyAction(initial, {
      matchId: initial.matchId,
      side: "corp",
      actionId: hardening.selectedAction!.actionId,
      clientKnownStateVersion: initial.stateVersion,
      idempotencyKey: "score-hardening",
    });
    expect(first.ok).toBe(true);
    if (!first.ok) throw new Error(first.error.message);
    const input = buildAiDecisionInput(first.state, "corp", {
      difficulty: checkpoint.difficulty,
      profileId: checkpoint.profileId,
      decisionId: `continuation:${first.state.stateVersion}`,
      actionNumber: first.state.stateVersion,
      ownDeckSnapshot: checkpoint.deckSnapshot,
      eventTail: first.state.eventLog,
    });
    const updated = input.playerView.servers
      .find((s) => s.id === "hq")!.ice
      .find((ice) => ice.instanceId === blocker!.instanceId)?.effectiveRezCostQuote;
    if (updated?.complete !== true) throw Error("Missing updated HQ rez quote");
    expect(first.state.corp.credits).toBeGreaterThanOrEqual(updated.finalCredits);
    const decision = chooseAiAction(input);
    const selected = input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    )!;
    expect(selected.type).toBe("install_card");
    // Revalidation may move an uninstalled agenda; it must rebind the support
    // parent and route together, never transplant the historical D89 state.
    for (const [current, action, version] of [
      [hardening.decision!, hardening.selectedAction!, initial.stateVersion],
      [decision, selected, first.state.stateVersion],
    ] as const) {
      const currentPlan = current.decisionDebug!.planFirstDecision!;
      const score = currentPlan.portfolio.find(
        (instance) => instance.instanceId === currentPlan.rootPlanInstanceId,
      )!;
      expect(score.moduleId).toBe("corp.score_agenda");
      expect(score.dedupeKey).toMatch(
        new RegExp(`^agenda:[^:]+:${action.payload!.serverId}$`),
      );
      const parent = planInstanceIdForProposal({
        moduleId: "corp.score_agenda",
        dedupeKey: score.dedupeKey,
      });
      expect(current.decisionDebug?.planFirstDecision).toMatchObject({
        rootPlanInstanceId: parent,
        selectedPlan:
          action.payload?.placement === "ice"
            ? {
                moduleId: "corp.defend_servers",
                parentInstanceId: parent,
                parentNeedId: `score-protection:${score.dedupeKey}`,
              }
            : { moduleId: "corp.score_agenda", instanceId: parent },
        route: {
          actionId: action.actionId,
          stateVersion: version,
        },
      });
    }
    const second = applyAction(first.state, {
      matchId: first.state.matchId,
      side: "corp",
      actionId: selected.actionId,
      clientKnownStateVersion: first.state.stateVersion,
      idempotencyKey: "score-continuation",
    });
    expect(second.ok).toBe(true);
    if (!second.ok) throw new Error(second.error.message);
    const replay = replayEvents(
      initial,
      second.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashGameState(replay.state)).toBe(hashGameState(second.state));
  });

  it.each([0, 1])(
    "binds the certified D89 scoring action to its current agenda and fort with %s extra credits",
    (extraCredit) => {
      const checkpoint = fixture(continueTychoD89Json);
      const state = checkpoint.engine.testOnlyGameState;
      state.corp.credits += extraCredit;
      checkpoint.engine.stateHash = hashGameState(state);
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.expectation = {
        acceptableActions: [{ type: "install_card" }],
        planExecution: {
          acceptablePlanKinds: ["corp.score_agenda"],
          acceptableCapabilities: ["install_score_agenda"],
        },
      };
      const result = runAiDecisionCheckpoint(checkpoint);
      expect(result.ok, result.message).toBe(true);
      const action = result.selectedAction!,
        pf = result.decision!.decisionDebug!.planFirstDecision!;
      const source = result.input.playerView.own.gripOrHq.find(
        (c) => c.instanceId === action.source,
      )!;
      expect(source.type).toBe("agenda");
      const quote = readCorpAgendaInstallRiskProjection(result.input, action);
      expect(quote).toMatchObject({
        complete: true,
        agendaCardId: action.source,
        targetServerId: action.payload!.serverId,
        stateVersion: state.stateVersion,
      });
      expect(pf.selectedPlan).toMatchObject({
        instanceId: pf.rootPlanInstanceId,
        dedupeKey: `agenda:${action.source}:${action.payload!.serverId}`,
      });
      expect(pf.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: state.stateVersion,
        planInstanceId: pf.rootPlanInstanceId,
      });
      const installed = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      if (!installed.ok) throw Error(installed.error.message);
      expect(
        installed.state.corp.servers.find(
          (s) => s.id === action.payload!.serverId,
        )!.root,
      ).toContain(action.source);
    },
  );

  it.each([
    ["rezzes the materially taxing Haunting Inquisition", rezHauntingD78Json],
    ["rezzes the exact affordable Data Wall", rezDataWallD84Json],
  ])("%s", (_label, json) => {
    const result = runAiDecisionCheckpoint(fixture(json));
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  });

  it("does not spend the score reserve on a pure Washington Grid overflow conversion", () => {
    const result = runAiDecisionCheckpoint(
      fixture(preserveScoreReserveD52Json),
    );
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  });

  it("retains Tycho while discarding redundant CFO material", () => {
    const result = runAiDecisionCheckpoint(
      fixture(retainTychoDiscardCfoD97Json),
    );
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return structuredClone(value) as AiDecisionCheckpointV1;
}
