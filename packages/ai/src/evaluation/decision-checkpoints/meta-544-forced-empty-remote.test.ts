import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { applyAction, hashGameState, replayEvents } from "@netgrid/engine";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { scoreProjectForCandidate } from "../../corp/score/score-project-signals";
import { scoreRouteExposure } from "../../corp/score/score-route-risk";
import { recentlyCompromisedCorpRemoteIds } from "../../plans/corp-opponent-campaign-continuity";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { corpScorelineFeasibilityForDecisionInput } from "../../runtime/corp-scoreline-feasibility";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";

afterEach(resetResidentPlanPortfolioMemory);
function fixture(game: number, decision: number) {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-544-r3-g" +
          game +
          "-d" +
          decision +
          "-score-admission.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(Object.values(cp.validation).every(Boolean)).toBe(true);
  return { ...cp, ...corpVisibleBoardCompanion(cp.input) };
}
function projects(
  cp: ReturnType<typeof fixture>,
  previousStateVersion: number,
) {
  const input = cp.input;
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const recent = new Set(
    recentlyCompromisedCorpRemoteIds(input, previousStateVersion),
  );
  expect(recent.size).toBeGreaterThan(0);
  const heldAgendas = new Set(
    input.playerView.own.gripOrHq
      .filter((card) => card.type === "agenda")
      .map((card) => card.instanceId),
  );
  return candidates
    .filter(
      (c) =>
        c.actionType === "install_card" &&
        heldAgendas.has(c.sourceCardInstanceId!),
    )
    .flatMap((c) =>
      scoreProjectForCandidate(
        input,
        c,
        corpScorelineFeasibilityForDecisionInput(input),
        undefined,
        false,
        false,
        undefined,
        recent,
      ),
    );
}
function decide(cp: ReturnType<typeof fixture>) {
  const before = JSON.stringify([cp.input.playerView, cp.input.legalActions]);
  const result = chooseAiAction(cp.input);
  expect(result.fallbackUsed).toBe(false);
  expect(result.timeoutUsed).toBe(false);
  expect(JSON.stringify([cp.input.playerView, cp.input.legalActions])).toBe(
    before,
  );
  const action = cp.input.legalActions.find(
    (a) => a.actionId === result.actionId,
  )!;
  expect(action).toBeDefined();
  expect(action.expiresAtStateVersion).toBe(cp.input.playerView.stateVersion);
  const plan = result.decisionDebug!.planFirstDecision!;
  expect(plan.route?.actionId).toBe(action.actionId);
  expect(plan.route?.stateVersion).toBe(cp.input.playerView.stateVersion);
  expect(plan.route?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  return { result, action, plan };
}
function restore(cp: ReturnType<typeof fixture>) {
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    cp.input,
    cp.input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
}
it("keeps the currently quoted empty fort eligible for the same forced-discard agenda", () => {
  const previous = fixture(17, 337),
    cp = fixture(17, 356);
  const current = projects(cp, previous.input.playerView.stateVersion);
  const recent = new Set(
    recentlyCompromisedCorpRemoteIds(
      cp.input,
      previous.input.playerView.stateVersion,
    ),
  );
  const cleared = cp.input.playerView.servers.find(
    (s) => recent.has(s.id) && s.root.length === 0,
  )!;
  expect(cleared).toBeDefined();
  expect(cleared.ice.length).toBeGreaterThan(0);
  expect(cp.input.playerView.own.gripOrHq).toHaveLength(
    cp.input.playerView.own.maxHandSize + 1,
  );
  const fortProjects = current.filter((p) => p.serverId === cleared.id);
  expect(fortProjects.length).toBeGreaterThan(0);
  for (const fort of fortProjects) {
    const naked = current.find(
      (p) =>
        p.agendaInstanceId === fort.agendaInstanceId &&
        p.serverId === "new_remote",
    )!;
    expect(naked).toBeDefined();
    expect(fort).toMatchObject({
      routeAssessment: "corp_forced_agenda_discard_score_attempt",
      feasible: true,
    });
    expect(naked.feasible).toBe(true);
    expect(fort.protectionNeed).toMatchObject({
      parentProjectId: fort.projectId,
      observedAtStateVersion: cp.input.playerView.stateVersion,
    });
    const guardedExposure = scoreRouteExposure(
      fort,
      cp.input.playerView.stateVersion,
    );
    const nakedExposure = scoreRouteExposure(
      naked,
      cp.input.playerView.stateVersion,
    );
    expect(guardedExposure).toMatchObject({
      knowledge: "known",
      probability: { numerator: 1, denominator: 1 },
    });
    expect(nakedExposure).toMatchObject({
      knowledge: "known",
      probability: { numerator: 1, denominator: 1 },
    });
    if (
      guardedExposure.knowledge !== "known" ||
      nakedExposure.knowledge !== "known"
    )
      throw Error(
        "Current forced-discard routes require a complete access quote",
      );
    expect(guardedExposure.runnerCreditsRemaining).toBeLessThan(
      nakedExposure.runnerCreditsRemaining,
    );
  }
});
it("keeps the same forced-discard agenda on a currently admitted route across the opponent-turn boundary", () => {
  const previous = fixture(17, 337),
    cp = fixture(17, 356);
  restore(previous);
  expect(decide(previous).action.type).toBe("end_turn");
  const { action, plan } = decide(cp);
  expect(action.type).toBe("install_card");
  const agenda = cp.input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === action.source,
  )!;
  expect(agenda.type).toBe("agenda");
  expect(
    previous.input.playerView.own.gripOrHq.some(
      (c) => c.instanceId === agenda.instanceId,
    ),
  ).toBe(true);
  expect(action.payload?.cardId).toBe(agenda.instanceId);
  expect(
    projects(cp, previous.input.playerView.stateVersion).some(
      (project) =>
        project.feasible &&
        project.serverId === action.payload?.serverId &&
        project.actionIds?.includes(action.actionId),
    ),
  ).toBe(true);
  expect(plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(plan.rootPlanInstanceId).toBe(plan.selectedPlan?.instanceId);
});
it("still requires reprotection outside the exact forced-discard exception", () => {
  const previous = fixture(3, 209),
    cp = fixture(3, 245);
  expect(cp.input.playerView.own.gripOrHq.length).toBeLessThanOrEqual(
    cp.input.playerView.own.maxHandSize,
  );
  const recent = new Set(
    recentlyCompromisedCorpRemoteIds(
      cp.input,
      previous.input.playerView.stateVersion,
    ),
  );
  const unsafe = projects(cp, previous.input.playerView.stateVersion).filter(
    (p) => recent.has(p.serverId!),
  );
  expect(unsafe.length).toBeGreaterThan(0);
  for (const fort of unsafe)
    expect(fort).toMatchObject({
      feasible: false,
      routeAssessment:
        "corp_recently_compromised_score_remote_requires_reprotection",
    });
  restore(previous);
  expect(decide(previous).action.type).toBe("end_turn");
  const { action } = decide(cp);
  expect(
    unsafe.some((project) => project.actionIds?.includes(action.actionId)),
  ).toBe(false);
});
it("preserves the native funded terminal-defense reserve before a nonterminal score", () => {
  const cp = fixture(22, 322);
  restore(cp);
  const { plan } = decide(cp);
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(
    plan.portfolio.some(
      (p) =>
        p.moduleId === "corp.score_agenda" &&
        p.viability === "blocked" &&
        p.evidenceCodes.some((e) =>
          e.startsWith("corp_same_turn_score_consumes_funded_defense_reserve:"),
        ),
    ),
  ).toBe(true);
});
it("keeps the native immediate winning install available with zero liquid credits", () => {
  const cp = fixture(33, 330);
  expect(cp.input.playerView.own.credits).toBe(0);
  restore(cp);
  const { result, action, plan } = decide(cp);
  expect(action.type).toBe("install_card");
  const agenda = cp.input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === action.source,
  )!;
  expect(agenda.type).toBe("agenda");
  expect(
    cp.input.playerView.own.agendaPoints + agenda.agendaPoints!,
  ).toBeGreaterThanOrEqual(cp.input.playerView.agendaPointsToWin);
  expect(action.payload?.cardId).toBe(agenda.instanceId);
  expect(plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(plan.priority?.effectiveClass).toBe("P1");
  let state = cp.state;
  const initial = structuredClone(state);
  for (let n = 0; n < 8 && !state.winner; n++) {
    const input =
      n === 0
        ? cp.input
        : buildAiDecisionInput(state, "corp", {
            ownDeckSnapshot: cp.input.ownDeckSnapshot!,
            difficulty: cp.input.difficulty,
            profileId: cp.input.profileId,
          });
    const decision = n === 0 ? result : chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const step = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(step).toBeDefined();
    expect(step.type).not.toBe("end_turn");
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: step.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!applied.ok) throw Error(applied.error.message);
    state = applied.state;
  }
  expect(state.winner).toBe("corp");
  expect(state.corp.scoreArea).toContain(agenda.instanceId);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (!replay.ok) throw Error("Native winning score replay failed");
  expect(hashGameState(replay.state)).toBe(hashGameState(state));
});
