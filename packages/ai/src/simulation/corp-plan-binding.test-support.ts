import { applyAction, hashState, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect } from "vitest";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../evaluation/decision-checkpoints/runtime-checkpoint";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import {
  buildAiDecisionInput,
  selectAiDecisionSideForState,
} from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import type { AiSimulationDecisionCheckpointCapture } from "./ai-simulation-config";
import { requireCorpDomain } from "./corp-ice-competition";
import { simulationEngineRuntimeOptions } from "./engine-selection";

type Capture = {
  frame: AiSimulationDecisionCheckpointCapture;
  memory: AiRuntimeCheckpointV1;
};
type Scenario =
  | "original"
  | { clicks: 1; forcedInstall?: string }
  | { afterFirst: { credits: number; clicks: 1 | 2 } }
  | "covered"
  | "last_click"
  | "already_terminal"
  | "unfunded"
  | "other_top"
  | "time_left"
  | "draw";

// Only fixture setup touches R&D order. No hidden card enters the decision.
function runnerOnFour(state: GameState) {
  const id = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === 432,
  )!;
  removeFromAllZones(state, id);
  state.runner.scoreArea.push(id);
  Object.assign(state.cardInstances[id]!, {
    faceup: true,
    rezzed: false,
    zone: { side: "runner", zone: "scoreArea" },
  });
}

function putOnTop(state: GameState, definition: number) {
  const deck = state.corp.rd;
  const i = deck.findIndex(
    (id) => state.cardInstances[id]!.definitionId === definition,
  );
  expect(i).toBeGreaterThanOrEqual(0);
  [deck[0], deck[i]] = [deck[i]!, deck[0]!];
}

// Synthetic change at the decision boundary, not a claimed effect of
// installing Crystal Wall. The prior economic action stays legal.
function changeExposure(state: GameState, scenario: Scenario) {
  if (scenario !== "already_terminal") runnerOnFour(state);
  if (scenario === "unfunded") state.corp.credits = 3;
  if (scenario === "covered") return;
  const rd = state.corp.servers.find((s) => s.id === "rd")!;
  expect(rd.ice).toHaveLength(1);
  const id = rd.ice[0]!;
  expect(state.cardInstances[id]!.definitionId).toBe(444);
  removeFromAllZones(state, id);
  state.corp.archives.push(id);
  Object.assign(state.cardInstances[id]!, {
    faceup: false,
    rezzed: false,
    zone: { side: "corp", zone: "archives" },
  });
  if (scenario === "other_top") putOnTop(state, 502);
}

