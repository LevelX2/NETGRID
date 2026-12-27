import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { requireCorpDomain } from "./corp-ice-competition";
import { corpPlanOffers } from "./corp-plan-offers";

function deckFor(agenda: number) {
  const ids = [408, agenda, 449, 473, 586];
  const standard = ORIGINALSET_DEFAULT_DECKS.corp;
  const corpDeck = {
    ...standard,
    cards: [
      ...standard.cards.filter((c) => !ids.includes(c.id)),
      ...ids.map((id) => ({ id, quantity: 1 })),
    ],
  };
  const ownDeckSnapshot = {
    deckSnapshotId: corpDeck.id,
    side: "corp" as const,
    cards: corpDeck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
  };
  return { corpDeck, ownDeckSnapshot };
}

function advance(
  state: GameState,
  type: LegalAction["type"],
  source?: string,
  side: Side = "corp",
  fort?: string,
) {
  const available = getLegalActions(state, side).filter(
    (a) =>
      a.type === type &&
      (!source || a.source === source) &&
      (!fort || a.payload?.serverId === fort),
  );
  expect(available).toHaveLength(1);
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: available[0]!.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

function nextTurn(state: GameState) {
  const corpDone = advance(state, "end_turn");
  const runnerDone = advance(corpDone, "end_turn", undefined, "runner");
  return advance(runnerDone, "mandatory_draw");
}

// Both forts are protected. The only difference between the two fixtures
// is the location of the rezzed discount. The earlier agenda provides a
// real resident site before the next mandatory draw reveals the new one.
function position(fast: "r1" | "r2", agenda: number) {
  const { corpDeck, ownDeckSnapshot } = deckFor(agenda);
  const setup = createGameAfterSetup({
    seed: "two-remotes-" + agenda,
    corpDeck,
    runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
  });
  const state = advance(setup, "mandatory_draw");
  state.turnSerial = 8;
  state.corp.clicks = 3;
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(agenda)
    .withRezzedCorpIceOnServer("r1", 449)
    .withRezzedCorpIceOnServer("r2", 473)
    .withCorpRemoteRoot(fast, 586, 0, { faceup: true, rezzed: true })
    .withCorpRemoteRoot("r2", 408, 3)
    .withCorpCredits(13)
    .withRunnerCredits(0);
  const first = state.corp.hq.shift()!;
  state.corp.rd.unshift(first);
  state.cardInstances[first]!.zone = { side: "corp", zone: "rd" };
  beginCorpDevelopmentTurn(state);
  expect(validateGameState(state).ok).toBe(true);
  return {
    state,
    first,
    inspect: (s: GameState) => inspectPosition(s, ownDeckSnapshot),
  };
}

function inspectPosition(
  state: GameState,
  ownDeckSnapshot: ReturnType<typeof deckFor>["ownDeckSnapshot"],
) {
  const before = hashState(state);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot,
  });
  const probe: CorpAgendaProbe = { strategy: {} };
  const decision = chooseAiAction(input, {
    ...simulationEngineRuntimeOptions(state, "corp"),
    corpAgendaProbe: probe,
  });
  const domain = requireCorpDomain(probe.strategy!);
  const p = corpPlanOffers(domain, state.stateVersion, input.actionNumber);
  expect(hashState(state)).toBe(before);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const planning = decision.decisionDebug?.planFirstDecision?.turnPlanning;
  return { domain, p, action, planning, projects: probe.projects };
}

