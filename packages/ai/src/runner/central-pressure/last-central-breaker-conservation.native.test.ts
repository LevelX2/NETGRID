import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { afterEach, expect, it } from "vitest";
import type { AiDecision, GameState, LegalAction } from "@netgrid/shared";

import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { standardSnapshot } from "../../simulation/rd-express.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";

afterEach(resetResidentPlanPortfolioMemory);
const corp = standardSnapshot("standard_corp_chrome_rush_bureau");
const runner = standardSnapshot("standard_runner_trq11_a3_2");

function step(state: GameState, action: LegalAction, decision?: AiDecision) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision?.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

function action(state: GameState, type: LegalAction["type"], server?: string) {
  const found = getLegalActions(state, state.activeSide).find(
    (a) => a.type === type && (!server || a.payload?.serverId === server),
  );
  expect(found, `missing ${type} for ${state.timingPoint}`).toBeDefined();
  return found!;
}

function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "normal",
    ownDeckSnapshot: runner,
  });
  const result = chooseAiAction(input);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { input, result };
}

function finishRun(start: GameState) {
  let state = start;
  let broken = false;
  let accessed = false;
  for (let n = 0; state.run && n < 20; n++) {
    if (state.activeSide === "corp") {
      state = step(state, action(state, "decline_rez"));
      continue;
    }
    const { input, result } = decide(state);
    const chosen = input.legalActions.find(
      (a) => a.actionId === result.actionId,
    );
    expect(chosen).toBeDefined();
    if (chosen!.type === "break_subroutine") {
      expectCurrentPlanBinding(input, result, {
        root: "runner.pressure_central",
        executor: "runner.convert_run_window",
      });
      broken = true;
    }
    accessed ||= chosen!.type === "access_card";
    state = step(state, chosen!, result);
  }
  expect(state.run).toBeUndefined();
  expect(accessed).toBe(true);
  return { state, broken };
}

function position(spare: "heap" | "stack") {
  let state = createGameAfterSetup({
    seed: "single-hq-peek-last-response",
    runnerDeck: {
      id: runner.sourceDeckId,
      side: "runner",
      name: runner.name,
      identity: runner.identityCardId,
      cards: runner.cards.map(({ cardId, quantity }) => ({
        id: cardId,
        quantity,
      })),
    },
    corpDeck: {
      id: corp.sourceDeckId,
      side: "corp",
      name: corp.name,
      identity: corp.identityCardId,
      cards: corp.cards.map(({ cardId, quantity }) => ({
        id: cardId,
        quantity,
      })),
    },
  });
  state = step(state, action(state, "mandatory_draw"));
  const top = state.corp.rd.find(
    (id) => state.cardInstances[id]?.definitionId === 491,
  )!;
  expect(top).toBeDefined();
  state.corp.rd = [top, ...state.corp.rd.filter((id) => id !== top)];
  const fixture = RealEngineFixtureBuilder.forState(state);
  fixture
    .withCorpHqSize(5)
    .withRunnerCredits(14)
    .withRunnerProgramInstalled(35);
  state.runner.memoryUsed = 2;
  const second = Object.values(state.cardInstances).find(
    (card) =>
      card.definitionId === 35 &&
      !state.runner.rig.programs.includes(card.instanceId),
  )!;
  removeFromAllZones(state, second.instanceId);
  state.runner[spare].push(second.instanceId);
  second.zone = { side: "runner", zone: spare };
  second.faceup = spare === "heap";
  second.rezzed = false;
  state = step(state, action(state, "end_turn"));
  const opening = step(state, action(state, "start_run", "rd"));
  state = finishRun(opening).state;
  expect(state.corp.rd[0]).toBe(top);
  // Controlled fixture change after a real, retained R&D observation.
  const protectedBoard = RealEngineFixtureBuilder.forState(state);
  protectedBoard
    .withRezzedCorpIceOnServer("hq", 456)
    .withRezzedCorpIceOnServer("rd", 491);
  state.runner.clicks = 4;
  expect(validateGameState(state)).toMatchObject({ ok: true });
  resetResidentPlanPortfolioMemory();
  return state;
}

it.each(["heap", "stack"] as const)(
  "preserves the last answer for R&D against a single HQ peek (spare in %s)",
  (spare) => {
    const initial = position(spare);
    const { input, result } = decide(initial);
    const hq = input.legalActions.find(
      (a) => a.payload?.serverId === "hq" && a.type === "start_run",
    )!;
    const rd = input.legalActions.find(
      (a) => a.payload?.serverId === "rd" && a.type === "start_run",
    )!;
    const breaker = initial.runner.rig.programs[0]!;
    const targets = evaluateRunnerRunTargets({ input });
    for (const offer of [hq, rd]) {
      expect(
        targets.find((target) => target.actionId === offer.actionId),
      ).toMatchObject({
        routeQuote: { reachability: "guaranteed_access" },
        guaranteedRunEndTrashSourceIds: [breaker],
      });
    }
    let final: GameState;
    if (spare === "heap") {
      expect(result.actionId).not.toBe(hq.actionId);
      expect(
        result.decisionDebug?.planFirstDecision?.dispositions,
      ).toContainEqual(
        expect.objectContaining({
          actionId: hq.actionId,
          ownerModuleId: "runner.pressure_central",
          disposition: "explicitly_nonproductive",
        }),
      );
      const selected = input.legalActions.find(
        (a) => a.actionId === result.actionId,
      )!;
      final = step(initial, selected, result);
      expect(final.runner.rig.programs).toContain(breaker);
      expect(final.run).toBeUndefined();
    } else {
      const bound = expectCurrentPlanBinding(input, result, {
        root: "runner.pressure_central",
        executor: "runner.pressure_central",
      });
      expect(bound.action.actionId).toBe(hq.actionId);
      const completed = finishRun(step(initial, bound.action, result));
      expect(completed.broken).toBe(true);
      final = completed.state;
      expect(final.runner.heap).toContain(breaker);
      expect(
        final.runner.stack.filter(
          (id) => final.cardInstances[id]?.definitionId === 35,
        ),
      ).toHaveLength(1);
    }
    const replay = replayEvents(
      initial,
      final.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(final));
  },
);
