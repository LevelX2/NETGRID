import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { installRunnerProgramCopyForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  WORLDSAT,
  worldSatFixture,
  worldSatEncounter,
} from "../../../../../tests/cards/worldsat-license/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);
function native(s: GameState, branch: string) {
  const side = s.pendingChoice?.side ?? s.activeSide;
  const cards =
    side === "runner"
      ? [
          ...DEMO_DECKS.demo_runner_001.cards,
          { id: WORLDSAT, quantity: 1 },
          { id: 286, quantity: 1 },
        ]
      : DEMO_DECKS.demo_corp_001.cards;
  const input = buildAiDecisionInput(s, side, {
    difficulty: "hard",
    profileId: `worldsat-${branch}-${side}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `worldsat-${side}`,
      cards: cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  return { action, decision, input };
}
function play(
  s: GameState,
  a: LegalAction,
  c?: ReturnType<typeof native>["decision"]["selectedChoices"],
) {
  const result = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `worldsat-${s.stateVersion}-${a.actionId}`,
    ...(c ? { selectedChoices: c } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function take(s: GameState, branch: string) {
  const d = native(s, branch);
  return { ...d, state: play(s, d.action, d.decision.selectedChoices) };
}
function finish(s: GameState, branch: string) {
  for (let i = 0; i < 16 && !s.winner && (s.run || s.pendingChoice); i++)
    s = take(s, branch).state;
  return s;
}
it("uses WorldSat natively from the first installation before spending, and trades the next action for the actual winning steal", () => {
  const f = worldSatFixture("worldsat-native-from-grip", false);
  const s = f.state;
  s.agendaPointsToWin = 2;
  s.runner.clicks = 2;
  s.runner.credits = 3;
  const initial = take(s, "ship");
  expect(initial.action).toMatchObject({
    type: "install_card",
    source: f.source,
    runnerLicenseEncounterBreakQuote: {
      mode: "install",
      targetServerId: f.target,
    },
  });
  expect(initial.state.runner).toMatchObject({ credits: 0, clicks: 1 });
  let live = take(initial.state, "ship");
  expect(live.action).toMatchObject({
    type: "start_run",
    payload: { serverId: f.target },
  });
  for (let i = 0; i < 8 && live.state.run?.phase !== "encounter_ice"; i++)
    live = take(live.state, "ship");
  const use = take(live.state, "ship");
  expect(use.action).toMatchObject({
    type: "trigger_ability",
    source: f.source,
    payload: { runnerAbility: "license_break_encounter" },
  });
  expect(use.state.runner.clicks).toBe(0);
  expect(use.state.run?.brokenSubroutineIndexes).toEqual([0, 1, 2, 3]);
  expect(use.state.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
  const won = finish(use.state, "ship");
  expect(won.winner).toBe("runner");
  expect(won.runner.scoreArea).toContain(f.agenda);
  expect(replayEvents(s, won.eventLog.slice(s.eventLog.length))).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(won),
  });
  const contender = initial.decision.decisionDebug?.actionAlternatives?.find(
    (a) => !a.selected && !a.excluded,
  );
  const alternative =
    initial.input.legalActions.find(
      (a) => a.actionId === contender?.actionId,
    ) ??
    initial.input.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === f.target,
    )!;
  const no = finish(play(s, alternative), "strongest-alternative");
  expect(no.winner).not.toBe("runner");
  expect(no.runner.scoreArea).not.toContain(f.agenda);
});
it("does not incur the future action when a normal free breaker gives the same actual victory", () => {
  const f = worldSatFixture("worldsat-free-breaker", true, 491);
  f.state.agendaPointsToWin = 2;
  installRunnerProgramCopyForTest(f.state, 286);
  const e = worldSatEncounter(f.state, f.target);
  const d = take(e, "free-break");
  expect(d.action.type).toBe("break_subroutine");
  expect(d.state.runnerTurnFlags?.forgoNextActionsPending ?? 0).toBe(0);
  const won = finish(d.state, "free-break");
  expect(won.winner).toBe("runner");
});

it("uses the next-action trade for a verified two-point steal even before match point", () => {
  const f = worldSatFixture("worldsat-native-productive-not-terminal");
  const e = worldSatEncounter(f.state, f.target);
  const d = take(e, "nonterminal-agenda");
  expect(d.action).toMatchObject({
    source: f.source,
    payload: { runnerAbility: "license_break_encounter" },
    runnerLicenseEncounterBreakQuote: { mode: "break", terminal: false },
  });
  const end = finish(d.state, "nonterminal-agenda");
  expect(end.runner.scoreArea).toContain(f.agenda);
  expect(end.winner).toBeNull();
  expect(end.runner.clicks).toBe(e.runner.clicks - 1);
});
