import { currentOffer } from "../test-fixtures/current-offer.test-support";
import {
  applyPostSetupDeckOrder,
  type PostSetupDeckOrder,
} from "../evaluation/decision-checkpoints/post-setup-deck-order.test-support";
import { referencesDefaultDeckCard } from "../evaluation/decision-checkpoints/compact-card-reference.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  createGameAfterSetup,
  getLegalActions,
  hashGameState,
} from "@netgrid/engine";
import type { PlayerAction, Side } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import {
  putRunnerCardOnTopOfStack,
  removeEverywhere,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";

type Fixture = {
  gameNumber: number;
  options: Parameters<typeof createGame>[0];
  initialHash: string;
  setupArrangement: PostSetupDeckOrder;
  commands: {
    side: Side;
    applied: Pick<PlayerAction, "actionId" | "selectedChoices">;
    hash: string;
  }[];
  checkpoint: {
    stateVersion: number;
    stateHash: string;
    decisionId: string;
    actionNumber: number;
    profileId: string;
    ownDeckSnapshot: NonNullable<
      Parameters<typeof buildAiDecisionInput>[2]
    >["ownDeckSnapshot"];
    legalActionIds: string[];
    runtime: AiRuntimeCheckpointV1;
  };
};
const fixtures = JSON.parse(
  readFileSync(
    new URL(
      "../../../../data/scenarios/ai-decision-checkpoints/meta-524-original-prefixes.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as Fixture[];
afterEach(resetResidentPlanPortfolioMemory);

// Only these original G6/G18 recorded positions changed their action spelling.
// Keep the original command and target physical identity independent of the current
// public action ID. No other old action may be rebound.
const recordedActionBindings = [
  [6,86,"rj.c1n6.c1n6.c1n6.c2v3.348","rj.c1n6.c1n6.c1n6.installed-position-v2:11.348","pump_breaker","c1n6","c2v3",463,"serverIce","r2",[{"credits":1}],null,348],
  [6,87,"rj.c1n6.c1n6.c1n6.c2v3.348","rj.c1n6.c1n6.c1n6.installed-position-v2:11.348","pump_breaker","c1n6","c2v3",463,"serverIce","r2",[{"credits":1}],null,348],
  [6,88,"r3.c1n6.c1n6.c1n6.c2v3.1.1.347","r3.c1n6.c1n6.c1n6.installed-position-v2:11.1.1.347","break_subroutine","c1n6","c2v3",463,"serverIce","r2",[{"credits":2}],1,347],
  [6,89,"r3.c1n6.c1n6.c1n6.c2v3.0.0.347","r3.c1n6.c1n6.c1n6.installed-position-v2:11.0.0.347","break_subroutine","c1n6","c2v3",463,"serverIce","r2",[{"credits":2}],0,347],
  [6,92,"rj.c1n6.c1n6.c1n6.c2rq.348","rj.c1n6.c1n6.c1n6.installed-position-v2:10.348","pump_breaker","c1n6","c2rq",448,"serverIce","r2",[{"credits":1}],null,348],
  [6,93,"rj.c1n6.c1n6.c1n6.c2rq.348","rj.c1n6.c1n6.c1n6.installed-position-v2:10.348","pump_breaker","c1n6","c2rq",448,"serverIce","r2",[{"credits":1}],null,348],
  [6,94,"rj.c1n6.c1n6.c1n6.c2rq.348","rj.c1n6.c1n6.c1n6.installed-position-v2:10.348","pump_breaker","c1n6","c2rq",448,"serverIce","r2",[{"credits":1}],null,348],
  [6,95,"rj.c1n6.c1n6.c1n6.c2rq.348","rj.c1n6.c1n6.c1n6.installed-position-v2:10.348","pump_breaker","c1n6","c2rq",448,"serverIce","r2",[{"credits":1}],null,348],
  [6,96,"r3.c1n6.c1n6.c1n6.c2rq.0.0.347","r3.c1n6.c1n6.c1n6.installed-position-v2:10.0.0.347","break_subroutine","c1n6","c2rq",448,"serverIce","r2",[{"credits":2}],0,347],
  [6,100,"rv.c3f9.3","rv.current-access.3","trash_accessed_card","c3f9","c3f9",554,"serverRoot","r2",[{"credits":3}],null,null],
  [18,29,"rt.c2ke","rt.current-access","steal_agenda","c2ke","c2ke",415,"serverRoot","r1",[],null,null],
] as const;
function recordedActionId(state: Parameters<typeof getLegalActions>[0], fixture: Fixture, index: number, command: Fixture["commands"][number]) {
  const binding = recordedActionBindings.find(([g, offset]) => g === fixture.gameNumber && offset === index);
  if (!binding) return command.applied.actionId;
  const [game, version, original, currentId, type, source, target, definition, zone, server, costs, subroutine, capability] = binding;
  expect(state.seed).toBe(game === 6 ? "meta-524-5baa76e7c0f063ec-006" : "meta-524-5baa76e7c0f063ec-018");
  expect(state.matchId).toBe(game === 6 ? "match_389c62e88b1772bd" : "match_acc02dc64cca95de");
  expect(state.stateVersion).toBe(version);
  expect(command.side).toBe("runner");
  expect(command.applied.actionId).toBe(original);
  expect(state.cardInstances[target]).toMatchObject({
    definitionId: definition, owner: "corp", zone: { side: "corp", zone, serverId: server },
  });
  const encounter = zone === "serverIce";
  expect(encounter ? state.run?.encounteredIceId : state.run?.accessedCardId).toBe(target);
  const offers = getLegalActions(state, "runner").filter((offer) => offer.actionId === currentId);
  expect(offers).toHaveLength(1);
  const offer = offers[0]!;
  expect(offer).toMatchObject({ type, source, side: "runner", timingPoint: encounter ? "run.encounter_ice" : "access.resolve_card", expiresAtStateVersion: version, costs });
  if (encounter) {
    expect(offer.payload?.iceId).toBe(target);
    expect(offer.payload?.subroutineIndex).toBe(subroutine ?? undefined);
    expect(offer.abilityRef?.sourceAbilityId).toBe(capability);
    expect(state.runner.rig.programs).toContain(source);
  } else {
    expect(source).toBe(target);
    expect(offer.choiceRequirements ?? []).toEqual([]);
  }
  return offer.actionId;
}

function replay(gameNumber: number) {
  const fixture = fixtures.find((f) => f.gameNumber === gameNumber)!;
  let state = createGame(fixture.options);
  let repeated = createGame(fixture.options);
  expect(hashGameState(state)).toBe(hashGameState(repeated));
  for (const [index, command] of fixture.commands.entries()) {
    const action = {
      matchId: state.matchId,
      side: command.side,
      clientKnownStateVersion: state.stateVersion,
      ...command.applied,
      actionId: recordedActionId(state, fixture, index, command),
    };
    const result = applyAction(state, action);
    const repeatedResult = applyAction(repeated, action);
    if (!result.ok) throw Error(result.error.message);
    if (!repeatedResult.ok) throw Error(repeatedResult.error.message);
    state = result.state;
    repeated = repeatedResult.state;
    if (index === 1) {
      applyPostSetupDeckOrder(state, fixture.setupArrangement);
      applyPostSetupDeckOrder(repeated, fixture.setupArrangement);
    }
    // The scenario tests coverage behavior under the current registry. Replaying
    // every native command still proves determinism without pinning old rules.
    expect(hashGameState(state)).toBe(hashGameState(repeated));
  }
  const cp = fixture.checkpoint;
  expect(state.stateVersion).toBe(cp.stateVersion);
  const input = {
    ...buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: cp.ownDeckSnapshot,
      eventTail: state.eventLog,
    }),
    decisionId: cp.decisionId,
    actionNumber: cp.actionNumber,
    profileId: cp.profileId,
  };
  // The fixture binds the exact multiset of current offered commands.
  expect(input.legalActions.map((a) => a.actionId).sort()).toEqual(
    [...cp.legalActionIds].sort(),
  );
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  return { state, input };
}

it("executes the ready Inside Job without borrowing the normal run's Wall support in the authored G6 scene", () => {
  const { state, input } = replay(6);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toMatchObject({
    type: "play_event",
    payload: { serverId: "r1", bypassFirstIce: true },
  });
  expect(referencesDefaultDeckCard(action.source, 306)).toBe(true);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.contest_remote");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.runner.credits).toBe(20);
  expect(result.state.runner.clicks).toBe(1);
  expect(result.state.run?.attackedServerId).toBe("r1");
});

it("retains the unique just-drawn Gate answer for its exact coverage executor in the authored G18 scene", () => {
  const { state, input } = replay(18);
  const decision = chooseAiAction(input);
  expect(decision.selectedChoices).toEqual({
    choiceId: "p3_61_crash_draw_32",
    selectedOptionIds: ["trash_c2g1"],
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: decision.selectedChoices!,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.runner.grip).toContain("c1ea");
  expect(result.state.runner.heap).toContain("c2g1");
});

it("discards the newly drawn duplicate Gate breaker when another copy is installed", () => {
  const fixture = fixtures.find((candidate) => candidate.gameNumber === 18)!;
  let state = createGameAfterSetup({
    ...fixture.options,
    seed: "coverage-duplicate-gate-draw",
  });
  for (const type of ["mandatory_draw", "end_turn"] as const) {
    if (type === "end_turn")
      RealEngineFixtureBuilder.forState(state).withCorpHqSize(0);
    const action = getLegalActions(state, "corp").find(
      (candidate) => candidate.type === type,
    )!;
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw Error(applied.error.message);
    state = applied.state;
  }
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerCredits(4)
    .withRunnerClicks(1)
    .withRunnerProgramInstalled(226)
    .withRunnerResourceInstalled(369);
  state.runner.memoryUsed = 1;
  state.runnerTurnFlags!.runLockActionsPending = 1;
  state.runnerTurnFlags!.runnerRunLockCreditCost = 10;
  const installed = state.runner.rig.programs[0]!;
  const duplicate = Object.values(state.cardInstances).find(
    (card) => card.definitionId === 226 && card.instanceId !== installed,
  )!;
  removeEverywhere(state, duplicate.instanceId);
  duplicate.zone = { side: "runner", zone: "stack" };
  state.runner.stack.unshift(duplicate.instanceId);
  putRunnerCardOnTopOfStack(state, 396);
  const decide = (current: typeof state) =>
    chooseAiAction(
      buildAiDecisionInput(current, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: fixture.checkpoint.ownDeckSnapshot,
      }),
    );
  const draw = decide(state);
  expect(draw.actionId).toBe(currentOffer(getLegalActions(state, "runner"), "draw_card").actionId);
  const drawn = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: draw.actionId!,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!drawn.ok) throw Error(drawn.error.message);
  const decision = decide(drawn.state);
  expect(decision.selectedChoices).toEqual({
    choiceId: drawn.state.pendingChoice?.choiceId,
    selectedOptionIds: ["trash_" + duplicate.instanceId],
  });
  if (!decision.selectedChoices)
    throw Error("Missing native draw replacement choice");
  const applied = applyAction(drawn.state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: drawn.state.stateVersion,
    selectedChoices: decision.selectedChoices,
  });
  if (!applied.ok) throw Error(applied.error.message);
  expect(applied.state.runner.heap).toContain(duplicate.instanceId);
  expect(applied.state.runner.rig.programs).toContain(installed);
});

it("rejects a changed hidden-draw origin instead of protecting or choosing an unbound card", () => {
  const { input } = replay(18);
  const continuation = input.playerView.pendingChoice!.continuation!;
  if (continuation.family !== "runner_hidden_draw_keep_or_top_replacement")
    throw Error("wrong_native_family");
  continuation.originActionId = "runner.unbound_source";
  expect(() => chooseAiAction(input)).toThrow();
});
