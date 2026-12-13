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
    ...simulationEngineRuntimeOptions(state),
    corpAgendaProbe: probe,
  });
  const domain = requireCorpDomain(probe.strategy!);
  const p = corpPlanOffers(domain, state.stateVersion, input.actionNumber);
  expect(hashState(state)).toBe(before);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const planning = decision.decisionDebug?.planFirstDecision?.turnPlanning;
  return { domain, p, action, planning };
}

function checkOffers(
  { domain, p, action, planning }: ReturnType<typeof inspectPosition>,
  agendaId: string,
  fast: string,
  target: string,
  baseAdvances: number,
) {
  const urgent = baseAdvances === 3;
  // This characterizes today's tie at the Runner boundary. The module
  // preference wins even when r2 would save a click and a credit next turn.
  if (!urgent)
    expect(planning?.shadowComparison).toMatchObject({
      liveActionId: action.actionId,
      shadowActionId: action.actionId,
    });
  expect(action).toMatchObject({
    type: "install_card",
    source: agendaId,
    payload: { serverId: urgent ? fast : "r1", placement: "root" },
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
      fort === target ? "retained" : "removed",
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
        target: "r1",
        policy: "lease",
      });
      checkOffers(free, first, fast, "r1", baseAdvances);
      expect(free.p.trace.some((t) => t.reason === "lease_server_order")).toBe(
        true,
      );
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
