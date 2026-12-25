import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type Side } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  bigWall,
  damageControlCenter,
  damageControlFixture,
  startupImmolator,
  wallBreaker,
} from "../../../../../tests/cards/negotiated-exchange/damage-control-fixture";
import {
  apply,
  applyChoice,
  breakCurrentSubroutine,
  installRunnerProgramForTest,
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { passCorpApproachRezWindowIfOpen } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

function take(state: GameState, side: Side, label: string) {
  const deck =
    side === "corp" ? DEMO_DECKS.demo_corp_001 : DEMO_DECKS.demo_runner_001;
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    profileId: `damage-control-${label}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `damage-control-${label}-${side}`,
      cards: [
        ...deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
        ...(side === "corp"
          ? [{ cardId: damageControlCenter, quantity: 1 }]
          : []),
      ],
    },
  });
  const result = (() => {
    try {
      return chooseAiAction(input);
    } catch (error) {
      if (error && typeof error === "object" && "context" in error)
        throw new Error(JSON.stringify(error.context), { cause: error });
      throw error;
    }
  })();
  const a = getLegalActions(state, side).find(
    (candidate) => candidate.actionId === result.actionId,
  );
  expect(a).toBeDefined();
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const debug = result.decisionDebug?.planFirstDecision;
  expect(debug?.stateVersion).toBe(state.stateVersion);
  if (debug?.lane === "engine_window") {
    expect(debug.engineWindowAction?.actionId).toBe(a!.actionId);
    expect(debug.selectedStep.planInstanceId).toBe(
      debug.leafExecutorInstanceId,
    );
  } else {
    expect(debug?.route?.actionId).toBe(a!.actionId);
    expect(debug?.route?.planInstanceId).toBe(debug?.leafExecutorInstanceId);
  }
  const applied = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: a!.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(result.selectedChoices
      ? { selectedChoices: result.selectedChoices }
      : {}),
  });
  if (!applied.ok) throw Error(applied.error.message);
  return { action: a!, state: applied.state, selected: result.selectedChoices };
}

function narrowHq(state: GameState, keep: string[]) {
  for (const id of state.corp.hq.filter(
    (candidate) => !keep.includes(candidate),
  )) {
    state.corp.hq = state.corp.hq.filter((candidate) => candidate !== id);
    state.corp.archives.push(id);
    state.cardInstances[id] = {
      ...state.cardInstances[id]!,
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "archives" },
    };
  }
}

it("natively pays after the last click for counter removal; the opposing Runner preserves the more valuable Pipe marker", () => {
  const f = damageControlFixture(0);
  narrowHq(f.state, []);
  f.state.corp.clicks = 0;
  f.state.purgeableRunnerVirusCounters = { corp: { skivviss: 1, pipe: 1 } };
  const initial = take(f.state, "corp", "virus");
  expect(initial.action.payload?.cardImplementationEffectKind).toBe(
    "runner_choose_public_virus_counter",
  );
  expect(initial.state.corp.credits).toBe(f.state.corp.credits - 2);
  const passCost = apply(f.state, "corp", (a) => a.type === "end_turn");
  expect(passCost.purgeableRunnerVirusCounters?.corp).toMatchObject({
    skivviss: 1,
    pipe: 1,
  });
  const choice = take(initial.state, "runner", "virus");
  expect(choice.state.purgeableRunnerVirusCounters?.corp?.pipe).toBe(1);
  expect(choice.state.purgeableRunnerVirusCounters?.corp?.skivviss ?? 0).toBe(0);
  const other = initial.state.pendingChoice!.options.find(
    (o) => o.metadata?.optionKind === "pipe",
  )!;
  expect(
    applyChoice(initial.state, "runner", other.id).purgeableRunnerVirusCounters
      ?.corp?.pipe,
  ).toBeUndefined();
});

it("natively takes the two-action installation and resolves all three exact destinations", () => {
  const f = damageControlFixture(0);
  const hq = [bigWall, 440, 588].map((definition) =>
    moveCorpCardToHq(f.state, definition),
  );
  narrowHq(f.state, hq);
  f.state.corp.clicks = 2;
  const start = take(f.state, "corp", "build");
  expect(start.action.payload?.cardImplementationEffectKind).toBe(
    "corp_install_hq_in_sequence",
  );
  let installed = start.state;
  for (let i = 0; i < 3; i++)
    installed = take(installed, "corp", "build").state;
  expect(installed.corp.clicks).toBe(0);
  expect(installed.corp.hq).toHaveLength(0);
  expect(installed.pendingChoice).toBeUndefined();
  const alternative = apply(
    f.state,
    "corp",
    (a) => a.type === "install_card" && a.source === hq[0],
  );
  expect(alternative.corp.hq).toHaveLength(2);
  expect(alternative.corp.clicks).toBe(1);
  expect(
    replayEvents(f.state, installed.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(installed));
});

it("pays four to preserve the fortified ICE after a real Runner attempt", () => {
  const f = damageControlFixture(0);
  let state = toRunnerTurnFromCorpMain(f.state);
  state.runner.credits = 32;
  installRunnerProgramForTest(state, wallBreaker);
  installRunnerProgramForTest(state, startupImmolator);
  const ice = putCorpIceOnServer(state, "rd", bigWall);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  state = apply(state, "corp", (a) => a.type === "rez_ice");
  state = passCorpApproachRezWindowIfOpen(state);
  for (const index of [0, 1, 2])
    state = breakCurrentSubroutine(state, wallBreaker, index);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  const attempt = apply(
    state,
    "runner",
    (a) => a.payload?.runnerUtilityAbility === "trash_fully_broken_passed_ice",
  );
  const choice = take(attempt, "corp", "protect");
  expect(choice.selected?.selectedOptionIds).toEqual([`protect:${f.source}`]);
  expect(choice.state.corp.credits).toBe(attempt.corp.credits - 4);
  expect(choice.state.corp.archives).not.toContain(ice);
  expect(applyChoice(attempt, "corp", "pass").corp.archives).toContain(ice);
});

it("takes the full legal reduction after a Runner trash, when leaving it unchanged is also legal", () => {
  const f = damageControlFixture(5);
  let state = toRunnerTurnFromCorpMain(f.state);
  state.runner.credits = 10;
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === f.remote,
  );
  state = passCorpApproachRezWindowIfOpen(state);
  state = apply(state, "runner", (a) => a.type === "access_card");
  const trashed = apply(
    state,
    "runner",
    (a) => a.type === "trash_accessed_card",
  );
  const choice = take(trashed, "corp", "publicity");
  expect(choice.selected?.selectedOptionIds).toEqual(["publicity:4"]);
  expect(choice.state.corp.badPublicity).toBe(1);
  expect(applyChoice(trashed, "corp", "publicity:0").corp.badPublicity).toBe(5);
});
