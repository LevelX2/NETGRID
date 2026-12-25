import { spendCorpAgendaPoints } from "../../../../engine/src/game/state/corp-agenda-point-cost";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { scoreCorpAgendaForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";

const matchId = "native-terminal-program-and-etr";
const runnerDeck = {
  id: matchId,
  name: "Declared killer control",
  side: "runner" as const,
  identity: 587,
  cards: [
    { id: 266, quantity: 1 },
    { id: 306, quantity: 12 },
  ],
};
function apply(
  state: GameState,
  action: LegalAction,
  choices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  return result.state;
}
afterEach(() => releaseAiMatchRuntime(matchId));
it("preserves the terminal contest through native program protection and the next printed ETR payment with unknown ICE ahead", () => {
  let state = createGameAfterSetup({
    matchId,
    seed: matchId,
    runnerDeck,
    corpDeck: {
      id: matchId + "-corp",
      name: "Declared terminal fort",
      side: "corp",
      identity: 3,
      cards: [
        { id: 7, quantity: 4 },
        { id: 582, quantity: 1 },
        { id: 103, quantity: 1 },
        { id: 14, quantity: 1 },
        { id: 1, quantity: 12 },
      ],
    },
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  for (let n = 0; n < 3; n++) scoreCorpAgendaForTest(state, 7);
  spendCorpAgendaPoints(state, 1);
  const agenda = Object.values(state.cardInstances).find(
    (c) => c.definitionId === 7 && !state.corp.scoreArea.includes(c.instanceId),
  )!;
  removeFromAllZones(state, agenda.instanceId);
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(20)
    .withCorpIceOnServer("r1", 14)
    .withRezzedCorpIceOnServer("r1", 103)
    .withCorpRemoteRoot("r1", 582, 0, { rezzed: true, faceup: true })
    .withRunnerGripSize(0)
    .withRunnerProgramInstalled(266)
    .withRunnerCredits(21);
  state.corp.servers.find((s) => s.id === "r1")!.root.push(agenda.instanceId);
  state.cardInstances[agenda.instanceId]!.zone = {
    side: "corp",
    zone: "serverRoot",
    serverId: "r1",
  };
  state.cardInstances[agenda.instanceId]!.advancementCounters = 2;
  state.runner.memoryUsed = 1;
  state.corp.clicks = 0;
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "end_turn")!,
  );
  state.runner.clicks = 1;
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const initial = structuredClone(state),
    program = state.runner.rig.programs[0]!;
  const input = (current: GameState) =>
    buildAiDecisionInput(current, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: runnerDeck.id,
        side: "runner",
        cards: runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
  const entry = input(state),
    started = chooseAiAction(entry);
  const binding = expectCurrentPlanBinding(entry, started, {
    root: "runner.contest_remote",
    executor: "runner.contest_remote",
    target: { kind: "server", id: "r1" },
  });
  expect(binding.action).toMatchObject({
    type: "start_run",
    payload: { serverId: "r1" },
  });
  expect(
    entry.playerView.servers
      .find((s) => s.id === "r1")!
      .ice.some((c) => !c.known),
  ).toBe(true);
  state = apply(state, binding.action, started.selectedChoices);
  for (let n = 0; n < 8 && state.run?.phase !== "encounter_ice"; n++) {
    const action = [
      ...getLegalActions(state, "runner"),
      ...getLegalActions(state, "corp"),
    ].find((a) => a.type === "continue_run");
    if (!action) throw Error("native_encounter_transition_missing");
    state = apply(state, action);
  }
  expect(getPlayerView(state, "runner").run!.encounteredIce).toMatchObject({
    definitionId: 103,
  });
  let programProtection = 0;
  let endTheRunPayments = 0;
  for (let n = 0; n < 4 && state.run?.phase === "encounter_ice"; n++) {
    const current = input(state),
      decision = chooseAiAction(current);
    const step = expectCurrentPlanBinding(current, decision, {
      root: "runner.contest_remote",
      executor: "runner.convert_run_window",
      target: { kind: "server", id: "r1" },
    });
    expect(step.root.instanceId).toBe(binding.root.instanceId);
    expect(step.root.moduleState).toMatchObject({
      kind: "remote_contest",
      signal: {
        purpose: "contest",
        runRiskContract: {
          reserveQuote: {
            purpose: "contest",
            riskTolerance: "terminal_remote_last_chance",
            requiredCredits: 0,
          },
        },
      },
    });
    expect(step.action.payload?.encounterWillEndRun).not.toBe(true);
    const action = step.action;
    state = apply(state, action, decision.selectedChoices);
    // Solo Construct #103 charges 1 to preserve the program; Tesseract
    // #582 appends exactly one 1-credit ETR toll. A physical Raptor
    // break is also protection, at its printed cost of 2.
    if (action.type === "break_subroutine") {
      expect(action.source).toBe(program);
      expect(action.payload?.subroutineIndex).toBe(0);
      programProtection += 2;
    } else {
      const protects = action.payload?.payOrTrashProgramSubroutinePayment === 1;
      const passesToll = action.payload?.payOrEndRunSubroutinePayment === 1;
      programProtection += Number(protects);
      endTheRunPayments += Number(passesToll);
    }
  }
  expect(state.run).toBeDefined();
  expect(state.runner.rig.programs).toContain(program);
  expect([1, 2]).toContain(programProtection);
  expect(endTheRunPayments).toBe(1);
  expect(state.runner.credits).toBe(initial.runner.credits - programProtection - 1);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});
