import {
  createCorpTurnForecast,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import { agendaRiskFixture } from "../corp/score/agenda-risk.native.test-support";
import { assessCorpAgendaWindowRisk } from "../corp/defense/corp-agenda-window-risk";
import { assessOpeningDefense } from "../corp/defense/corp-opening-defense";
import { positionBoard, positionDelta } from "../plans/corp-position-value";
import { midgameWindow } from "../plans/corp-midgame-window";
import { observeAgendaWindow } from "../plans/corp-agenda-observation";
import { projectCorpPosition } from "./corp-position-features";

function setup(agendasInHq = 2) {
  const game = agendaRiskFixture({
    name: "corp-position-after-discard",
    agendasInHq,
    handIceCount: 5 - agendasInHq,
    credits: 20,
  });
  const start = game.state;
  const [discard, keep] = game
    .view()
    .own.gripOrHq.filter((c) => c.type === "agenda");
  game.perform("end_turn");
  const pending = game.state.pendingChoice!;
  expect(pending.source).toBe("discard_phase");
  const choice = getLegalActions(game.state, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  game.apply(choice, {
    choiceId: pending.choiceId,
    selectedOptionIds: [
      pending.options.find((o) => o.value === discard!.instanceId)!.id,
    ],
  });
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  game.installIce();
  expect(validateGameState(game.state).ok).toBe(true);
  return { game, start, discard: discard!, keep: keep! };
}

it("opens the last-click comparison for a remaining HQ agenda, not for the discard", () => {
  for (const count of [1, 2]) {
    const { game } = setup(count);
    game.perform("gain_credit");
    const input = game.input();
    expect(input.playerView.own.clicks).toBe(1);
    const credit = input.legalActions.find((a) => a.type === "gain_credit")!;
    const result = midgameWindow(input, credit.actionId, {
      immediate: {
        clicks: credit.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0),
      },
      forecast: { reserve: null },
    });
    if (count === 1)
      expect(result).toEqual({ known: false, reason: "no_current_agenda" });
    else
      expect(result).toMatchObject({
        known: true,
        profile: { withoutRez: { agendaAccess: null } },
      });
  }
});

it("keeps a discarded agenda in Archives risk but out of the strategy horizon and site explanation", () => {
  const { game, start, discard, keep } = setup();
  const input = game.input();
  expect(
    input.playerView.servers
      .find((s) => s.id === "archives")
      ?.root.map((c) => c.instanceId),
  ).toEqual([discard.instanceId]);
  expect(projectCorpPosition(input)).toMatchObject({
    installedAgendas: 0,
    hqAgendas: 1,
  });
  const wait = createCorpTurnForecast(game.state, true).wait();
  if (!wait.complete) throw Error(wait.reason);
  const value = positionBoard(input, input.playerView, wait, false, true);
  expect(value).toMatchObject({
    agendas: 0,
    progress: 0,
    nextTurn: 0,
    secondTurn: 0,
    horizon: { nextPoints: 0, secondPoints: 0 },
  });
  const risk = assessCorpAgendaWindowRisk(input);
  if (risk.knowledge !== "known") throw Error(risk.reason);
  expect(risk.servers.find((s) => s.serverId === "archives")).toMatchObject({
    maximumPoints: discard.agendaPoints,
    accessProbability: { numerator: 1, denominator: 1 },
  });
  expect(
    observeAgendaWindow(input.playerView, wait.projectedView, risk).sites,
  ).toEqual([]);

  game.perform(
    "install_card",
    (a) => a.source === keep.instanceId && a.payload?.serverId === "r1",
  );
  const installed = game.input();
  expect(projectCorpPosition(installed)).toMatchObject({
    installedAgendas: 1,
    hqAgendas: 0,
  });
  game.perform("advance_card", (a) => a.source === keep.instanceId);
  const next = game.input();
  const end = createCorpTurnForecast(game.state, true).wait();
  if (!end.complete) throw Error(end.reason);
  const updated = positionBoard(next, next.playerView, end, false, true);
  expect(updated).toMatchObject({ agendas: 1, progress: 1 });
  expect(updated.nextTurn + updated.secondTurn).toBe(1);
  const context = {
    pointsToWin: 7,
    intent: { reserve: { kind: "credits", required: 0 } },
    position: projectCorpPosition(input),
    tools: [],
    deck: { automatic: { primary: [] } },
  } as unknown as Parameters<typeof positionDelta>[0];
  // Only an actual installation can create the first scoring window.
  const change = positionDelta(context, value, updated);
  expect(change.progress).toBe(10);
  expect(change.timing).toBe(updated.nextTurn ? 14 : 6);
  const quote = assessCorpAgendaWindowRisk(next);
  const bill = assessOpeningDefense(next, 0);
  expect(bill).toMatchObject({
    known: true,
    profile: {
      withoutRez: { agendaAccess: 1 },
      defenseFirst: { agendaAccess: 0 },
    },
  });
  if (!bill.known) throw Error(bill.reason);
  expect(bill.profile.defenseFirst.maximumPoints).toBeGreaterThanOrEqual(
    discard.agendaPoints!,
  );
  const trace = observeAgendaWindow(
    installed.playerView,
    end.projectedView,
    quote,
  );
  expect(trace.sites).toHaveLength(1);
  expect(trace.sites[0]).toMatchObject({
    source: keep.instanceId,
    server: "r1",
    firstMarker: true,
    markers: 1,
    prior: { server: "r1", markers: 0 },
  });
  const stale = structuredClone(end.projectedView);
  stale.servers.find((s) => s.id === "r1")!.root[0]!.scoreContinuationQuote!
    .expiresAtStateVersion--;
  expect(() => observeAgendaWindow(installed.playerView, stale, quote)).toThrow(
    "corp_agenda_observation:continuation",
  );
  game.perform("end_turn");
  game.perform(
    "start_run",
    (a) => a.payload?.serverId === "archives",
    "runner",
  );
  for (let i = 0; game.state.run && i < 8; i++) {
    const action = getLegalActions(game.state, "runner").find(
      (a) =>
        a.type === "continue_run" ||
        a.type === "access_card" ||
        a.type === "steal_agenda",
    );
    if (!action) throw Error(game.state.timingPoint);
    game.apply(action);
  }
  expect(game.state.run).toBeUndefined();
  expect(game.state.runner.scoreArea).toEqual([discard.instanceId]);
  expect(game.view().opponent.agendaPoints).toBe(discard.agendaPoints);
  expect(game.state.corp.archives).toEqual([]);
  const after = assessCorpAgendaWindowRisk(game.input());
  if (after.knowledge !== "known") throw Error(after.reason);
  expect(after.servers.some((s) => s.serverId === "archives")).toBe(false);
  expect(after.servers.some((s) => s.serverId === "r1")).toBe(true);
  const actual = replayEvents(
    start,
    game.state.eventLog.slice(start.eventLog.length),
  );
  expect(
    actual.ok && actual.actualFinalStateHash === hashState(game.state),
  ).toBe(true);
});
