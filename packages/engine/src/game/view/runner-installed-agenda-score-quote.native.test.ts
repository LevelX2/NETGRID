import { describe, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-f450-10311-followup-theorem-proof-167.json";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { removeFromAllZones } from "../state/zone-mutation";
import {
  publicInstallationOf,
  settlePublicInstallations,
} from "../state/public-installation";
import { quoteRunnerInstalledAgendaScores } from "./runner-installed-agenda-score-quote";

/** Controlled current-rules position: no historical event prefix is replayed. */
function position(clicks = 2, copies = 2) {
  const state = structuredClone(
    checkpoint.engine.testOnlyGameState,
  ) as unknown as GameState;
  state.runner.clicks = clicks;
  state.runner.tags = 1;
  const first = state.runner.rig.programs.find(
    (id) =>
      state.cardInstances[id]?.installedAsRunnerProgram?.scoreAsAgendaAction,
  )!;
  expect(state.cardInstances[first]).toMatchObject({
    definitionId: 8,
    owner: "corp",
    controller: "runner",
  });
  if (copies === 2) {
    const second = state.corp.rd.at(-1)!;
    removeFromAllZones(state, second);
    const card = structuredClone(state.cardInstances[first]!);
    delete card.publicInstallation;
    state.cardInstances[second] = { ...card, instanceId: second };
    state.runner.rig.programs.push(second);
    state.runner.memoryLimit += 2;
    state.runner.memoryUsed += 2;
  }
  settlePublicInstallations(state);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}
function nativeScore(state: GameState, actionId: string) {
  const action = getLegalActions(state, "runner").find(
    (a) => a.actionId === actionId,
  )!;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `score-quote-${state.stateVersion}`,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.runner.scoreArea).toContain(action.source);
  expect(result.state.runner.clicks).toBe(state.runner.clicks - 1);
  return result.state;
}
describe("native installed-agenda quote binding", () => {
  it("proves two distinct public sources and pays both native score conversions through a win", () => {
    const initial = position();
    const view = getPlayerView(initial, "runner");
    expect(view.legalActions.some((a) => a.type === "remove_tag")).toBe(true);
    const before = hashState(initial);
    const quotes = quoteRunnerInstalledAgendaScores(initial, view);
    expect(hashState(initial)).toBe(before);
    expect(quotes).toHaveLength(2);
    const ids = initial.runner.rig.programs.filter(
      (id) =>
        initial.cardInstances[id]?.installedAsRunnerProgram
          ?.scoreAsAgendaAction,
    );
    const refs = ids.map((id) => publicInstallationOf(initial, id));
    expect(new Set(refs).size).toBe(2);
    for (const q of quotes) {
      expect(q.agendaPoints).toBe(3);
      expect(q.winningSources).toEqual([
        q.sourceCardInstanceId,
        refs.find((ref) => ref !== q.sourceCardInstanceId),
      ]);
      for (const id of ids) expect(JSON.stringify(q)).not.toContain(`"${id}"`);
    }
    const first = nativeScore(initial, quotes[0]!.actionId);
    expect(first.winner).toBeNull();
    const next = quoteRunnerInstalledAgendaScores(
      first,
      getPlayerView(first, "runner"),
    );
    expect(next).toHaveLength(1);
    expect(next[0]!.winningSources).toEqual([next[0]!.sourceCardInstanceId]);
    const end = nativeScore(first, next[0]!.actionId);
    expect(end.winner).toBe("runner");
    expect(end.runner.clicks).toBe(0);
    expect(end.runner.tags).toBe(1);
    expect(end.runner.memoryUsed).toBe(initial.runner.memoryUsed - 4);
    expect(end.runner.scoreArea).toEqual(expect.arrayContaining(ids));
    const replay = replayEvents(
      initial,
      end.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(end));
  });
  it("does not claim a two-source win when only one click can be paid", () => {
    const state = position(1);
    const quotes = quoteRunnerInstalledAgendaScores(
      state,
      getPlayerView(state, "runner"),
    );
    expect(quotes).toHaveLength(2);
    expect(quotes.every((q) => q.winningSources.length === 0)).toBe(true);
    expect(nativeScore(state, quotes[0]!.actionId).winner).toBeNull();
  });
  it("uses the instance's actual point value for an immediate native win", () => {
    const state = position(1, 1);
    const id = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]?.installedAsRunnerProgram,
    )!;
    state.cardInstances[id]!.counters = { agenda: 2 };
    const [quote] = quoteRunnerInstalledAgendaScores(
      state,
      getPlayerView(state, "runner"),
    );
    expect(quote).toMatchObject({
      agendaPoints: 5,
      winningSources: [publicInstallationOf(state, id)],
    });
    expect(nativeScore(state, quote!.actionId).winner).toBe("runner");
  });
  it.each([
    "version",
    "expiry",
    "side",
    "type",
    "timing",
    "raw_source",
    "raw_ability",
    "definition",
    "controller",
    "duplicate_visible_source",
  ] as const)(
    "rejects a malformed %s binding without mutating state",
    (kind) => {
      const state = position();
      const view = getPlayerView(state, "runner");
      const offer = view.legalActions.find(
        (a) => a.payload?.cardImplementationScoresSourceAsAgenda === true,
      )!;
      const native = getLegalActions(state, "runner").find(
        (a) => a.actionId === offer.actionId,
      )!;
      const card = view.own.rig!.find((c) => c.instanceId === offer.source)!;
      if (kind === "version") view.stateVersion--;
      if (kind === "expiry") offer.expiresAtStateVersion--;
      if (kind === "side") offer.side = "corp";
      if (kind === "type") offer.type = "gain_credit";
      if (kind === "timing") offer.timingPoint = "corp_action.main";
      if (kind === "raw_source") offer.source = native.source;
      if (kind === "raw_ability")
        offer.abilityRef!.sourceCardInstanceId = native.source;
      if (kind === "definition") card.definitionId = 54;
      if (kind === "controller") card.controller = "corp";
      if (kind === "duplicate_visible_source")
        view.own.rig!.push(structuredClone(card));
      const snapshot = structuredClone(state);
      expect(() => quoteRunnerInstalledAgendaScores(state, view)).toThrow();
      expect(state).toEqual(snapshot);
    },
  );
  it("keeps proofs out of both player views and invariant under concealed HQ order", () => {
    const state = position();
    const other = structuredClone(state);
    other.corp.hq.reverse();
    expect(
      quoteRunnerInstalledAgendaScores(state, getPlayerView(state, "runner")),
    ).toEqual(
      quoteRunnerInstalledAgendaScores(other, getPlayerView(other, "runner")),
    );
    for (const side of ["runner", "corp"] as const)
      expect(getPlayerView(state, side)).not.toHaveProperty(
        "runnerInstalledAgendaScoreQuotes",
      );
  });
});