function checkOffers(
  { domain, p, action, planning }: ReturnType<typeof inspectPosition>,
  agendaId: string,
  fast: string,
  target: string | null,
  baseAdvances: number,
) {
  const urgent = baseAdvances === 3;
  // The immediate effects tie. The common planner can see the next turn.
  if (!urgent)
    expect(planning?.shadowComparison).toMatchObject({
      shadowActionId: action.actionId,
    });
  expect(action).toMatchObject({
    type: "install_card",
    source: agendaId,
    payload: { serverId: fast, placement: "root" },
  });
  for (const fort of ["r1", "r2"]) {
    const remaining = baseAdvances - 2 - Number(fast === fort);
    const instant = remaining === 0;
    const window = {
      outcome: instant ? "scored" : "conditional_next_corp_turn",
      clicks: 3,
      advances: 2,
      creditsBefore: 25,
      creditsAfter: 23,
      remaining: instant ? null : remaining,
      minimumOpeningCredits: [null, 0, 1, 3][remaining],
      mandatoryDrawCount: instant ? null : 1,
    };
    const matches = p.bindings.flatMap((b, i) =>
      b.agenda === agendaId && b.fort === fort ? [i] : [],
    );
    const site = matches.find((i) => p.trace[i]?.stage === "remote_site")!;
    expect(p.offers[site]).toMatchObject({
      step: null,
      purpose: { milestone: "lease", installations: [window] },
    });
    expect(p.trace[site]?.outcome).toBe(
      target === null ? "waiting" : fort === target ? "retained" : "removed",
    );
    const score = matches.find(
      (i) =>
        p.offers[i]?.purpose.module === "corp.score_agenda" &&
        p.bindings[i]?.project === p.bindings[site]?.leaseProject &&
        p.offers[i]?.step?.type === "install_card",
    )!;
    expect(p.offers[score]?.purpose).toMatchObject({ installation: window });
    const head = domain.search.heads.find(
      (h) =>
        h.module === "corp.score_agenda" &&
        h.actionId === p.bindings[score]?.actionId,
    )!;
    expect(head).toMatchObject({
      priority: urgent ? "P3" : "P4",
      searched: instant || !urgent,
    });
    const sites = domain.search.scoreSites;
    expect(sites).toHaveLength(1);
    expect(sites[0]).toMatchObject({ agenda: agendaId, version: p.version });
    expect(sites[0]!.alternatives).toHaveLength(2);
    const alternative = sites[0]!.alternatives.find(
      (a) => a.actionId === head.actionId,
    );
    expect(alternative).toMatchObject({
      fort,
      actionId: head.actionId,
      heads: [
        {
          candidate: head.candidate,
          priority: head.priority,
          requiresPrefix: false,
          usesDevelopmentQuote: true,
          comparedByCost: !urgent,
          violations: urgent && !instant ? ["urgent-exact-score-owner:P3"] : [],
        },
      ],
      budget: {
        kind: window.outcome,
        current: {
          clicks: 3,
          advances: 2,
          creditsBefore: 25,
          creditsAfter: 23,
        },
        throughScore: { clicks: 3 + remaining, advances: 2 + remaining },
        ...(!instant
          ? {
              next: {
                mandatoryDrawCount: 1,
                advances: remaining,
                creditClicks: 0,
                spareClicks: 3 - remaining,
                minimumOpeningCredits: window.minimumOpeningCredits,
              },
            }
          : {}),
      },
    });
    if (!urgent) {
      expect(head.equalToWinner).toBe(true);
      const line = planning?.consideredLines?.find(
        (l) => l.firstActionId === head.actionId,
      );
      expect(line).toMatchObject({
        projectedEndState: {
          creditMinimum: 23,
          unrestrictedActionMinimum: 0,
          pendingBoundaryKind: "opponent_response_window",
        },
      });
      const selected = planning?.consideredLines?.find(
        (l) => l.firstActionId === action.actionId,
      );
      expect(line?.evaluationValues).toEqual(selected?.evaluationValues);
    }
    if (urgent && !instant)
      expect(domain.search.exclusions).toContainEqual({
        candidate: head.candidate,
        reason: "priority_obligation_violated",
        violations: ["urgent-exact-score-owner:P3"],
      });
  }
}

// The controlled Runner passes for any branch crossing a turn boundary.
function finish(state: GameState, id: string, fort: string, remaining: number) {
  let s = advance(state, "install_card", id, "corp", fort);
  s = advance(advance(s, "advance_card", id), "advance_card", id);
  expect(s.corp.clicks).toBe(0);
  expect(s.corp.credits).toBe(23);
  expect(
    getLegalActions(s, "corp").some(
      (a) => a.type === "score_agenda" && a.source === id,
    ),
  ).toBe(remaining === 0);
  if (remaining > 0) {
    s = nextTurn(s);
    for (let i = 0; i < remaining; i++) s = advance(s, "advance_card", id);
    expect(s.corp.clicks).toBe(3 - remaining);
    expect(s.corp.credits).toBe(23 - remaining);
  }
  s = advance(s, "score_agenda", id);
  expect(s.corp.scoreArea).toContain(id);
  expect(validateGameState(s).ok).toBe(true);
  return hashState(s);
}

