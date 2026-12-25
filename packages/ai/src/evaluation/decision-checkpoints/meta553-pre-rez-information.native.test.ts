import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { expectedRunnerDefenseId } from "../../test-fixtures/current-plan-binding.test-support";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { applyDeterministicEngineStep } from "../current-engine-step.test-support";
import {
  applyPostSetupDeckOrder,
  type PostSetupDeckOrder,
} from "./post-setup-deck-order.test-support";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import {
  createGame,
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  CURRENT_RULES_BASELINE,
  createGameAfterSetup,
} from "@netgrid/engine";
import {
  emptyRunnerGripForTest,
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildEngineDeck, type DeckSnapshot } from "@netgrid/decks";
import type { GameState, PlayerAction } from "@netgrid/shared";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { runnerCardRunHasVisibleDifferentialPayoff } from "../../plans/runner-run-payoff";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  evaluateRunnerRunTargets,
  quoteRunnerRunAfterHandBufferDraws,
} from "../../runner-run-target-evaluation";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
type RecordedAction = {
  side: "runner" | "corp";
  actionId: string;
  actionType?: string;
  selectedChoices?: PlayerAction["selectedChoices"];
};
type Native = {
  input: AiDecisionInputWithDeckCapabilities & {
    ownDeckSnapshot: DeckSnapshot;
  };
  runtime: AiRuntimeCheckpointV1;
  stateHash: string;
  validation: Record<string, boolean>;
};
function fixture() {
  return JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta553-pre-rez-information.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    corpDeckSnapshot: DeckSnapshot;
    states: Record<
      string,
      {
        native: Native;
        matchId: string;
        seed: string;
        prefixActions: RecordedAction[];
        setupArrangement: PostSetupDeckOrder;
      }
    >;
  };
}
function advance(state: GameState, a: RecordedAction) {
  return applyDeterministicEngineStep(state, {
    matchId: state.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "meta553-information:" + state.stateVersion,
    ...(a.selectedChoices ? { selectedChoices: a.selectedChoices } : {}),
  });
}
function original(key: string) {
  const f = fixture(),
    p = f.states[key]!,
    runner = p.native.input.ownDeckSnapshot!,
    corp = f.corpDeckSnapshot;
  expect(Object.keys(p.native.validation)).toHaveLength(9);
  expect(Object.values(p.native.validation).every(Boolean)).toBe(true);
  const controllers = {
    runner: {
      controllerId: "runner-ai",
      side: "runner" as const,
      type: "ai" as const,
      displayName: "Runner KI",
      difficulty: "hard" as const,
      profileId: "runner-ai-v0.9-hard",
    },
    corp: {
      controllerId: "corp-ai",
      side: "corp" as const,
      type: "ai" as const,
      displayName: "Korp KI",
      difficulty: "hard" as const,
      profileId: "corp-ai-v0.9-hard",
    },
  };
  let state = createGame({
    matchId: p.matchId,
    seed: p.seed,
    baseline: CURRENT_RULES_BASELINE,
    agendaPointsToWin: 7,
    traceRulesProfile: "modern_open",
    controllers,
    runnerDeck: buildEngineDeck(runner),
    corpDeck: buildEngineDeck(corp),
    runnerDeckMetadata: runner.publicMetadata!,
    corpDeckMetadata: corp.publicMetadata!,
  });
  let coverResponses = 0;
  let reboundOffers = 0;
  for (const [index, action] of p.prefixActions.entries()) {
    // The added response shifts the later version-stamped discard ID by one.
    // Keep the original payload and require the exact matching current offer.
    let recorded = action;
    if (coverResponses && action.selectedChoices) {
      expect(action.selectedChoices.choiceId).toBe("discard_runner_127");
      const choiceId = `discard_runner_${127 + coverResponses}`;
      expect(state.pendingChoice).toMatchObject({ choiceId, side: "runner" });
      recorded = {
        ...action,
        selectedChoices: { ...action.selectedChoices, choiceId },
      };
    }
    // These two specific historical offers predate opponent installation
    // references. Rebind the recorded operation to its current legal public
    // offer, proving the same physical target and exact payment in test state.
    if (key === "g10" && index === 66) {
      expect(action).toMatchObject({
        side: "runner", actionId: "rv.c37x.4", actionType: "trash_accessed_card",
      });
      expect(state.stateVersion).toBe(66);
      expect(state.run).toMatchObject({ attackedServerId: "r2", accessedCardId: "c37x" });
      const oldTarget = state.cardInstances.c37x!;
      expect(oldTarget).toMatchObject({
        definitionId: 521, zone: { zone: "serverRoot", serverId: "r2" }, rezzed: true,
      });
      const ref = oldTarget.publicInstallation;
      expect(ref).toMatch(/^installed-position-v2:\d+$/);
      const offers = getPlayerView(state, "runner").legalActions.filter(a =>
        a.type === "trash_accessed_card" && a.source === ref);
      expect(offers).toHaveLength(1);
      expect(offers[0]).toMatchObject({
        actionId: "rv.current-access.4", expiresAtStateVersion: state.stateVersion,
        costs: [{credits: 4}], payload: {accessTrashTotalCost: 4},
      });
      expect(JSON.stringify(offers[0])).not.toContain('"c37x"');
      recorded = { ...action, actionId: offers[0]!.actionId };
      reboundOffers++;
    }
    if (key === "g15" && index === 121) {
      expect(action).toMatchObject({
        side: "runner", actionId: "r3.c1ft.c1ft.c1ft.c2s5.0.0.303",
        actionType: "break_subroutine",
      });
      expect(state.stateVersion).toBe(122);
      expect(state.run).toMatchObject({ attackedServerId: "rd", encounteredIceId: "c2s5" });
      const target = state.cardInstances.c2s5!;
      expect(target).toMatchObject({
        definitionId: 450, zone: { zone: "serverIce", serverId: "rd" }, rezzed: true,
      });
      expect(state.runner.rig.programs).toContain("c1ft");
      expect(state.cardInstances.c1ft).toMatchObject({ definitionId: 233 });
      const ref = target.publicInstallation;
      expect(ref).toMatch(/^installed-position-v2:\d+$/);
      const offers = getPlayerView(state, "runner").legalActions.filter(a =>
        a.type === "break_subroutine" && a.source === "c1ft" &&
        a.payload?.iceId === ref && a.payload?.subroutineId === "0" &&
        a.abilityRef?.sourceAbilityId === 303);
      expect(offers).toHaveLength(1);
      expect(offers[0]).toMatchObject({
        expiresAtStateVersion: state.stateVersion, costs: [{credits: 1}],
        payload: {breakerId: "c1ft", subroutineIndex: 0, targetIceDefinitionId: 450},
      });
      expect(JSON.stringify(offers[0])).not.toContain('"c2s5"');
      recorded = { ...action, actionId: offers[0]!.actionId };
      reboundOffers++;
    }
    state = advance(state, recorded);
    if (index === 1) applyPostSetupDeckOrder(state, p.setupArrangement);
    // This historical prefix predates Hollow Victory. A concealed resource
    // and sufficient credits now legitimately produce a private cover prompt
    // after scoring Superior Net Barriers, even with no payable reaction.
    if (key === "g15" && action.actionId === "cr.c2nx.c2nx") {
      const offer = state.pendingChoice!;
      expect(offer).toMatchObject({
        source: "scored_agenda.runner_bonus_response",
        side: "runner",
        sourceCardDefinitionId: 431,
        options: [{ id: "pass" }],
      });
      const reply = getLegalActions(state, "runner").find(
        (a) =>
          a.type === "resolve_choice" && a.payload?.choiceId === offer.choiceId,
      )!;
      expect(reply).toBeDefined();
      state = advance(state, {
        side: "runner",
        actionId: reply.actionId,
        selectedChoices: {
          choiceId: offer.choiceId,
          selectedOptionIds: ["pass"],
        },
      });
      coverResponses++;
    }
  }
  expect(coverResponses).toBe(key === "g15" ? 1 : 0);
  expect(reboundOffers).toBe(1);
  expect(state.stateVersion).toBe(
    p.native.input.playerView.stateVersion + coverResponses,
  );
  expect(state.runner.credits).toBe(p.native.input.playerView.own.credits);
  expect(state.runner.clicks).toBe(p.native.input.playerView.own.clicks);
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: runner,
    difficulty: "hard",
  });
  restoreAiRuntimeCheckpoint(input, runner.deckSnapshotId, p.native.runtime);
  return { state, input, p };
}
function currentPreparation(kind: "hq" | "unprotected_remote") {
  const f = fixture();
  const runner = f.states.g15!.native.input.ownDeckSnapshot;
  const corp = f.corpDeckSnapshot;
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "meta553-information-" + kind,
      runnerDeck: buildEngineDeck(runner),
      corpDeck: buildEngineDeck(corp),
      runnerDeckMetadata: runner.publicMetadata!,
      corpDeckMetadata: corp.publicMetadata!,
    }),
  );
  emptyRunnerGripForTest(state);
  moveRunnerCardToGrip(state, 162);
  putCorpIceOnServer(state, "hq", 434);
  if (kind === "hq") {
    for (const definitionId of [147, 155, 167, 181])
      moveRunnerCardToGrip(state, definitionId);
    installRunnerProgramForTest(state, 251);
    installRunnerProgramForTest(state, 156);
    state.runner.credits = 20;
    state.runner.clicks = 1;
  } else {
    // Keep this priority control clear of the separate low-Grip preparation
    // need; the HQ-information action must compete with a runnable Remote.
    for (const definitionId of [147, 155, 167, 181])
      moveRunnerCardToGrip(state, definitionId);
    putCorpIceOnServer(state, "rd", 445);
    const target = putCorpRootInRemote(state, 405);
    state.cardInstances[target]!.advancementCounters = 2;
    state.runner.credits = 3;
    state.runner.clicks = 3;
  }
  return {
    state,
    input: buildAiDecisionInput(state, "runner", {
      ownDeckSnapshot: runner,
      difficulty: "hard",
    }),
  };
}
function candidates(input: AiDecisionInputWithDeckCapabilities) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}
function normal(input: AiDecisionInputWithDeckCapabilities) {
  const before = JSON.stringify([
      input.playerView,
      input.legalActions,
      input.eventTail,
    ]),
    d = chooseAiAction(input),
    a = input.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  expect(a).toBeDefined();
  const p = d.decisionDebug!.planFirstDecision!;
  expect(p.route).toMatchObject({
    actionId: a.actionId,
    stateVersion: input.playerView.stateVersion,
    planInstanceId: p.leafExecutorInstanceId,
  });
  expect(p.selectedStep?.planInstanceId).toBe(p.leafExecutorInstanceId);
  expect(
    JSON.stringify([input.playerView, input.legalActions, input.eventTail]),
  ).toBe(before);
  return { a, p };
}
describe("native pre-rez approach information", () => {
  beforeEach(resetResidentPlanPortfolioMemory);
  it.each([
    ["g10", "hq"],
    ["g15", "rd"],
  ])(
    "retains the Engine information fact and its current route admission: %s",
    (key, server) => {
      const { state, input, p } = original(key!);
      const engine = getLegalActions(state, "runner").find(
        (a) =>
          state.cardInstances[a.source]?.definitionId === 162 &&
          a.payload?.serverId === server,
      )!;
      expect(engine.payload?.eventApproachIceExposeBeforeRez).toBe(true);
      expect(
        p.native.input.legalActions.find((a) => a.actionId === engine.actionId)
          ?.payload?.eventApproachIceExposeBeforeRez,
      ).toBeUndefined();
      const dto = buildAiDecisionInputDto(input);
      expect(
        dto.legalActions.find((a) => a.actionId === engine.actionId)?.payload
          ?.eventApproachIceExposeBeforeRez,
      ).toBe(true);
      const { a, p: plan } = normal(input);
      if (key === "g10") {
        // The known rezzed Bolter Cluster precedes the unknown inner ICE.
        // Exposing that inner ICE does not bypass this existing known path.
        expect(a.type).toBe("draw_card");
        // SP-833 admits the complete same-turn hand-buffer preparation above
        // the cleanup limit. Defense owns this preparation before the run.
        expect(plan.selectedPlan).toMatchObject({
          moduleId: "runner.defense_and_recovery",
          phase: "build_hand_buffer",
        });
        expect(plan.rootPlanInstanceId).toBe(expectedRunnerDefenseId);
        expect(plan.leafExecutorInstanceId).toBe(plan.rootPlanInstanceId);
        const deckCapabilities = input.ownDeckCapabilities;
        if (!deckCapabilities)
          throw new Error("Native own-deck capabilities missing.");
        const route = evaluateRunnerRunTargets({
          input,
          actionCandidates: candidates(input),
          deckCapabilities,
        }).find((target) => target.actionId === engine.actionId)!;
        expect(route.prerunReserveQuote?.handBufferGap).toBeGreaterThan(0);
        expect(route.recommendation).toBe("draw_for_damage_buffer");
        expect(quoteRunnerRunAfterHandBufferDraws(input, route)).toMatchObject({
          actionId: engine.actionId,
          targetServerId: server,
          pathPassability: "reachable",
          prerunReserveQuote: { status: "not_required", handBufferGap: 0 },
        });
        const afterDraw = advance(state, {
          side: "runner",
          actionId: a.actionId,
        });
        expect(afterDraw.stateVersion).toBe(state.stateVersion + 1);
        expect(afterDraw.runner.grip).toHaveLength(
          input.playerView.own.gripOrHq.length + 1,
        );
        expect(afterDraw.runner.grip.length).toBeGreaterThan(
          input.playerView.own.maxHandSize,
        );
        return;
      }
      expect(a.actionId).toBe(engine.actionId);
      expect(plan.rootPlanInstanceId).toBe(
        planInstanceIdForProposal({
          moduleId: "runner.pressure_central",
          dedupeKey: `central:${server}`,
        }),
      );
      expect(plan.leafExecutorInstanceId).toBe(plan.rootPlanInstanceId);
      expect(
        advance(state, { side: "runner", actionId: a.actionId }).stateVersion,
      ).toBe(state.stateVersion + 1);
    },
  );
  it("admits a current HQ information route before Corp rez", () => {
    const { state, input } = currentPreparation("hq");
    const action = getLegalActions(state, "runner").find(
      (a) =>
        state.cardInstances[a.source]?.definitionId === 162 &&
        a.payload?.serverId === "hq",
    )!;
    expect(action.payload?.eventApproachIceExposeBeforeRez).toBe(true);
    const { a, p } = normal(input);
    expect(a.actionId).toBe(action.actionId);
    expect(p.rootPlanInstanceId).toBe(
      expectedPlanId("runner.pressure_central", "central:hq"),
    );
    expect(p.leafExecutorInstanceId).toBe(p.rootPlanInstanceId);
    expect(
      advance(state, { side: "runner", actionId: a.actionId }).stateVersion,
    ).toBe(state.stateVersion + 1);
  });
  it("rejects information value on known ICE and an empty fort", () => {
    const { input } = original("g15"),
      cs = candidates(input),
      ts = evaluateRunnerRunTargets({ input, actionCandidates: cs });
    for (const server of ["archives", "r1"]) {
      const c = cs.find(
        (c) =>
          c.sourceDefinitionId === 162 &&
          input.legalActions.find((a) => a.actionId === c.actionId)?.payload
            ?.serverId === server,
      )!;
      expect(c).toBeDefined();
      expect(
        runnerCardRunHasVisibleDifferentialPayoff(input, c, server, ts),
      ).toBe(false);
    }
    const rd = cs.find(
      (c) =>
        c.sourceDefinitionId === 162 &&
        input.legalActions.find((a) => a.actionId === c.actionId)?.payload
          ?.serverId === "rd",
    )!;
    expect(runnerCardRunHasVisibleDifferentialPayoff(input, rd, "rd", ts)).toBe(
      true,
    );
    expect(runnerCardRunHasVisibleDifferentialPayoff(input, rd, "rd", [])).toBe(
      false,
    );
  });
  it("keeps the directly reachable unprotected remote ahead of optional central information", () => {
    const { input } = currentPreparation("unprotected_remote"),
      { a, p } = normal(input);
    expect(a.actionId).toBe(currentOffer(input, "start_run", "r1").actionId);
    expect(p.selectedPlan?.moduleId).toBe("runner.contest_remote");
  });
  it("continues through the actual expose owner before any Corp rez decision", () => {
    let { state, input } = original("g15");
    const originalState = structuredClone(state),
      { a } = normal(input);
    expect(state.cardInstances[a.source]?.definitionId).toBe(162);
    state = advance(state, { side: "runner", actionId: a.actionId });
    const next = buildAiDecisionInput(state, "runner", {
      ownDeckSnapshot: input.ownDeckSnapshot!,
      difficulty: "hard",
    });
    expect(
      next.legalActions.some(
        (a) => a.payload?.approachIceExposeDecision === "expose",
      ),
    ).toBe(true);
    const exposed = normal(next);
    expect(exposed.a.payload?.approachIceExposeDecision).toBe("expose");
    state = advance(state, { side: "runner", actionId: exposed.a.actionId });
    const view = buildAiDecisionInput(state, "runner", {
      ownDeckSnapshot: input.ownDeckSnapshot!,
      difficulty: "hard",
    });
    expect(
      view.legalActions.some(
        (a) => a.payload?.approachIceExposeViewDecision === "finish",
      ),
    ).toBe(true);
    const checkpoint = exportAiRuntimeCheckpoint(
      next,
      input.ownDeckSnapshot!.deckSnapshotId,
    );
    for (const invalidate of [
      "missing_event_source",
      "missing_event_run_flag",
    ]) {
      const bad = structuredClone(view);
      if (invalidate === "missing_event_source")
        bad.playerView.own.heapOrArchives =
          bad.playerView.own.heapOrArchives.filter(
            (c) => c.instanceId !== a.payload?.cardId,
          );
      else delete bad.playerView.run!.eventApproachIceExposeBeforeRez;
      restoreAiRuntimeCheckpoint(
        bad,
        input.ownDeckSnapshot!.deckSnapshotId,
        checkpoint,
      );
      let rejected = false;
      try {
        chooseAiAction(bad);
      } catch (error) {
        if (!(error instanceof PlanResolutionFailure)) throw error;
        expect(error.code).toBe("window_origin_missing");
        expect(error.context.owner).toBe("continuation");
        rejected = true;
      }
      expect(rejected).toBe(true);
    }
    restoreAiRuntimeCheckpoint(
      view,
      input.ownDeckSnapshot!.deckSnapshotId,
      checkpoint,
    );
    const continuation = normal(view);
    expect(continuation.p.rootPlanInstanceId).toBe(
      expectedPlanId("runner.pressure_central", "central:rd"),
    );
    expect(continuation.a.payload?.cardId).toBe(a.payload?.cardId);
    expect(
      continuation.a.payload?.approachIceExposeViewDecision === "finish" ||
        continuation.a.payload?.approachIceExposeJackOut === true,
    ).toBe(true);
    state = advance(state, {
      side: "runner",
      actionId: continuation.a.actionId,
    });
    const replay = replayEvents(
      originalState,
      state.eventLog.slice(originalState.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(state));
  });
});
