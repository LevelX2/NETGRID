import {
  createCorpTurnForecast,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState, LegalAction, Side } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assessCorpAgendaWindowRisk } from "../corp/defense/corp-agenda-window-risk";
import { simulateAiGame } from "../simulation";
import type { AiSimulationAppliedActionCapture } from "./ai-simulation-config";
import { standardSnapshot } from "./rd-express.test-support";
import { assertAiInputIsSideSafe } from "./side-safe-input";

function opening() {
  const match = "corp-hq-opening-synthetic-001";
  const captured: AiSimulationAppliedActionCapture[] = [];
  const result = simulateAiGame({
    matchId: match,
    seed: match,
    simulationRngSeed: match + "-rng",
    deckSnapshots: {
      corp: standardSnapshot("standard_corp_original_speed_v10"),
      runner: standardSnapshot("standard_runner_rd_express"),
    },
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    rulesFormatId: "unlimited",
    agendaPointsToWin: 7,
    maxActions: 18,
    diagnosticAppliedActionCapture: (step) => captured.push(step),
  });
  return { captured, result };
}

function play(
  state: GameState,
  action: LegalAction,
  choices?: Parameters<typeof apply>[2],
) {
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  expect(
    getLegalActions(state, action.side).some(
      (a) => a.actionId === action.actionId,
    ),
  ).toBe(true);
  const next = apply(state, action, choices);
  expect(next.stateVersion).toBe(state.stateVersion + 1);
  expect(validateGameState(next).ok).toBe(true);
  return next;
}