it.each([
  { agenda: 406, baseAdvances: 3, fast: "r1" },
  { agenda: 406, baseAdvances: 3, fast: "r2" },
  { agenda: 419, baseAdvances: 5, fast: "r1" },
  { agenda: 419, baseAdvances: 5, fast: "r2" },
] as const)(
  "tracks both legal routes for $agenda with the grid on $fast, with and without a prior site",
  ({ fast, agenda, baseAdvances }) => {
    const { state, first, inspect } = position(fast, agenda);
    try {
      const previous = inspect(state);
      expect(previous.domain.search.scoreSites).toEqual([]);
      expect(previous.domain.sites).toMatchObject({
        gate: "open",
        target: "r2",
      });
      expect(previous.action.type).toBe("score_agenda");
      const start = nextTurn(
        advance(state, "score_agenda", previous.action.source),
      );
      expect(start.corp.hq).toEqual([first]);
      expect(validateGameState(start).ok).toBe(true);
      const held = inspect(start);
      expect(held.domain.sites).toMatchObject({
        gate: "open",
        target: "r2",
        policy: "retained",
      });
      checkOffers(held, first, fast, "r2", baseAdvances);
      expect(
        held.p.trace.some((t) => t.reason === "existing_site_binding"),
      ).toBe(true);
      releaseAiMatchRuntime(start.matchId);
      const free = inspect(start);
      expect(free.domain.sites).toMatchObject({
        gate: "open",
        policy: "competing",
        lease: null,
        need: null,
      });
      checkOffers(free, first, fast, null, baseAdvances);
      expect(
        free.p.trace.filter((t) => t.reason === "competing_score_projects"),
      ).toHaveLength(2);
      for (const fort of ["r1", "r2"]) {
        const remaining = baseAdvances - 2 - Number(fast === fort);
        const hash = finish(start, first, fort, remaining);
        expect(finish(structuredClone(start), first, fort, remaining)).toBe(
          hash,
        );
      }
      const step = free.domain.resources.steps.find(
        (s) => s.actionId === free.action.actionId,
      )!;
      step.fort = step.fort === "r1" ? "r2" : "r1";
      expect(() =>
        corpPlanOffers(free.domain, free.p.version, free.p.index),
      ).toThrow("installation_binding");
    } finally {
      releaseAiMatchRuntime(state.matchId);
    }
  },
);

// The hidden event is present in both forks. The Corp only learns about
// the four-credit loss when the Runner actually makes the HQ run.
function pressurePosition(grid: "r1" | "r2", credits: number) {
  const { corpDeck, ownDeckSnapshot } = deckFor(419);
  const runner = ORIGINALSET_DEFAULT_DECKS.runner;
  const setup = createGameAfterSetup({
    seed: "two-remotes-419",
    corpDeck,
    runnerDeck: {
      ...runner,
      cards: [
        ...runner.cards.filter((c) => c.id !== 330),
        { id: 330, quantity: 1 },
      ],
    },
  });
  const state = advance(setup, "mandatory_draw");
  state.turnSerial = 8;
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(419)
    .withRezzedCorpIceOnServer("r1", 449)
    .withRezzedCorpIceOnServer("r2", 473)
    .withCorpRemoteRoot(grid, 586, 0, { faceup: true, rezzed: true })
    .withCorpCredits(credits)
    .withRunnerCredits(5)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(330);
  beginCorpDevelopmentTurn(state);
  expect(validateGameState(state).ok).toBe(true);
  return { state, ownDeckSnapshot };
}

function corpStep(
  state: GameState,
  snapshot: ReturnType<typeof deckFor>["ownDeckSnapshot"],
  type: LegalAction["type"],
  source?: string,
  fort?: string,
) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: snapshot,
  });
  const decision = chooseAiAction(
    input,
    simulationEngineRuntimeOptions(state, "corp"),
  );
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe(type);
  if (source) expect(action.source).toBe(source);
  if (fort) expect(action.payload?.serverId).toBe(fort);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

