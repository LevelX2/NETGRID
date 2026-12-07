import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { corpConditionalScoreCreditProfile } from "../../runtime/corp-canonical-credit-facts";
import { corpSpendConsumesKnownCentralRezReserve } from "../defense/corp-defense-domain-signals";
import {
  scoreCheckpoint,
  scoreCheckpointDecision,
  applyScoreCheckpointDecision,
  expectScoreCheckpointReplay,
} from "./score-checkpoint.native.test-support";

afterEach(resetResidentPlanPortfolioMemory);
const reservePosition = "cp-meta571-r2-g39-conditional-score-reserve";

function conditionalProjects(
  result: ReturnType<typeof scoreCheckpointDecision>,
  input: ReturnType<typeof scoreCheckpoint>["input"],
) {
  const conditionalAgendas = new Set(
    input.playerView.own.gripOrHq
      .filter(
        (c) =>
          c.type === "agenda" &&
          corpConditionalScoreCreditProfile(c.definitionId),
      )
      .map((c) => c.instanceId),
  );
  return result.portfolio.instances
    .filter((p) => p.moduleId === "corp.score_agenda")
    .map((p) => (p.moduleState as { signal: CorpScoreProjectSignal }).signal)
    .filter(
      (p) => conditionalAgendas.has(p.agendaInstanceId!) && p.sameTurnCloseout,
    );
}

function ongoingScoreProject(
  input: ReturnType<typeof scoreCheckpoint>["input"],
) {
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const root = portfolio.instances.find(
    (p) => p.instanceId === portfolio.rootForegroundInstanceId,
  )!;
  expect(root.moduleId).toBe("corp.score_agenda");
  return (root.moduleState as { signal: CorpScoreProjectSignal }).signal;
}

it("preserves the terminal central rez claim through the actual conditional score balance", () => {
  const { input } = scoreCheckpoint(reservePosition);
  const ongoing = ongoingScoreProject(input);
  const result = scoreCheckpointDecision(input);
  const projects = conditionalProjects(result, input);
  expect(projects.length).toBeGreaterThan(0);
  for (const project of projects) {
    const profile = corpConditionalScoreCreditProfile(
      project.agendaDefinitionId,
    )!;
    const horizon = project.sameTurnConversionCreditHorizon!;
    const cost = project.sameTurnConversionResourceCost!;
    expect(project.terminalScore).toBe(false);
    expect(horizon.stateVersion).toBe(input.playerView.stateVersion);
    expect(cost.stateVersion).toBe(input.playerView.stateVersion);
    expect(horizon.creditsBeforeScorePayout).toBeGreaterThanOrEqual(0);
    expect(horizon.creditsBeforeScorePayout).toBeLessThan(profile.threshold);
    expect(cost.clicks).toBe(input.playerView.own.clicks);
    const claim = {
      kind: "funded_terminal_score_admission" as const,
      leavingHqCardId: project.agendaInstanceId!,
    };
    expect(
      corpSpendConsumesKnownCentralRezReserve(
        input,
        undefined,
        horizon.creditsBeforeScorePayout,
        0,
        claim,
      ),
    ).toBe(false);
    // Below the actual printed threshold this score erases its liquid balance.
    expect(
      corpSpendConsumesKnownCentralRezReserve(input, undefined, 0, 0, claim),
    ).toBe(true);
    expect(project.feasible).toBe(false);
    expect(project.actionIds?.includes(result.action.actionId)).toBe(false);
  }
  const continuation = projects.find(
    (p) =>
      p.agendaInstanceId === ongoing.agendaInstanceId &&
      p.serverId === ongoing.serverId,
  )!;
  expect(continuation).toBeDefined();
  expect(continuation.routeAssessment).toBe(
    "corp_same_turn_score_consumes_funded_defense_reserve",
  );
});

