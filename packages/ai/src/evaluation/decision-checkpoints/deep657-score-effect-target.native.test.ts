import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import type { VisibleCard } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";

afterEach(resetResidentPlanPortfolioMemory);

function native(options?: Parameters<typeof corpVisibleBoardCompanion>[1]) {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "./fixtures/deep657-d55-score-effect-target.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ).checkpoint as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  const position = corpVisibleBoardCompanion(cp.input, options);
  restoreAiRuntimeCheckpoint(
    position.input,
    position.input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  return position;
}
function strength(card: VisibleCard) {
  if (card.rezzed) {
    if (!card.effectiveRunQuote)
      throw Error("Missing current rezzed ICE strength");
    return card.effectiveRunQuote.effectiveStrength;
  }
  if (!card.effectivePostRezRunQuote?.complete)
    throw Error("Missing current post-rez ICE strength");
  return card.effectivePostRezRunQuote.effectiveRunQuote.effectiveStrength;
}
function score(position: ReturnType<typeof native>) {
  const { state, input } = position;
  const before = JSON.stringify(input);
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(JSON.stringify(input)).toBe(before);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("score_agenda");
  const agenda = input.playerView.servers
    .flatMap((s) => s.root)
    .find((c) => c.instanceId === action.source)!;
  expect(agenda.type).toBe("agenda");
  expect(agenda.advancementCounters!).toBeGreaterThanOrEqual(
    agenda.advancementRequirement!,
  );
  const plan = decision.decisionDebug!.planFirstDecision!;
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  expect(
    portfolio.instances.find((p) => p.instanceId === plan.rootPlanInstanceId)
      ?.moduleId,
  ).toBe("corp.score_agenda");
  expect(plan.leafExecutorInstanceId).toBe(portfolio.executorInstanceId);
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    capabilityId: "score_agenda",
    planInstanceId: plan.leafExecutorInstanceId,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.corp.scoreArea).toContain(agenda.instanceId);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (!replay.ok) throw Error("Score-effect replay failed");
  expect(hashGameState(replay.state)).toBe(hashGameState(result.state));
  return { action, agenda, plan, after: result.state };
}

it("uses a presently effective fort-strength variant under the native score owner", () => {
  const position = native();
  const { action, agenda, after } = score(position);
  const target = position.input.playerView.servers.find(
    (s) => s.id === action.payload!.selectedServerId,
  )!;
  expect(target.ice.length).toBeGreaterThan(0);
  const effect = planningCardByDefinitionId(agenda.definitionId!)!.engine
    .scoredAgenda!;
  if (effect.kind !== "choose_fort_ice_strength_bonus")
    throw Error("Expected the actual fort-strength score capability");
  const next = getPlayerView(after, "corp");
  for (const server of position.input.playerView.servers)
    for (const ice of server.ice) {
      const current = next.servers
        .find((s) => s.id === server.id)!
        .ice.find((c) => c.instanceId === ice.instanceId)!;
      expect(strength(current)).toBe(
        strength(ice) + (server.id === target.id ? effect.amount : 0),
      );
    }
});

it("still scores when every fort currently has zero ICE in an explicit prospective companion", () => {
  const position = native({
    modify: (state) => {
      for (const id of state.corp.servers.flatMap((s) => [...s.ice])) {
        removeFromAllZones(state, id);
        Object.assign(state.cardInstances[id]!, {
          zone: { side: "corp", zone: "archives" },
          rezzed: false,
          faceup: true,
        });
        state.corp.archives.push(id);
      }
    },
  });
  expect(
    position.input.playerView.servers.every((s) => s.ice.length === 0),
  ).toBe(true);
  score(position);
});

it("does not value future strength after an immediate win in an explicit terminal companion", () => {
  const baseline = native();
  const ready = baseline.input.playerView.servers
    .flatMap((s) => s.root)
    .find((c) => c.type === "agenda")!;
  const position = native({
    modify: (state) => {
      state.corpBonusAgendaPoints =
        baseline.input.playerView.agendaPointsToWin - ready.agendaPoints!;
    },
  });
  const { after, plan } = score(position);
  expect(plan.priority?.effectiveClass).toBe("P1");
  expect(after.winner).toBe("corp");
});

it("fails closed for a prospective score-strength variant with no bound selected fort", () => {
  score(native());
  const { input } = native();
  const actions = input.legalActions.filter((a) => a.type === "score_agenda");
  expect(actions.length).toBeGreaterThan(0);
  for (const action of actions) delete action.payload!.selectedServerId;
  expect(() => chooseAiAction(input)).toThrow(/missing_action_semantics/);
});