// Only the alternative install is controlled. Let the AI handle the
// full turn including end_turn and mandatory_draw for plan continuity.
function playSite(grid: "r1" | "r2", fort: "r1" | "r2", attack: boolean) {
  const { state, ownDeckSnapshot } = pressurePosition(grid, 7);
  const agenda = state.corp.hq[0]!;
  const discounted = fort === grid;
  const advances = discounted ? 2 : 3;
  try {
    const initial = inspectPosition(state, ownDeckSnapshot);
    const group = initial.domain.search.scoreSites.find(
      (g) => g.agenda === agenda,
    )!;
    const plan = group.alternatives.find((a) => a.fort === fort)!;
    expect(plan).toMatchObject({
      heads: [
        {
          priority: "P4",
          requiresPrefix: false,
          violations: [],
          usesDevelopmentQuote: true,
        },
      ],
      budget: {
        kind: "conditional_next_corp_turn",
        current: { creditsBefore: 7, creditsAfter: 5 },
        next: {
          advances,
          creditClicks: 0,
          spareClicks: 3 - advances,
          minimumOpeningCredits: discounted ? 1 : 3,
        },
      },
    });
    expect(initial.action.payload?.serverId).toBe(grid);
    if (fort === grid) expect(initial.action.actionId).toBe(plan.actionId);
    else releaseAiMatchRuntime(state.matchId);
    const install = getLegalActions(state, "corp").find(
      (a) => a.actionId === plan.actionId,
    )!;
    expect(install).toMatchObject({
      type: "install_card",
      source: agenda,
      payload: { serverId: fort },
    });
    let s = advance(state, "install_card", agenda, "corp", fort);
    const view = () =>
      buildAiDecisionInput(s, "corp", { difficulty: "hard", ownDeckSnapshot });
    function play(type: LegalAction["type"], source?: string) {
      s = corpStep(s, ownDeckSnapshot, type, source);
    }
    function develop(count: number) {
      for (let i = 0; i < count; i++) {
        const { credits, clicks } = s.corp;
        play("advance_card", agenda);
        expect(s.corp).toMatchObject({
          credits: credits - 1,
          clicks: clicks - 1,
        });
      }
    }
    develop(2);
    expect(s.corp).toMatchObject({ credits: 5, clicks: 0 });
    play("end_turn");
    if (attack) {
      s = advance(s, "play_event", s.runner.grip[0], "runner", "hq");
      expect(s.eventLog.at(-1)?.publicPayload).toMatchObject({
        runSuccessful: true,
        creditLoss: 4,
        accessSkipped: true,
      });
    }
    s = advance(s, "end_turn", undefined, "runner");
    play("mandatory_draw");
    expect(s.corp).toMatchObject({ credits: attack ? 1 : 5, clicks: 3 });
    const second = s.corp.hq[0]!;
    expect(s.cardInstances[second]!.definitionId).toBe(415);
    // Always use the installed quote after the reaction and draw.
    const quote = view()
      .playerView.servers.find((x) => x.id === fort)!
      .root.find((c) => c.instanceId === agenda)!.scoreContinuationQuote;
    expect(quote).toMatchObject({
      complete: true,
      agendaCardId: agenda,
      serverId: fort,
      expiresAtStateVersion: s.stateVersion,
      remainingAdvancementCounters: advances,
      advancementCreditCostPerCounter: 1,
    });
    if (attack) {
      play("gain_credit");
      if (!discounted) {
        play("gain_credit");
        expect(s.corp).toMatchObject({ credits: 3, clicks: 1 });
        play("install_card", second);
        expect(s.corp.scoreArea).not.toContain(agenda);
        expect(s.corp).toMatchObject({ credits: 3, clicks: 0 });
        play("end_turn");
        s = advance(s, "end_turn", undefined, "runner");
        play("mandatory_draw");
      }
    }
    develop(advances);
    play("score_agenda", agenda);
    expect(s.corp.scoreArea).toContain(agenda);
    expect(s.corp).toMatchObject({
      credits: attack ? 0 : discounted ? 3 : 2,
      clicks: !attack && discounted ? 1 : 0,
    });
    if (!attack && discounted) {
      const afterScore = s;
      const cash = advance(afterScore, "gain_credit");
      expect(cash.corp).toMatchObject({ credits: 4, clicks: 0 });
      play("install_card", second);
      expect(s.corp).toMatchObject({ credits: 3, clicks: 0 });
    }
    expect(validateGameState(s).ok).toBe(true);
    return {
      start: hashState(state),
      alternatives: group.alternatives,
      end: hashState(s),
    };
  } finally {
    releaseAiMatchRuntime(state.matchId);
  }
}

