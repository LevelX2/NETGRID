import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { corpLastDrawScoreConsumesCurrentClicks } from "../../corp/score/corp-score-funding";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { applyAction, getLegalActions, hashGameState, replayEvents } from "@netgrid/engine";
import { buildAiDecisionInput, selectAiDecisionSideForState } from "../../runtime/ai-decision-input";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const checkpoint: unknown = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-g31-d470.json",
      import.meta.url,
    ),
    "utf8",
  ),
);

it("finishes the actual last score window through mandatory draw before deck exhaustion", () => {
  const capture = structuredClone(checkpoint) as { input: AiDecisionInputWithDeckCapabilities; runtime: AiRuntimeCheckpointV1 };
  const position = corpVisibleBoardCompanion(capture.input);
  let state = position.state;
  const initial = structuredClone(state);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(position.input, capture.input.ownDeckSnapshot!.deckSnapshotId, capture.runtime);
  const steps: string[] = [];
  for (let n = 0; n < 20 && !state.winner; n++) {
    const { side } = selectAiDecisionSideForState(state);
    if (!side) throw Error(`Missing native decision side at ${state.timingPoint}`);
    const legal = getLegalActions(state, side);
    let actionId: string;
    let selectedChoices: Record<string, unknown> | undefined;
    if (side === "runner") {
      // Declared passive opponent; the proof concerns the Corp deadline and
      // its actual clicks, payments and mandatory draw, not a match win rate.
      const end = legal.find(a => a.type === "end_turn");
      if (!end) throw Error(`Unexpected opponent window ${state.timingPoint}`);
      actionId = end.actionId;
    } else {
      const input = buildAiDecisionInput(state, side, { ownDeckSnapshot: capture.input.ownDeckSnapshot!,
        difficulty: capture.input.difficulty, profileId: capture.input.profileId });
      const decision = chooseAiAction(input);
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      expect(decision.actionId).toBeDefined();
      actionId = decision.actionId!;
      selectedChoices = decision.selectedChoices;
    }
    steps.push(legal.find(a => a.actionId === actionId)!.type);
    const result = applyAction(state, { matchId: state.matchId, side, actionId,
      clientKnownStateVersion: state.stateVersion, ...(selectedChoices ? { selectedChoices } : {}) });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
  }
  expect(steps[0]).toBe("advance_card");
  expect(steps).toContain("mandatory_draw");
  expect(state.winner, JSON.stringify(steps)).toBe("corp");
  expect(state.corp.rd).toHaveLength(0);
  const replay = replayEvents(initial, state.eventLog.slice(initial.eventLog.length));
  if (!replay.ok) throw Error("Native deadline replay failed");
  expect(hashGameState(replay.state)).toBe(hashGameState(state));
});

it("continues the installed matchpoint agenda within its last viable draw horizon", () => {
  const { input, runtime } = structuredClone(checkpoint) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  expect(input.playerView.own.stackOrRdCount).toBe(1);
  expect(input.playerView.own.credits).toBe(5);
  expect(input.playerView.own.clicks).toBe(2);
  const action = input.legalActions.find((a) => a.type === "advance_card")!;
  expect(chooseAiAction(input)).toMatchObject({
    actionId: action.actionId,
    fallbackUsed: false,
    decisionDebug: {
      planFirstDecision: {
        selectedPlan: { moduleId: "corp.score_agenda" },
        route: {
          actionId: action.actionId,
          stateVersion: input.playerView.stateVersion,
        },
      },
    },
  });
});

it.each(["missing_future", "spare_action", "stale_project"] as const)(
  "does not reserve every current action without the exact last-score capacity proof: %s",
  fault => {
    const { input, runtime } = structuredClone(checkpoint) as {
      input: AiDecisionInputWithDeckCapabilities; runtime: AiRuntimeCheckpointV1;
    };
    restoreAiRuntimeCheckpoint(input, input.ownDeckSnapshot!.deckSnapshotId, runtime);
    chooseAiAction(input);
    const project = residentPlanPortfolioSnapshot(input)!.instances
      .filter(p => p.moduleId === "corp.score_agenda")
      .map(p => (p.moduleState as { signal: CorpScoreProjectSignal }).signal)
      .find(s => s.phase === "advance_agenda" && s.lastDrawScoreSurvival)!;
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      visibleSourceDefinitionsByInstanceId: Object.fromEntries(input.playerView.servers.flatMap(s => s.root).map(c => [c.instanceId, c.definitionId!])),
    });
    expect(corpLastDrawScoreConsumesCurrentClicks(input, project, candidates)).toBe(true);
    if (fault === "missing_future") delete input.playerView.own.corpFutureFlexibleClicks;
    if (fault === "spare_action") input.playerView.own.clicks++;
    if (fault === "stale_project") Object.assign(project, {
      protectionNeed: { ...project.protectionNeed!, observedAtStateVersion: project.protectionNeed!.observedAtStateVersion - 1 },
    });
    expect(corpLastDrawScoreConsumesCurrentClicks(input, project, candidates)).toBe(false);
  },
);

it.each(["open_deadline", "not_winning"])(
  "does not preserve survival priority without the current %s proof",
  (boundary) => {
    const { input, runtime } = structuredClone(checkpoint) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    if (boundary === "open_deadline") input.playerView.own.stackOrRdCount = 20;
    else input.playerView.own.agendaPoints = 0;
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const result = chooseAiAction(input);
    const selected = result.decisionDebug?.planFirstDecision;
    expect(result.fallbackUsed).toBe(false);
    expect(
      selected?.selectedPlan?.moduleId === "corp.score_agenda" &&
        selected.priority?.effectiveClass === "P2",
    ).toBe(false);
  },
);
