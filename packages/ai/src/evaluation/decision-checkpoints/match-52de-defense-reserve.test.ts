import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { LegalAction } from "@netgrid/shared";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import {
  assessCorpRezOpportunityCost,
  corpFundedCentralProtectionReserve,
  corpServerProtectionClaims,
  reserveForRunCount,
} from "../../corp/defense/corp-server-protection-reserve";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { projectExactCorpIceRezRoute } from "../../runtime/corp-exact-ice-rez-route";
import { buildAiDecisionInputDto } from "../../input-dto";
import { assessCorpExactIceRezAgainstScoreReserves } from "../../corp/defense/corp-defense-score-reserve";
import { isValidDefenseSignal } from "../../corp/defense/defense-validation";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";

function currentRoute(input: AiDecisionInputWithDeckCapabilities) {
  const source = input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!;
  const candidate = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: input.playerView.stateVersion,
    projectionMode: "basic_semantics",
    visibleSourceDefinitionsByInstanceId: {
      [source.instanceId]: source.definitionId!,
    },
  }).find((c) => c.actionType === "rez_ice")!;
  return projectExactCorpIceRezRoute({
    input,
    candidate,
    sourceCard: source,
    targetServerId: "rd",
  })!;
}

function capture() {
  const captured = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-52de-d7-defense-replay.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  // Author the known board under current rules, then enter the actual basic
  // R&D run. The old capture's HQ post-rez quote was incomplete merely because
  // another server was being attacked; it cannot certify a reserve today.
  const blueprint = structuredClone(captured.input);
  delete blueprint.playerView.run;
  delete blueprint.playerView.pendingChoice;
  delete blueprint.planningStateIdentity;
  blueprint.playerView.phase = "corp_action_phase";
  blueprint.playerView.timingPoint = "corp_action.main";
  blueprint.playerView.activeSide = "corp";
  blueprint.playerView.own.clicks = 0;
  blueprint.legalActions = [];
  blueprint.playerView.legalActions = [];
  let { state } = corpVisibleBoardCompanion(blueprint, {
    missingVisibility: "standard_installation",
  });
  for (const [side, predicate] of [
    ["corp", (a: LegalAction) => a.type === "end_turn"],
    [
      "runner",
      (a: LegalAction) =>
        a.type === "start_run" && a.payload?.serverId === "rd",
    ],
  ] as const) {
    const action = getLegalActions(state, side).find(predicate);
    if (!action)
      throw Error(`Missing native cross-server control action: ${side}`);
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    state = result.state;
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  }
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: captured.input.difficulty,
    profileId: captured.input.profileId,
    ownDeckSnapshot: captured.input.ownDeckSnapshot!,
  });
  expect(input.playerView.own.credits).toBe(
    captured.input.playerView.own.credits,
  );
  expect(input.playerView.opponent.credits).toBe(
    captured.input.playerView.opponent.credits,
  );
  expect(input.playerView.opponent.clicks).toBe(
    captured.input.playerView.opponent.clicks,
  );
  expect(
    input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!
      .effectivePostRezRunQuote,
  ).toMatchObject({
    complete: true,
    expiresAtStateVersion: state.stateVersion,
  });
  return {
    ...captured,
    state,
    input,
    runtime: { schemaVersion: "ai-runtime-checkpoint-v1" as const },
  };
}

function decide(
  runnerClicks?: number,
  credits?: number,
  runnerPoints?: number,
  bonusRun?: "after_run" | "after_successful_run",
) {
  const replay = capture();
  const input = replay.input;
  // Overrides below are public policy component controls. The default case
  // alone is executed as a native suffix from replay.state.
  if (runnerClicks !== undefined)
    input.playerView.opponent.clicks = runnerClicks;
  if (credits !== undefined) input.playerView.own.credits = credits;
  if (runnerPoints !== undefined)
    input.playerView.opponent.agendaPoints = runnerPoints;
  if (bonusRun) input.playerView.run!.followupRunOpportunity = bonusRun;
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    replay.runtime,
  );
  return { state: replay.state, input, decision: chooseAiAction(input) };
}

