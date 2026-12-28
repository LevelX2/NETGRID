import { applyAction, getLegalActions, getPlayerView, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { afterEach, describe, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-f450-10311-followup-theorem-proof-167.json";
import { buildAiDecisionInput, chooseAiAction } from "../../index";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { runnerInstalledAgendaScoreSignals, sanitizeInstalledAgendaScoreQuotes } from "./installed-agenda-signals";
import type { AiDecisionCheckpointV1 } from "../../evaluation/decision-checkpoints/checkpoint-types";

afterEach(resetResidentPlanPortfolioMemory);

const fixture = checkpoint as unknown as AiDecisionCheckpointV1;
const scoreModule = "runner.score_installed_agenda";

function position(clicks: number, tag: number, copies: number): GameState {
  const state = structuredClone(fixture.engine.testOnlyGameState);
  state.matchId += `-installed-score-${clicks}-${tag}-${copies}`;
  state.eventLog = structuredClone(fixture.engine.eventPrefix);
  state.runner.clicks = clicks;
  state.runner.tags = tag;
  if (copies === 2) {
    const first = state.runner.rig.programs.find(
      (id) =>
        state.cardInstances[id]?.installedAsRunnerProgram?.scoreAsAgendaAction,
    )!;
    const second = state.corp.rd.pop()!;
    state.cardInstances[second] = {
      ...structuredClone(state.cardInstances[first]!),
      instanceId: second,
    };
    state.runner.rig.programs.push(second);
    state.runner.memoryLimit += 2;
    state.runner.memoryUsed += 2;
  }
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: fixture.deckSnapshot,
  });
  const decision = chooseAiAction(input);
  const planning = decision.decisionDebug!.planFirstDecision!.turnPlanning!;
  const line = planning.consideredLines!.find(
    (l) => l.lineId === planning.selectedLine.lineId,
  )!;
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const head = planning.heads.find(
    (h) => h.actionId === action.actionId && h.selectedInLine,
  )!;
  return { action, input, decision, head, line, planning };
}

