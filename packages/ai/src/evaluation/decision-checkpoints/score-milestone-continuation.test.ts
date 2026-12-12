import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { applyAction, hashGameState, replayEvents } from "@netgrid/engine";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const advanceJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-score-continuity-known-426-d137.json",
    import.meta.url,
  ),
);
const installJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-score-continuity-known-427-d412.json",
    import.meta.url,
  ),
);

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  [
    "426 D137 before the D138 hand-management interruption",
    advanceJson,
    "advance_card",
    "score.advance_card",
  ],
  [
    "427 D412 before the D413 sibling protection draw",
    installJson,
    "install_card",
    "install.card",
  ],
] as const)(
  "revalidates unfinished score work at %s",
  (_label, json, actionType, semanticActionType) => {
    const capture = structuredClone(json) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    const { state, input } = corpVisibleBoardCompanion(capture.input);
    const initial = structuredClone(state);
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      capture.runtime,
    );
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action).toBeDefined();
    expect(action.type).toBe(actionType);
    const plan = decision.decisionDebug!.planFirstDecision!;
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const root = portfolio.instances.find(
      (p) => p.instanceId === plan.rootPlanInstanceId,
    )!;
    expect(root.moduleId).toBe("corp.score_agenda");
    expect(
      (root.moduleState as { signal: CorpScoreProjectSignal }).signal
        .agendaInstanceId,
    ).toBe(action.source);
    expect(plan.leafExecutorInstanceId).toBe(portfolio.executorInstanceId);
    expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.leafExecutorInstanceId,
    });
    const line = plan.turnPlanning?.selectedLine;
    expect(line?.phases[0]).toMatchObject({
      rootModuleId: "corp.score_agenda",
      nodes: expect.arrayContaining([
        expect.objectContaining({
          semanticActionType,
        }),
      ]),
    });
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!applied.ok) throw Error(applied.error.message);
    if (action.type === "advance_card")
      expect(
        applied.state.cardInstances[action.source]!.advancementCounters,
      ).toBe(
        (state.cardInstances[action.source]!.advancementCounters ?? 0) + 1,
      );
    else
      expect(applied.state.corp.servers.flatMap((s) => s.root)).toContain(
        action.source,
      );
    const replay = replayEvents(
      initial,
      applied.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (!replay.ok) throw Error("Native score milestone replay failed");
    expect(hashGameState(replay.state)).toBe(hashGameState(applied.state));
  },
);