export function openingLine(
  corp: Capture,
  runner: Capture,
  scenario: Scenario,
  releaseAtFour = false,
) {
  const scope = corp.frame.input.decisionId.split(":")[0]!;
  let state = structuredClone(corp.frame.state);
  if (scenario === "already_terminal") runnerOnFour(state);
  if (typeof scenario === "object") {
    if ("clicks" in scenario) state.corp.clicks = scenario.clicks;
  } else if (scenario === "draw") {
    runnerOnFour(state);
    putOnTop(state, 424);
  } else if (scenario !== "original" && scenario !== "time_left")
    state.corp.clicks = 2;

  function step(index: number, runs: number) {
    if (index === 4 && typeof scenario === "object" && "afterFirst" in scenario)
      Object.assign(state.corp, scenario.afterFirst);
    if (
      index === 4 &&
      typeof scenario === "string" &&
      scenario !== "original" &&
      scenario !== "draw"
    )
      changeExposure(state, scenario);
    expect(validateGameState(state).ok).toBe(true);
    const side = selectAiDecisionSideForState(state).side!;
    const { frame } = side === "corp" ? corp : runner;
    const input = buildAiDecisionInput(state, side, {
      difficulty: "hard",
      decisionId: scope + ":" + index + ":" + side,
      actionNumber: index,
      ownDeckSnapshot: frame.deckSnapshot,
      ...(side === "corp" ? { corpRankingProbe: {} } : {}),
    });
    if (index === 4 && releaseAtFour) {
      // Isolate only the executed turn binding. Keep the resident plans,
      // their owners and the rest of the two actors' memory intact.
      const memory = exportAiRuntimeCheckpoint(
        input,
        frame.deckSnapshot.deckSnapshotId,
      );
      const portfolio = memory.residentPlanPortfolio!;
      expect(portfolio.turnPlanCommitment?.status).toBe("active");
      expect(portfolio.turnPlanExecutionLease).toBeDefined();
      delete portfolio.turnPlanCommitment;
      delete portfolio.turnPlanExecutionLease;
      restoreAiRuntimeCheckpoint(
        input,
        frame.deckSnapshot.deckSnapshotId,
        memory,
        { preserveLiveCommitment: true },
      );
    }
    const main = side === "corp" && state.timingPoint === "corp_action.main";
    const probe: CorpAgendaProbe = { strategy: {} };
    const draw = scenario === "draw" && index === 4;
    // The defense probes ask what survives a specific central attack.
    // Keep the unmodified reference game and every run reaction autonomous.
    const attack =
      side === "runner" &&
      scenario !== "original" &&
      scenario !== "draw" &&
      state.timingPoint === "runner_action.main"
        ? runs === 0
          ? "rd"
          : "hq"
        : undefined;
    const runsAtTarget = attack
      ? input.legalActions.filter(
          (a) => a.type === "start_run" && a.payload?.serverId === attack,
        )
      : [];
    if (attack) expect(runsAtTarget).toHaveLength(1);
    const forced =
      index === 3 && typeof scenario === "object" && "clicks" in scenario
        ? scenario.forcedInstall
        : undefined;
    const decision =
      draw || forced || attack
        ? undefined
        : chooseAiAction(input, {
            ...simulationEngineRuntimeOptions(state, side),
            ...(main ? { corpAgendaProbe: probe } : {}),
          });
    const action = input.legalActions.find((a) =>
      draw
        ? a.type === "draw_card"
        : a.actionId ===
          (forced ?? runsAtTarget[0]?.actionId ?? decision!.actionId),
    )!;
    if (forced) expect(action.type).toBe("install_card");
    const domain = main && decision ? requireCorpDomain(probe.strategy!) : null;
    const resolution = probe.resolution;
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "ai-sim-" + index,
      ...(decision?.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
    return {
      action: action.type,
      actionId: action.actionId,
      source: action.source,
      provisional:
        decision?.decisionDebug?.planFirstDecision?.turnPlanning
          ?.shadowComparison?.liveActionId,
      fort: action.payload?.serverId,
      credits: state.corp.credits,
      hash: hashState(state),
      domain,
      resolution,
      continuation:
        decision?.decisionDebug?.planFirstDecision?.turnPlanning?.commitment
          ?.continuation,
      view: input.playerView,
      applied: domain?.search.heads.find(
        (h) =>
          resolution?.kind === "plan" && h.candidate === resolution.candidateId,
      ),
      searched: domain?.search.heads.find(
        (h) => h.candidate === domain.search.selected,
      ),
    };
  }
  releaseAiMatchRuntime(scope);
  try {
    for (const { frame, memory } of [corp, runner]) {
      restoreAiRuntimeCheckpoint(
        frame.input,
        frame.deckSnapshot.deckSnapshotId,
        memory,
        { preserveLiveCommitment: true },
      );
    }
    const rows = [];
    // Stop after the reference's first two runs, the stressed first run,
    // or the first response to the controlled draw.
    const expectedRuns =
      scenario === "original" ||
      (typeof scenario === "object" && "afterFirst" in scenario)
        ? 2
        : scenario === "draw"
          ? 0
          : 1;
    let runs = 0;
    for (let i = 3; i <= 15 && !state.winner; i++) {
      const row = step(i, runs);
      rows.push(row);
      if (row.action === "start_run") {
        expect(row.fort).toBe(runs === 0 ? "rd" : "hq");
        runs++;
      }
      if (i >= 5 && runs === expectedRuns && !state.run) break;
    }
    expect(runs).toBe(expectedRuns);
    expect(validateGameState(state).ok).toBe(true);
    expect(state.run).toBeFalsy();
    return { rows, atFour: rows[1]!, winner: state.winner };
  } finally {
    releaseAiMatchRuntime(scope);
  }
}