function score(state: GameState, selected = decide(state)) {
  const { action, input, decision, head } = selected;
  expect(head.moduleId).toBe(scoreModule);
  expect(head.assessment?.effectivePriorityClass).toBe("P1");
  expect(action.payload?.cardImplementationScoresSourceAsAgenda).toBe(true);
  const native = getLegalActions(state, "runner").filter(
    (offer) => offer.actionId === action.actionId,
  );
  expect(native).toHaveLength(1);
  const source = native[0]!.source;
  expect(state.runner.rig.programs).toContain(source);
  expect(state.cardInstances[source]!.installedAsRunnerProgram?.scoreAsAgendaAction).toBeTruthy();
  expect(state.cardInstances[source]!.owner).toBe("corp");
  expect(action.source).toBe(publicInstallationOf(state, source));
  expect(action.source).not.toBe(source);
  expect(native[0]!.expiresAtStateVersion).toBe(state.stateVersion);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: input.playerView.stateVersion,
    ...(decision.selectedChoices ? { selectedChoices: decision.selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.runner.scoreArea).toContain(source);
  expect(result.state.runner.rig.programs).not.toContain(source);
  return result.state;
}

describe("installed agenda scoring through the Runner turn planner", () => {
  it("wins with two installed agendas and two clicks while tag removal is legal", () => {
    const start = position(2, 1, 2);
    const ids = start.runner.rig.programs.filter(
      (id) =>
        start.cardInstances[id]?.installedAsRunnerProgram?.scoreAsAgendaAction,
    );
    expect(
      getPlayerView(start, "runner").legalActions.some(
        (a) => a.type === "remove_tag",
      ),
    ).toBe(true);
    const selected = decide(start);
    const quotes = selected.input.runnerInstalledAgendaScoreQuotes!;
    expect(quotes).toHaveLength(2);
    const publicRefs = ids.map((id) => publicInstallationOf(start, id));
    expect(new Set(publicRefs).size).toBe(2);
    expect(new Set(quotes.map((quote) => quote.sourceCardInstanceId))).toEqual(new Set(publicRefs));
    for (const quote of quotes) {
      expect(quote.stateVersion).toBe(start.stateVersion);
      expect(quote.winningSources).toEqual([
        quote.sourceCardInstanceId,
        publicRefs.find((id) => id !== quote.sourceCardInstanceId),
      ]);
    }
    const first = score(start, selected);
    expect(first.winner).toBeNull();
    expect(first.runner.clicks).toBe(1);
    expect(first.runner.memoryUsed).toBe(start.runner.memoryUsed - 2);
    const final = decide(first);
    const remaining = ids.filter((id) => first.runner.rig.programs.includes(id));
    expect(remaining).toHaveLength(1);
    expect(final.action.source).toBe(publicInstallationOf(first, remaining[0]!));
    expect(final.input.runnerInstalledAgendaScoreQuotes).toEqual([
      expect.objectContaining({
        stateVersion: first.stateVersion,
        winningSources: [final.action.source],
      }),
    ]);
    expect(final.line.stopReason).toBe("projected_game_end");
    const end = score(first, final);
    expect(end.winner).toBe("runner");
    expect(end.runner.tags).toBe(1);
    expect(end.runner.clicks).toBe(0);
    expect(end.runner.memoryUsed).toBe(start.runner.memoryUsed - 4);
    expect(end.runner.scoreArea).toEqual(expect.arrayContaining(ids));
    expect(getPlayerView(end, "runner").own.agendaPoints).toBe(8);
  });

  it("cannot claim the two-source win with only one click", () => {
    const { planning, action } = decide(position(1, 1, 2));
    const heads = planning.heads.filter((h) => h.moduleId === scoreModule);
    expect(heads).toHaveLength(2);
    expect(
      heads.every((h) => h.assessment?.effectivePriorityClass === "P3"),
    ).toBe(true);
    expect(action.type).toBe("remove_tag");
  });

  it("counts a nonwinning conversion once as agenda progress", () => {
    const { head, line } = decide(position(1, 0, 1));
    expect(head.moduleId).toBe(scoreModule);
    expect(line.evaluationValues.agenda_progress).toBe(
      head.assessment?.withinClassValue,
    );
    expect(line.evaluationValues.terminal_outcome).toBeUndefined();
  });

  it("uses the effective score of the instance and skips cleanup on an immediate win", () => {
    const state = position(1, 1, 1);
    const source = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]?.installedAsRunnerProgram,
    )!;
    state.cardInstances[source]!.counters = { agenda: 2 };
    const selected = decide(state);
    const { head, line } = selected;
    expect(head.moduleId).toBe(scoreModule);
    expect(
      selected.input.runnerInstalledAgendaScoreQuotes?.[0]?.agendaPoints,
    ).toBe(5);
    expect(line.stopReason).toBe("projected_game_end");
    expect(line.evaluationValues.terminal_outcome).toBe(
      head.assessment?.withinClassValue,
    );
    expect(line.evaluationValues.hand_quality).toBeUndefined();
    const end = score(state, selected);
    expect(end.winner).toBe("runner");
    expect(getPlayerView(end, "runner").own.agendaPoints).toBe(7);
  });

  it("examines both scoring orders and chooses the immediate win over two clicks", () => {
    const start = position(2, 1, 2);
    const id = start.runner.rig.programs.find(
      (id) => start.cardInstances[id]?.installedAsRunnerProgram?.scoreAsAgendaAction,
    )!;
    start.cardInstances[id]!.counters = { agenda: 2 };
    const selected = decide(start);
    const offers = selected.input.runnerInstalledAgendaScoreQuotes!;
    expect(offers.map((q) => q.winningSources.length).sort()).toEqual([1, 2]);
    for (const q of offers)
      expect(selected.planning.consideredLines!.some(
        (line) => line.steps[0]?.actionId === q.actionId,
      )).toBe(true);
    expect(score(start, selected).winner).toBe("runner");
  });

  it("binds the current interpretation in either order and rejects a different command", () => {
    const input = buildAiDecisionInput(position(1, 0, 1), "runner", {
      ownDeckSnapshot: fixture.deckSnapshot,
    });
    const [offer] = input.runnerInstalledAgendaScoreQuotes!;
    const current = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
    }).find((c) => c.actionId === offer!.actionId)!;
    const wrong = { ...current, actionType: "end_turn" };
    for (const group of [[current, wrong], [wrong, current]])
      expect(runnerInstalledAgendaScoreSignals(input, group)).toMatchObject([
        { actionId: current.actionId, sourceCardInstanceId: current.sourceCardInstanceId },
      ]);
    expect(() => runnerInstalledAgendaScoreSignals(input, [wrong])).toThrow();
  });

  it("binds the private score proof to the current source, distinct visible copies and state version", () => {
    const state = position(2, 1, 2);
    const input = buildAiDecisionInput(state, "runner", {
      ownDeckSnapshot: fixture.deckSnapshot,
    });
    const quotes = input.runnerInstalledAgendaScoreQuotes!;
    const [head, other] = quotes;
    for (const change of [
      {
        winningSources: [
          head!.sourceCardInstanceId,
          head!.sourceCardInstanceId,
        ],
      },
      { winningSources: [head!.sourceCardInstanceId, state.corp.rd[0]!] },
      { sourceCardInstanceId: other!.sourceCardInstanceId },
      { stateVersion: state.stateVersion - 1 },
    ])
      expect(() =>
        sanitizeInstalledAgendaScoreQuotes(input, [
          { ...head!, ...change },
          other!,
        ]),
      ).toThrow();
    for (const side of ["runner", "corp"] as const) {
      expect(getPlayerView(state, side)).not.toHaveProperty(
        "runnerInstalledAgendaScoreQuotes",
      );
    }
  });
});