describe("match 52de cross-server defense reserve", () => {
  beforeEach(() => resetResidentPlanPortfolioMemory());

  it("authors the current side-safe board with the captured known HQ exposure", () => {
    const replay = capture();
    assertReplayFacts(replay.validation);
    expect(
      replay.input.playerView.own.gripOrHq.filter((c) => c.type === "agenda"),
    ).toHaveLength(2);
    expect(replay.input.playerView.opponent).not.toHaveProperty("gripOrHq");
  });

  it("preserves the funded HQ stop instead of exhausting credits on R&D in the current native control", () => {
    const { state, input, decision } = decide();
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
    ).toBe("decline_rez");
    expect(decision.reasonCode).toBe("plan_first.corp.defend_servers");
    expect(decision.fallbackUsed).toBe(false);
    expectCurrentPlanBinding(input, decision, {
      root: "corp.defend_servers",
      executor: "corp.defend_servers",
    });
    if (!decision.actionId)
      throw Error("Current native Defense action missing");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(result.state.corp.credits).toBe(state.corp.credits);
    expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      state,
      result.state.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(result.state));
  });

  it("defends the current R&D run when no click remains for a later HQ run", () => {
    const { input, decision } = decide(0);
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
    ).toBe("rez_ice");
    expect(decision.reasonCode).toBe("plan_first.corp.defend_servers");
  });

  it("does not withhold a useful rez when both servers are funded", () => {
    const { input, decision } = decide(3, 7);
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
    ).toBe("rez_ice");
  });

  it("prioritizes the current potentially winning access over a later HQ threat", () => {
    const { input, decision } = decide(3, 5, 6);
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
    ).toBe("rez_ice");
  });

  it("binds the reserve to the historical HQ stop and reports both alternatives", () => {
    const { input } = capture();
    const source = input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!;
    const candidate = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: input.playerView.stateVersion,
      projectionMode: "basic_semantics",
      visibleSourceDefinitionsByInstanceId: {
        [source.instanceId]: source.definitionId!,
      },
    }).find((c) => c.actionType === "rez_ice")!;
    const route = projectExactCorpIceRezRoute({
      input,
      candidate,
      sourceCard: input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!,
      targetServerId: "rd",
    })!;
    const assessment = assessCorpRezOpportunityCost(input, route, 0);
    expect(assessment).toMatchObject({
      preservesReserve: false,
      requiredCredits: 2,
      reason: "funded_alternative_protection",
      claims: [{ serverId: "hq", credits: 2 }],
    });
    expect(assessment.claims[0]!.expectedPoints).toBeCloseTo(4 / 3);
    expect(assessment.claims[0]!.iceIds).toEqual([
      input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!.instanceId,
    ]);
  });

  it("does not claim protection from a stale rez quote", () => {
    const { input } = capture();
    input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!
      .effectiveRezCostQuote!.expiresAtStateVersion--;
    const result = corpServerProtectionClaims(input);
    expect(result.claims.some((c) => c.serverId === "hq")).toBe(false);
    expect(result.unknownServerIds).toContain("hq");
  });

  it("keeps HQ protection with zero clicks and an unconditional public bonus run", () => {
    const { input, decision } = decide(0, 5, 0, "after_run");
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
    ).toBe("decline_rez");
  });

  it("stops the current run and thereby prevents a success-dependent bonus run", () => {
    const { input, decision } = decide(0, 5, 0, "after_successful_run");
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
    ).toBe("rez_ice");
  });

  it("shares cash across alternative targets, but funds sequential distinct rezzes", () => {
    const { input } = capture();
    const claims = corpServerProtectionClaims(input).claims;
    expect(claims.map(({ serverId, credits }) => ({ serverId, credits }))
      .sort((a, b) => a.serverId.localeCompare(b.serverId))).toEqual([
      { serverId: "hq", credits: 2 },
      { serverId: "rd", credits: 5 },
    ]);
    expect(reserveForRunCount(claims, 1)).toBe(5);
    expect(reserveForRunCount(claims, 2)).toBe(7);
    expect(reserveForRunCount(claims, 0)).toBe(0);
  });

  it("retains an independent current stop without inventing an unknown central reserve", () => {
    const { input } = capture();
    delete input.ownDeckSnapshot;
    input.playerView.servers.find((s) => s.id === "hq")!.ice = [];
    expect(
      assessCorpRezOpportunityCost(input, currentRoute(input), 0),
    ).toMatchObject({
      preservesReserve: true,
      requiredCredits: 0,
      reason: "no_certified_alternative",
      unknownServerIds: ["rd"],
    });
  });

  it("requires a complete comparison only when a certified alternative would lose funding", () => {
    const { input } = capture();
    delete input.ownDeckSnapshot;
    expect(
      assessCorpRezOpportunityCost(input, currentRoute(input), 0),
    ).toMatchObject({
      preservesReserve: false,
      reason: "assessment_unknown",
      unknownServerIds: ["rd"],
    });
    expect(
      assessCorpRezOpportunityCost(input, currentRoute(input), 2),
    ).toMatchObject({
      preservesReserve: true,
      requiredCredits: 2,
      reason: "all_alternatives_funded",
    });
  });

  it("releases the HQ reserve once its agendas leave and does not hoard an unaffordable portfolio", () => {
    const { input } = capture();
    input.playerView.phase = "corp_action_phase";
    expect(corpFundedCentralProtectionReserve(input)).toBe(2);
    input.playerView.own.credits = 7;
    expect(corpFundedCentralProtectionReserve(input)).toBe(7);
    input.playerView.own.gripOrHq = input.playerView.own.gripOrHq.filter(
      (c) => c.type !== "agenda",
    );
    delete input.ownDeckSnapshot; // R&D inventory deliberately unknown; HQ remains fully known.
    expect(corpFundedCentralProtectionReserve(input)).toBe(0);
  });

  it("carries the public follow-up condition through the AI input boundary", () => {
    const { input } = capture();
    input.playerView.run!.followupRunOpportunity = "after_successful_run";
    input.playerView.run!.pendingSequenceRunCount = 2;
    expect(
      buildAiDecisionInputDto(input).playerView.run?.pendingSequenceRunCount,
    ).toBe(2);
    expect(
      buildAiDecisionInputDto(input).playerView.run?.followupRunOpportunity,
    ).toBe("after_successful_run");
    input.playerView.run!.pendingSequenceRunCount = -1;
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      "Invalid Engine public follow-up run opportunity.",
    );
  });

  it("does not starve a higher-risk protected agenda route for a lower-risk central", () => {
    const { input } = capture();
    input.playerView.phase = "corp_action_phase";
    expect(corpFundedCentralProtectionReserve(input)).toBe(2);
    expect(corpFundedCentralProtectionReserve(input, undefined, 2)).toBe(0);
    input.playerView.opponent.agendaPoints = 5;
    expect(corpFundedCentralProtectionReserve(input, undefined, 1)).toBe(2);
  });

  it("does not fund next-turn protection with credits that expire before that turn", () => {
    const { input } = capture();
    input.playerView.own.installRezOnlyCredits = 4;
    expect(corpFundedCentralProtectionReserve(input)).toBe(0);
    expect(
      corpServerProtectionClaims(input).claims.some((c) => c.serverId === "hq"),
    ).toBe(true);
    input.playerView.own.installRezOnlyCredits =
      input.playerView.own.credits + 1;
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      "Invalid Engine Corp install/rez-only credit pool.",
    );
  });

  it("replays the same checkpoint deterministically", () => {
    const first = decide().decision;
    resetResidentPlanPortfolioMemory();
    const second = decide().decision;
    expect(second).toEqual(first);
  });

  it("retains HQ funding on a last-click run with a public event sequence", () => {
    const { input } = capture();
    input.playerView.opponent.clicks = 0;
    input.playerView.run!.pendingSequenceRunCount = 2;
    expect(
      assessCorpRezOpportunityCost(input, currentRoute(input), 0),
    ).toMatchObject({
      preservesReserve: false,
      requiredCredits: 2,
      reason: "funded_alternative_protection",
    });
  });

  it("does not claim a marginal matchpoint save when the current path was already blocked", () => {
    const { input } = capture();
    input.playerView.opponent.agendaPoints = 6;
    const route = currentRoute(input);
    expect(route.after).toBeDefined();
    const assessment = assessCorpRezOpportunityCost(
      input,
      { ...route, before: route.after! },
      0,
    );
    expect(assessment).toMatchObject({
      preservesReserve: false,
      reason: "funded_alternative_protection",
      requiredCredits: 2,
    });
  });

  it("validates the structured reserve diagnosis and rejects malformed credit claims", () => {
    const { input } = capture();
    const assessment = assessCorpExactIceRezAgainstScoreReserves({
      input,
      route: currentRoute(input),
      scoreProjects: [],
    });
    const signal: CorpGenericDefenseSignal = {
      kind: "generic",
      phase: "rez_response",
      defenseId: "reserve-test",
      serverId: "rd",
      sourceDefinitionIds: [],
      actionIds: [],
      urgent: false,
      value: 0,
      evidenceCode: "reserve-test",
      rezReserveAssessment: assessment,
    };
    expect(isValidDefenseSignal(signal)).toBe(true);
    expect(
      isValidDefenseSignal({
        ...signal,
        rezReserveAssessment: {
          ...assessment,
          opportunity: { ...assessment.opportunity, requiredCredits: -1 },
        },
      }),
    ).toBe(false);
  });
});