function replay(initial: GameState, final: GameState) {
  expect(
    replayEvents(initial, final.eventLog.slice(initial.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(final) });
}

const alternatives = [
  { label: "R&D Crystal Wall", card: 444, target: "rd", credits: 6 },
  { label: "HQ Crystal Wall", card: 444, target: "hq", credits: 5 },
  { label: "HQ Canis Minor", card: 438, target: "hq", credits: 5 },
  {
    label: "credit, then mandatory discard",
    card: 0,
    target: null,
    credits: 7,
  },
  {
    label: "remote Hostile Takeover",
    card: 415,
    target: "new_remote",
    credits: 6,
  },
] as const;

function riskTuple(risk: ReturnType<typeof assessCorpAgendaWindowRisk>) {
  if (risk.knowledge === "unknown") return risk.reason;
  const hq = risk.servers.find((s) => s.serverId === "hq");
  return [
    risk.maximumAccessiblePoints,
    risk.conditionalPointExposure,
    risk.terminalAccessPossible,
    risk.jointRezCredits,
    hq?.accessProbability,
  ] as const;
}

function prescribedHqAttack(
  runnerStart: GameState,
  original: readonly AiSimulationAppliedActionCapture[],
  permitCrystalRez = true,
) {
  let state = runnerStart;
  // Only replay the observed Runner preparation from fresh actual offers. It
  // is a specified counterfactual, not a second decision by the regular AI.
  for (const step of original.slice(7, 11)) {
    const current = offered(
      state,
      "runner",
      (a) => a.actionId === step.legalAction.actionId,
    );
    expect(current.type).toBe(step.legalAction.type);
    state = play(state, current, step.decision.selectedChoices);
  }
  expect(state.run?.attackedServerId).toBe("hq");
  expect(state.runner.rig.programs).toEqual([]);
  const publicInput = nativeInput(state, "corp");
  expect(assertAiInputIsSideSafe(publicInput)).toBe(true);
  expect(
    publicInput.playerView.opponent.rig?.some((c) => c.definitionId === 341),
  ).toBe(true);

  const rezzed: Array<{ card: number; cost: number; remaining: number }> = [];
  const declined: number[] = [];
  const stolen: number[] = [];
  let accesses = 0;
  for (let i = 0; state.run && !state.winner && i < 18; i++) {
    const side: Side = state.activeSide;
    const legal = getLegalActions(state, side);
    const rez =
      side === "corp" ? legal.find((a) => a.type === "rez_ice") : undefined;
    if (rez) {
      const card = state.cardInstances[rez.source]!.definitionId;
      if (card === 444 && !permitCrystalRez) {
        const pass = legal.find((a) => a.type === "decline_rez");
        if (!pass) throw Error("No native option to pass the Crystal Wall rez");
        declined.push(card);
        state = play(state, pass);
      } else {
        const credits = state.corp.credits;
        const cost = rez.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
        state = play(state, rez);
        expect(state.corp.credits).toBe(credits - cost);
        rezzed.push({ card, cost, remaining: state.corp.credits });
      }
      continue;
    }
    const steal = legal.find((a) => a.type === "steal_agenda");
    const access = legal.find((a) => a.type === "access_card");
    const decline = legal.find(
      (a) => a.type === "decline_trash" || a.type === "decline_rez",
    );
    const continues = legal.filter((a) => a.type === "continue_run");
    const continuation =
      continues.find(
        (a) => a.actionId === original[12]!.legalAction.actionId,
      ) ?? (continues.length === 1 ? continues[0] : undefined);
    const action = steal ?? access ?? decline ?? continuation;
    if (!action)
      throw Error(
        `No specified continuation at ${state.timingPoint}: ${legal.map((a) => a.type)}`,
      );
    if (steal) stolen.push(state.cardInstances[steal.source]!.definitionId);
    if (access) accesses++;
    state = play(state, action);
  }
  expect(state.run).toBeUndefined();
  replay(runnerStart, state);
  return {
    rezzed,
    declined,
    accesses,
    stolen,
    winner: state.winner,
    points: nativeInput(state, "corp").playerView.opponent.agendaPoints,
  };
}

it("reproduces the free opening and checks each native alternative from its last Corp click", () => {
  const { captured, result } = opening();
  expect(result).toMatchObject({
    terminationKind: "game_result",
    winner: "runner",
    actions: 18,
    finalAgendaPoints: { runner: 8, corp: 0 },
    replayOk: true,
    errors: [],
  });
  expect(captured).toHaveLength(18);
  for (const step of captured) {
    expect(step.legalAction.expiresAtStateVersion).toBe(
      step.stateBefore.stateVersion,
    );
    expect(step.stateAfter.stateVersion).toBe(
      step.stateBefore.stateVersion + 1,
    );
    expect(validateGameState(step.stateAfter).ok).toBe(true);
  }
  const original = captured[5]!;
  const before = original.stateBefore;
  const definitionAt = (index: number) =>
    captured[index]!.stateBefore.cardInstances[
      captured[index]!.legalAction.source
    ]?.definitionId;
  expect(original).toMatchObject({ actionIndex: 5, side: "corp" });
  expect(before.stateVersion).toBe(5);
  expect(hashState(before)).toBe("fnv1a:3e8569e2");
  expect(before.corp).toMatchObject({ clicks: 1, credits: 6 });
  expect(
    before.corp.hq
      .map((id) => before.cardInstances[id]!.definitionId)
      .sort((a, b) => a - b),
  ).toEqual([415, 415, 432, 432, 438, 444]);
  expect([
    definitionAt(3),
    definitionAt(4),
    definitionAt(5),
    definitionAt(8),
    definitionAt(9),
    definitionAt(11),
    definitionAt(15),
    definitionAt(17),
  ]).toEqual([470, 500, 444, 341, 161, 470, 432, 432]);
  expect(original.legalAction.payload?.serverId).toBe("rd");
  expect(captured[10]!.legalAction.payload?.serverId).toBe("hq");
  expect(original.input.playerView.opponent.rig ?? []).toHaveLength(0);
  expect(assertAiInputIsSideSafe(original.input)).toBe(true);
  replay(captured[0]!.stateBefore, captured[17]!.stateAfter);

  const expected = [
    {
      max: 10,
      exposure: 8,
      joint: 4,
      hq: 1,
      rez: [[470, 4, 2]],
      accesses: 2,
      stolen: [432, 432],
      points: 8,
      winner: "runner",
    },
    {
      max: 12,
      exposure: 60 / 47,
      joint: 4,
      hq: 0,
      rez: [[444, 4, 1]],
      accesses: 0,
      stolen: [],
      points: 0,
      winner: null,
    },
    {
      max: 14,
      exposure: 8,
      joint: 0,
      hq: 1,
      rez: [
        [438, 0, 5],
        [470, 4, 1],
      ],
      accesses: 2,
      stolen: [432],
      points: 4,
      winner: null,
    },
    {
      max: 14,
      exposure: 7.2,
      joint: 0,
      hq: 1,
      rez: [[470, 4, 3]],
      accesses: 2,
      stolen: [432, 415],
      points: 5,
      winner: null,
    },
    {
      max: 14,
      exposure: 7.2,
      joint: 0,
      hq: 1,
      rez: [[470, 4, 2]],
      accesses: 2,
      stolen: [432],
      points: 4,
      winner: null,
    },
  ] as const;
  for (const [
    index,
    { label, card, target, credits },
  ] of alternatives.entries()) {
    const wanted = expected[index]!;

    let state = structuredClone(before);
    const head = offered(state, "corp", (a) =>
      card === 0
        ? a.type === "gain_credit"
        : a.type === "install_card" &&
          state.cardInstances[a.source]?.definitionId === card &&
          a.payload?.serverId === target,
    );
    expect(head.costs).toEqual(
      target === "hq" ? [{ clicks: 1, credits: 1 }] : [{ clicks: 1 }],
    );
    const input = nativeInput(state, "corp");
    const forecast = createCorpTurnForecast(state).start(head.actionId);
    if (!forecast.known)
      throw Error(`${label}: no native action forecast: ${forecast.reason}`);
    const projectedRisk = forecast.runnerWindow.complete
      ? riskTuple(
          assessCorpAgendaWindowRisk({
            ...input,
            legalActions: [],
            playerView: {
              ...forecast.runnerWindow.projectedView,
              legalActions: [],
              publicEvents: [],
            },
          }),
        )
      : forecast.runnerWindow.reason;
    state = play(state, head);
    state = play(
      state,
      offered(state, "corp", (a) => a.type === "end_turn"),
    );
    if (card === 0) {
      expect(projectedRisk).toBe("pending_resolution");
      expect(
        riskTuple(assessCorpAgendaWindowRisk(nativeInput(state, "corp"))),
      ).toBe("missing_native_wait_window");
      const choice = state.pendingChoice!;
      expect(choice).toMatchObject({
        source: "discard_phase",
        side: "corp",
        minSelections: 1,
        maxSelections: 1,
      });
      // One explicitly stated legal discard from Corp's own hand; no future access knowledge is used.
      const small = choice.options.find(
        (o) =>
          typeof o.value === "string" &&
          state.cardInstances[o.value]?.definitionId === 415,
      )!;
      state = play(
        state,
        offered(state, "corp", (a) => a.type === "resolve_choice"),
        { choiceId: choice.choiceId, selectedOptionIds: [small.id] },
      );
    }
    expect(state.activeSide).toBe("runner");
    expect(state.corp.credits).toBe(credits);
    const actualRisk = riskTuple(
      assessCorpAgendaWindowRisk(nativeInput(state, "corp")),
    );
    if (card !== 0) expect(projectedRisk).toEqual(actualRisk);
    replay(before, state);

    if (typeof actualRisk === "string")
      throw Error(
        `${label}: no risk at the actual Runner start: ${actualRisk}`,
      );
    const [max, exposure, terminal, reserve, hq] = actualRisk;
    expect([max, terminal, reserve, hq]).toEqual([
      wanted.max,
      true,
      wanted.joint,
      { numerator: wanted.hq, denominator: 1 },
    ]);
    expect(exposure).toBeCloseTo(wanted.exposure, 10);

    const attack = prescribedHqAttack(state, captured);
    expect(attack).toMatchObject({
      accesses: wanted.accesses,
      stolen: wanted.stolen,
      winner: wanted.winner,
      points: wanted.points,
    });
    expect(attack.rezzed.map((r) => [r.card, r.cost, r.remaining])).toEqual(
      wanted.rez,
    );
    if (target === "hq" && card === 444) {
      // Paying for the outer Wall leaves one credit. Passing it instead
      // really offers Neural Blade for four, but this precise route then wins.
      const pass = prescribedHqAttack(state, captured, false);
      expect(pass).toMatchObject({
        declined: [444],
        rezzed: [{ card: 470, cost: 4, remaining: 1 }],
        accesses: 2,
        stolen: [432, 432],
        winner: "runner",
        points: 8,
      });
    }
  }
});