it.each(["r1", "r2"] as const)(
  "rechecks both Netwatch paths after a pass and a four-credit HQ loss, grid on %s",
  (grid) => {
    const paths = (["r1", "r2"] as const).flatMap((fort) =>
      [false, true].map((attack) => playSite(grid, fort, attack)),
    );
    expect(new Set(paths.map((p) => p.start)).size).toBe(1);
    for (const path of paths)
      expect(path.alternatives).toEqual(paths[0]!.alternatives);
    expect(new Set(paths.map((p) => p.end)).size).toBe(4);
  },
  60000,
);

it.each(["r1", "r2"] as const)(
  "admits the four-credit score at %s without pre-funding the printed fifth advance",
  (grid) => {
    const { state, ownDeckSnapshot } = pressurePosition(grid, 4);
    const agenda = state.corp.hq[0]!;
    try {
      const initial = inspectPosition(state, ownDeckSnapshot);
      const plan = initial.domain.search.scoreSites[0]!.alternatives.find(
        (p) => p.fort === grid,
      )!;
      expect(plan).toMatchObject({
        heads: [{ usesDevelopmentQuote: true }],
        budget: {
          throughScore: { clicks: 5, advances: 4 },
          next: { spareClicks: 1 },
        },
      });
      expect(
        initial.projects?.find((p) => p.agenda === agenda && p.fort === grid)
          ?.prerequisite,
      ).toBe("ready");
      expect(
        initial.domain.final.find((p) => p.agenda === agenda && p.fort === grid)
          ?.milestone,
      ).toMatchObject({
        basis: "score_conversion_floor",
        target: 4,
        remaining: 0,
      });
      expect(initial.action.actionId).toBe(plan.actionId);
      const finish = (start: GameState, remaining: number) => {
        let s = corpStep(start, ownDeckSnapshot, "end_turn");
        s = advance(s, "end_turn", undefined, "runner");
        s = corpStep(s, ownDeckSnapshot, "mandatory_draw");
        for (let i = 0; i < remaining; i++)
          s = corpStep(s, ownDeckSnapshot, "advance_card", agenda);
        s = corpStep(s, ownDeckSnapshot, "score_agenda", agenda);
        expect(s.corp.scoreArea).toContain(agenda);
        expect(validateGameState(s).ok).toBe(true);
        return s;
      };
      releaseAiMatchRuntime(state.matchId);
      let funded = advance(state, "gain_credit");
      funded = corpStep(funded, ownDeckSnapshot, "install_card", agenda, grid);
      funded = corpStep(funded, ownDeckSnapshot, "advance_card", agenda);
      expect(finish(funded, 3).corp).toMatchObject({ credits: 1, clicks: 0 });
      releaseAiMatchRuntime(state.matchId);
      let direct = advance(state, "install_card", agenda, "corp", grid);
      for (let i = 0; i < 2; i++)
        direct = corpStep(direct, ownDeckSnapshot, "advance_card", agenda);
      const scored = finish(direct, 2);
      expect(scored.corp).toMatchObject({ credits: 0, clicks: 1 });
      expect(advance(scored, "gain_credit").corp).toMatchObject({
        credits: 1,
        clicks: 0,
      });
    } finally {
      releaseAiMatchRuntime(state.matchId);
    }
  },
);

it("keeps safekeeping distinct from a funded score and accounts for a required income click", () => {
  const { state, ownDeckSnapshot } = pressurePosition("r2", 3);
  try {
    const { domain } = inspectPosition(state, ownDeckSnapshot);
    const sites = domain.search.scoreSites[0]!.alternatives;
    expect(sites.find((p) => p.fort === "r1")).toMatchObject({
      budget: { kind: "revalidate", throughScore: null },
    });
    expect(sites.find((p) => p.fort === "r2")).toMatchObject({
      heads: [{ usesDevelopmentQuote: false }],
      budget: {
        throughScore: { clicks: 6, advances: 4 },
        next: { creditClicks: 1, spareClicks: 0, minimumOpeningCredits: 1 },
      },
    });
  } finally {
    releaseAiMatchRuntime(state.matchId);
  }
});