it.each([-1, 0] as const)(
  "revalidates the same nonterminal route at the actual score credit threshold: offset %s",
  (offset) => {
    const base = scoreCheckpoint(reservePosition);
    const ongoing = ongoingScoreProject(base.input);
    const baseline = conditionalProjects(
      scoreCheckpointDecision(base.input),
      base.input,
    ).find(
      (p) =>
        p.agendaInstanceId === ongoing.agendaInstanceId &&
        p.serverId === ongoing.serverId,
    )!;
    expect(baseline).toBeDefined();
    const profile = corpConditionalScoreCreditProfile(
      baseline.agendaDefinitionId,
    )!;
    const cost = baseline.sameTurnConversionResourceCost!;
    const { input } = scoreCheckpoint(reservePosition, {
      modify: (state) => {
        state.corp.credits = profile.threshold + cost.credits + offset;
      },
    });
    const current = conditionalProjects(
      scoreCheckpointDecision(input),
      input,
    ).find(
      (p) =>
        p.agendaInstanceId === baseline.agendaInstanceId &&
        p.serverId === baseline.serverId &&
        p.sameTurnConversionResourceCost?.credits === cost.credits,
    )!;
    expect(current).toBeDefined();
    expect(current.sameTurnConversionCreditHorizon).toEqual({
      stateVersion: input.playerView.stateVersion,
      creditsBeforeScorePayout: profile.threshold + offset,
    });
    expect(current.feasible).toBe(offset === 0);
    if (offset < 0)
      expect(current.routeAssessment).toBe(
        "corp_same_turn_score_consumes_funded_defense_reserve",
      );
  },
);

it.each(["cp-meta571-r2-g7-terminal-war", "cp-meta571-r2-g6-funded-war"])(
  "retains safe and terminal score routes in %s",
  (name) => {
    const position = scoreCheckpoint(name);
    const { input } = position;
    const { decision, action, root, plan } = scoreCheckpointDecision(input);
    expect(action.type).toBe("install_card");
    const agenda = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === action.source,
    )!;
    expect(agenda.type).toBe("agenda");
    const profile = corpConditionalScoreCreditProfile(agenda.definitionId)!;
    expect(profile).toBeDefined();
    const terminal =
      input.playerView.own.agendaPoints + agenda.agendaPoints! >=
      input.playerView.agendaPointsToWin;
    expect(root.moduleId).toBe("corp.score_agenda");
    expect(
      (root.moduleState as { signal: CorpScoreProjectSignal }).signal,
    ).toMatchObject({
      agendaInstanceId: agenda.instanceId,
      terminalScore: terminal,
      sameTurnCloseout: true,
    });
    if (terminal) expect(plan.priority?.effectiveClass).toBe("P1");
    let state = position.state;
    const initial = structuredClone(state);
    let creditsBeforeScore: number | undefined;
    for (
      let n = 0;
      n < 12 && !state.corp.scoreArea.includes(agenda.instanceId);
      n++
    ) {
      const currentInput =
        n === 0
          ? input
          : buildAiDecisionInput(state, "corp", {
              ownDeckSnapshot: input.ownDeckSnapshot!,
              difficulty: input.difficulty,
              profileId: input.profileId,
            });
      const selected = n === 0 ? decision : chooseAiAction(currentInput);
      const step = currentInput.legalActions.find(
        (a) => a.actionId === selected.actionId,
      )!;
      expect(step).toBeDefined();
      expect(step.type).not.toBe("end_turn");
      if (step.type === "score_agenda") creditsBeforeScore = state.corp.credits;
      state = applyScoreCheckpointDecision(state, selected);
    }
    expect(state.corp.scoreArea).toContain(agenda.instanceId);
    expect(state.turnSerial).toBe(initial.turnSerial);
    if (terminal) expect(state.winner).toBe("corp");
    else {
      expect(creditsBeforeScore).toBeGreaterThanOrEqual(profile.threshold);
      expect(state.corp.credits).toBe(creditsBeforeScore! + profile.gainAmount);
    }
    expectScoreCheckpointReplay(initial, state);
  },
);
