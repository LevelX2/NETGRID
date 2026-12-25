import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import type { AiDecisionInput, GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { spendCorpAgendaPoints } from "../../../../engine/src/game/state/corp-agenda-point-cost";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { corpDefensePortfolioHasExecutableRoute } from "./defense-plan-module";
import { readPostInstallSourceRezBranches } from "./post-install-source-rez-branches";
import {
  selectedRezCostSetsEqual,
  validMandatoryInstalledRezCosts,
} from "./defense-validation";
function pointPaidInstall(input: AiDecisionInput) {
  const cards = input.playerView.own.gripOrHq.filter((card) => card.definitionId === 15);
  expect(cards).toHaveLength(1);
  const source = cards[0]!;
  const offers = input.legalActions.filter(
    (a) => a.type === "install_card" && a.source === source.instanceId &&
      a.payload?.serverId === "rd",
  );
  expect(offers).toHaveLength(1);
  const action = offers[0]!;
  expect(action.expiresAtStateVersion).toBe(input.playerView.stateVersion);
  // Standard outermost ICE installation pays one per existing physical ICE.
  const installCost = input.playerView.servers.find((fort) => fort.id === "rd")!.ice.length;
  expect(action.payload?.iceInstallTotalCost).toBe(installCost);
  expect(action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(installCost);
  return { action, source, installCost };
}
function approachRd(
  state: () => GameState,
  apply: (side: "corp" | "runner", actionId: string) => void,
) {
  for (const [side, type] of [
    ["corp", "gain_credit"],
    ["corp", "end_turn"],
    ["runner", "gain_credit"],
    ["runner", "draw_card"],
    ["runner", "start_run"],
  ] as const) {
    const actions = getLegalActions(state(), side);
    apply(side, currentOffer(actions, type, type === "start_run" ? "rd" : undefined).actionId);
  }
}
const matches = new Set<string>();
function fixture() {
  const capture = JSON.parse(
    readFileSync(
      new URL("./test-fixtures/point-cost-install.json", import.meta.url),
      "utf8",
    ),
  );
  expect(validateGameState(capture.state)).toEqual({ ok: true, errors: [] });
  matches.add(capture.state.matchId);
  return capture;
}
function knownBackgroundFixture() {
  const capture = fixture();
  const state = capture.state as GameState;
  // Keep the concealed-Mole boundary below. This independent native board
  // isolates the legal point payment from hidden background projection.
  state.runner.rig.resources = state.runner.rig.resources.filter(
    (id) => id !== "c19n",
  );
  state.runner.heap.push("c19n");
  Object.assign(state.cardInstances.c19n!, {
    zone: { side: "runner", zone: "heap" },
    faceup: true,
  });
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  return capture;
}
function readNativeSourceBranches(input: AiDecisionInput) {
  const { action, source } = pointPaidInstall(input);
  return readPostInstallSourceRezBranches({
    action,
    source,
    currentIce: input.playerView.servers.find((s) => s.id === "rd")!.ice,
    targetServerId: "rd",
    stateVersion: input.playerView.stateVersion,
    availableCreditsAfterInstall:
      input.playerView.own.credits -
      action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
  });
}
function nativeInput(capture: ReturnType<typeof fixture>): AiDecisionInput {
  const native = buildAiDecisionInput(capture.state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: capture.ownDeckSnapshot,
  });
  return { ...native, ...buildAiDecisionInputDto(native) };
}
function exactRouteContext(capture: ReturnType<typeof fixture>) {
  const input = nativeInput(capture);
  const { action } = pointPaidInstall(input);
  const actionCandidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).filter((c) => c.actionId === action.actionId);
  return {
    input,
    actionCandidates,
    turnKey: `corp:${input.playerView.turnSerial}`,
  };
}
afterEach(() => {
  for (const matchId of matches) releaseAiMatchRuntime(matchId);
  matches.clear();
});
describe("Native point-paid Corp Defense install contract", () => {
  it("keeps the original concealed-R&D-Mole install forecast unavailable", () => {
    const capture = fixture();
    const state = capture.state as GameState;
    const originalHash = hashGameState(state);
    const native = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: capture.ownDeckSnapshot,
    });
    const input = { ...native, ...buildAiDecisionInputDto(native) };
    const { source, action } = pointPaidInstall(input);
    const currentIce = input.playerView.servers.find(
      (server) => server.id === "rd",
    )!.ice;
    expect(currentIce.every((card) => card.rezzed === true)).toBe(true);
    expect(action.payload!.postInstallRezQuoteDomain).toBe("single_source_rez");
    expect(action.payload!.postInstallRezQuoteMandatoryAgendaPointCost).toBe(1);
    expect(action.payload).not.toHaveProperty(
      "postInstallEffectiveRunQuoteJson",
    );
    for (const key of [
      "postInstallFortRunQuoteJson",
      "postInstallSourceRezBranchesQuoteJson",
    ] as const) {
      expect(JSON.parse(action.payload![key] as string)).toMatchObject({
        complete: false,
        reason: "hidden_background_source",
        unavailableIceId: null,
      });
    }
    // This real concealed resource is omitted from the Corp rig projection.
    expect(
      input.playerView.opponent.rig!.some((card) => card.instanceId === "c19n"),
    ).toBe(false);
    expect(JSON.stringify(input.playerView.opponent.rig)).not.toContain(
      "R&D Mole",
    );
    expect(
      readPostInstallSourceRezBranches({
        action,
        source,
        currentIce,
        targetServerId: "rd",
        stateVersion: state.stateVersion,
        availableCreditsAfterInstall:
          state.corp.credits -
          action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
      }),
    ).toEqual({
      status: "unknown",
      reason: "post_install_source_rez_branches_incomplete",
      engineReason: "hidden_background_source",
    });
    expect(hashGameState(state)).toBe(originalHash);
  });
  it("keeps the point-paid installation uncertified without a complete current post-install quote", () => {
    const capture = fixture();
    const originalHash = hashGameState(capture.state);
    expect(capture.state.corp).toMatchObject({ credits: 7, clicks: 2 });
    const native = buildAiDecisionInput(capture.state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: capture.ownDeckSnapshot,
    });
    const { action } = pointPaidInstall(native);
    expect(action.payload).toMatchObject({
      postInstallRezQuoteMandatoryAgendaPointCost: 1,
      postInstallRezQuoteDomain: "single_source_rez",
    });
    expect(
      JSON.parse(
        action.payload!.postInstallSourceRezBranchesQuoteJson as string,
      ),
    ).toMatchObject({ complete: false });
    const decision = chooseAiAction(native);
    expect(decision.actionId).not.toBe(action.actionId);
    expect(hashGameState(capture.state)).toBe(originalHash);
    // Its separate point-payment arithmetic is valid. That does not supply
    // the missing whole-fort proof required for live installation admission.
    expect(
      corpDefensePortfolioHasExecutableRoute(exactRouteContext(capture), [
        capture.pointPaymentRoute,
      ]),
    ).toBe(true);
  });
  it("admits the point-paid installation through the native Defense owner when its background is fully known", () => {
    const capture = knownBackgroundFixture();
    const state = capture.state as GameState;
    const originalHash = hashGameState(state);
    const native = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: capture.ownDeckSnapshot,
    });
    const { action, installCost } = pointPaidInstall(native);
    expect(action.payload).toMatchObject({
      postInstallRezQuoteComplete: true,
      postInstallRezQuoteMandatoryAgendaPointCost: 1,
      postInstallRezQuoteDomain: "single_source_rez",
    });
    expect(native.playerView.own.agendaPoints).toBe(2);
    expect(native.playerView.opponent.rig).not.toContainEqual(
      expect.objectContaining({ instanceId: "c19n" }),
    );
    const sourceRez = JSON.parse(
      action.payload!.postInstallSourceRezBranchesQuoteJson as string,
    );
    expect(sourceRez, JSON.stringify(sourceRez)).toMatchObject({
      complete: true,
    });
    expect(readNativeSourceBranches(native).status).toBe("known");
    const decision = chooseAiAction(native);
    expect(decision).toMatchObject({
      actionId: action.actionId,
      fallbackUsed: false,
      timeoutUsed: false,
    });
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(plan.portfolio).toContainEqual(
      expect.objectContaining({
        instanceId: plan.rootPlanInstanceId,
        moduleId: "corp.defend_servers",
      }),
    );
    expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
      stepId: plan.selectedStep!.stepId,
      planInstanceId: plan.leafExecutorInstanceId,
    });
    expect(hashGameState(state)).toBe(originalHash);
    const installed = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId!,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(installed.ok).toBe(true);
    if (!installed.ok) throw Error(installed.error.message);
    expect(
      installed.state.corp.servers.find((s) => s.id === "rd")!.ice,
    ).toContain(action.source);
    expect(installed.state.corp.credits).toBe(state.corp.credits - installCost);
    expect(installed.state.cardInstances[action.source]!.rezzed).toBe(false);
    expect(getPlayerView(installed.state, "corp").own.agendaPoints).toBe(2);
    let current = installed.state;
    const advance = (
      side: "corp" | "runner",
      actionId: string,
      selectedChoices?: any,
    ) => {
      const applied = applyAction(current, {
        matchId: current.matchId,
        side,
        actionId,
        clientKnownStateVersion: current.stateVersion,
        ...(selectedChoices ? { selectedChoices } : {}),
      });
      if (!applied.ok) throw Error(applied.error.message);
      current = applied.state;
    };
    approachRd(() => current, advance);
    const rezInput = buildAiDecisionInput(current, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: capture.ownDeckSnapshot,
    });
    const rez = chooseAiAction(rezInput);
    const rezPlan = rez.decisionDebug!.planFirstDecision!;
    expect(rezPlan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    const rezAction = rezInput.legalActions.find(
      (a) => a.actionId === rez.actionId,
    )!;
    expect(rezAction).toMatchObject({ type: "rez_ice", source: action.source });
    expect(rezPlan.route).toMatchObject({
      actionId: rez.actionId,
      stateVersion: current.stateVersion,
      stepId: rezPlan.selectedStep!.stepId,
      planInstanceId: rezPlan.leafExecutorInstanceId,
    });
    const beforeRezCredits = current.corp.credits;
    const beforeRezPoints = getPlayerView(current, "corp").own.agendaPoints;
    advance("corp", rez.actionId!, rez.selectedChoices);
    expect(current.cardInstances[action.source]!.rezzed).toBe(true);
    expect(current.corp.credits).toBe(beforeRezCredits - printedRez(15));
    expect(getPlayerView(current, "corp").own.agendaPoints).toBe(beforeRezPoints - 1);
    const replay = replayEvents(
      state,
      current.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashGameState(current));
    expect(hashGameState(state)).toBe(originalHash);
  });

  it("refuses the native source receipt when its current real point bank is empty", () => {
    const capture = knownBackgroundFixture();
    const state = capture.state as GameState;
    spendCorpAgendaPoints(state, getPlayerView(state, "corp").own.agendaPoints);
    const originalHash = hashGameState(state);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: capture.ownDeckSnapshot,
    });
    expect(input.playerView.own.agendaPoints).toBe(0);
    expect(readNativeSourceBranches(input)).toMatchObject({
      status: "unknown",
      reason: "post_install_source_rez_branches_incomplete",
      engineReason: "mandatory_rez_cost_projection_required",
    });
    expect(chooseAiAction(input).actionId).not.toBe(pointPaidInstall(input).action.actionId);
    expect(hashGameState(state)).toBe(originalHash);
  });

  it.each([
    "missing_point_quote",
    "fractional_point_quote",
    "negative_point_quote",
    "missing_cost_kind",
    "wrong_cost_kind",
    "zero_points_with_cost_kind",
    "receipt_point_mismatch",
    "receipt_extra_cost",
    "stale_receipt",
    "source_binding",
    "target_binding",
  ])("rejects current native source branches with %s", (change) => {
    const capture = knownBackgroundFixture();
    const input = buildAiDecisionInput(capture.state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: capture.ownDeckSnapshot,
    });
    expect(readNativeSourceBranches(input).status).toBe("known");
    const payload = pointPaidInstall(input).action.payload!;
    const quote = JSON.parse(
      payload.postInstallSourceRezBranchesQuoteJson as string,
    );
    if (change === "missing_point_quote")
      delete payload.postInstallRezQuoteMandatoryAgendaPointCost;
    if (change === "fractional_point_quote")
      payload.postInstallRezQuoteMandatoryAgendaPointCost = 0.5;
    if (change === "negative_point_quote")
      payload.postInstallRezQuoteMandatoryAgendaPointCost = -1;
    if (change === "missing_cost_kind")
      delete payload.postInstallRezQuoteMandatoryAdditionalCostKind;
    if (change === "wrong_cost_kind")
      payload.postInstallRezQuoteMandatoryAdditionalCostKind = "credits";
    if (change === "zero_points_with_cost_kind") {
      payload.postInstallRezQuoteMandatoryAgendaPointCost = 0;
      quote.branches[0].sourceRez.mandatoryAdditionalCosts.agendaPoints = 0;
    }
    if (change === "receipt_point_mismatch")
      quote.branches[0].sourceRez.mandatoryAdditionalCosts.agendaPoints = 0;
    if (change === "receipt_extra_cost")
      quote.branches[0].sourceRez.mandatoryAdditionalCosts.trashInstalledCard = 1;
    if (change === "stale_receipt")
      quote.branches[0].sourceRez.expiresAtStateVersion--;
    if (change === "source_binding")
      payload.postInstallRezQuoteCardId = "other-source";
    if (change === "target_binding")
      quote.branches[0].sourceRez.projectedServerId = "hq";
    payload.postInstallSourceRezBranchesQuoteJson = JSON.stringify(quote);
    expect(readNativeSourceBranches(input)).toEqual({
      status: "unknown",
      reason: "post_install_source_rez_branches_drift",
    });
  });
  it("executes a native install and charges exactly one real agenda point on the Defense-owned rez", () => {
    const capture = fixture();
    let state: GameState = structuredClone(capture.state);
    const apply = (
      side: "runner" | "corp",
      actionId: string,
      selectedChoices?: any,
    ) => {
      expect(
        getLegalActions(state, side).some((a) => a.actionId === actionId),
      ).toBe(true);
      const result = applyAction(state, {
        matchId: state.matchId,
        side,
        actionId,
        clientKnownStateVersion: state.stateVersion,
        ...(selectedChoices ? { selectedChoices } : {}),
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw Error(result.error.message);
      state = result.state;
    };
    const { action: install, installCost } = pointPaidInstall(nativeInput(capture));
    const beforeInstallCredits = state.corp.credits;
    apply("corp", install.actionId);
    expect(state.corp.credits).toBe(beforeInstallCredits - installCost);
    expect(state.cardInstances[install.source]!.rezzed).toBe(false);
    approachRd(() => state, apply);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: capture.ownDeckSnapshot,
    });
    const rez = chooseAiAction(input);
    expect(rez.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "corp.defend_servers",
    );
    expect(getPlayerView(state, "corp").own.agendaPoints).toBe(2);
    const currentRez = input.legalActions.find((a) => a.actionId === rez.actionId)!;
    expect(currentRez).toMatchObject({type: "rez_ice", source: install.source});
    const beforeRezCredits = state.corp.credits;
    apply("corp", rez.actionId!, rez.selectedChoices);
    expect(state.cardInstances[install.source]!.rezzed).toBe(true);
    expect(state.corp.credits).toBe(beforeRezCredits - printedRez(15));
    expect(getPlayerView(state, "corp").own.agendaPoints).toBe(1);
    apply("corp", currentOffer(getLegalActions(state, "corp"), "decline_rez").actionId);
    const proceed = currentOffer(getLegalActions(state, "runner"), "continue_run");
    expect(proceed.payload).toMatchObject({
      sourceDefinitionId: 15,
      encounterRemainingSubroutineCount: 2,
      encounterWillEndRun: true,
    });
    apply("runner", proceed.actionId);
    expect(state.run).toBeUndefined();
  });
  it.each([
    "missing_point_quote",
    "stale_quote",
    "selected_point_mismatch",
    "after_point_mismatch",
    "missing_point_bank",
    "unfunded_point_bank",
    "incorrect_point_balance",
    "incorrect_point_total",
    "incorrect_cost_kind",
    "stale_point_bank",
  ])("rejects an otherwise authentic route with %s", (kind) => {
    const capture = fixture(),
      context = exactRouteContext(capture),
      signal = capture.pointPaymentRoute;
    expect(corpDefensePortfolioHasExecutableRoute(context, [signal])).toBe(
      true,
    );
    const payload = pointPaidInstall(context.input).action.payload!;
    if (kind === "missing_point_quote")
      delete payload.postInstallRezQuoteMandatoryAgendaPointCost;
    if (kind === "stale_quote")
      payload.postInstallRezQuoteExpiresAtStateVersion =
        context.input.playerView.stateVersion - 1;
    if (kind === "selected_point_mismatch") {
      signal.installRoute.projection.selectedRezCosts[0].agendaPoints = 0;
      signal.installRoute.projection.after.selectedRezCosts[0].agendaPoints = 0;
    }
    if (kind === "after_point_mismatch")
      signal.installRoute.projection.after.selectedRezCosts[0].agendaPoints = 0;
    if (kind === "incorrect_point_balance")
      signal.installRoute.projection.after.agendaPointsAfterDefense = 2;
    if (kind === "incorrect_point_total")
      signal.installRoute.projection.after.totalSelectedAgendaPointCost = 0;
    if (kind === "incorrect_cost_kind")
      delete payload.postInstallRezQuoteMandatoryAdditionalCostKind;
    if (kind === "stale_point_bank")
      signal.installRoute.projection.before.availableCorpAgendaPoints = 1;
    if (kind === "missing_point_bank")
      delete (context.input.playerView.own as any).agendaPoints;
    if (kind === "unfunded_point_bank") {
      (context.input.playerView.own as any).agendaPoints = 0;
      signal.installRoute.projection.before.availableCorpAgendaPoints = 0;
      signal.installRoute.projection.after.availableCorpAgendaPoints = 0;
      signal.installRoute.projection.after.agendaPointsAfterDefense = 0;
    }
    expect(corpDefensePortfolioHasExecutableRoute(context, [signal])).toBe(
      false,
    );
  });
  it("includes the exact mandatory point cost when comparing native selected rez sets", () => {
    const selected =
      fixture().pointPaymentRoute.installRoute.projection.selectedRezCosts;
    expect(
      selectedRezCostSetsEqual(selected, [{ ...selected[0], agendaPoints: 0 }]),
    ).toBe(false);
    expect(validMandatoryInstalledRezCosts({ agendaPoints: 1 })).toBe(true);
    expect(
      validMandatoryInstalledRezCosts({
        agendaPoints: 1,
        trashInstalledCard: 1,
      }),
    ).toBe(false);
  });
});
