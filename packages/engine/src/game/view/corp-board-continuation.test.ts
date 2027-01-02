import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  quoteCorpActionRisk,
  quoteCorpAgendaInstallRisk,
  quoteCorpAgendaInstallRisks,
  quoteCorpScoreDevelopment,
  replayEvents,
  withEngineFactFrame,
} from "../../index";
import {
  apply,
  edgerunnerInstallWindowStart,
  passRestrictedCorpInstallWindow,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";
import { addCorpActionDebt } from "../turn/turn-basic-execution";
import { findCurrentLegalAction } from "../legal-actions";
import { projectCorpBoard } from "./corp-projection-support";

function opening() {
  const { initial } = edgerunnerInstallWindowStart();
  const ice = addCorpCardToHqForTest(initial, 449, "board");
  const agenda = addCorpCardToHqForTest(initial, 402, "board");
  initial.corp.credits = 20;
  return { initial, ice, agenda };
}

it("shares only unaffected ICE between placements and reprices distant ICE on replacement", () => {
  const { initial, agenda } = opening();
  // The added test copies must not force a discard before the Runner window.
  initial.corp.maxHandSize = initial.corp.hq.length;
  addRezzedCorpIceForTest(initial, 449, "r1", "first");
  addRezzedCorpIceForTest(initial, 449, "r2", "second");
  addRezzedCorpRootForTest(initial, 529, "r3", "masons");
  const wall = addRezzedCorpIceForTest(initial, 444, "rd", "wall");
  initial.cardInstances[wall]!.faceup = false;
  initial.cardInstances[wall]!.rezzed = false;
  const before = hashState(initial);
  const offers = getLegalActions(initial, "corp").filter(
    (a) => a.type === "install_card" && a.source === agenda,
  );
  expect(offers.map((a) => a.payload?.serverId)).toEqual(
    expect.arrayContaining(["r1", "r2", "r3", "new_remote"]),
  );
  const separate = offers.map((offer) => quoteCorpAgendaInstallRisk(initial, offer));
  for (const order of [offers, [...offers].reverse()]) {
    const batch = quoteCorpAgendaInstallRisks(initial, order);
    expect(offers.map((offer) => batch.get(offer))).toStrictEqual(separate);
    const costAt = (target: string) => {
      const offer = offers.find((a) => a.payload?.serverId === target)!;
      const quote = batch.get(offer);
      if (!quote?.complete) throw new Error("Missing installation at " + target);
      if (!quote.runnerWindow.complete) throw new Error(quote.runnerWindow.reason);
      return [quote.projectedView, quote.runnerWindow.projectedView].map(
        (view) => view.servers.find((s) => s.id === "rd")!.ice[0]!.effectiveRezCostQuote,
      );
    };
    const first = costAt("r1");
    const second = costAt("r2");
    expect(first).toEqual(second);
    expect(first[0]).not.toBe(second[0]);
    for (const cost of first)
      expect(cost).toMatchObject({ complete: true, finalCredits: 2 });
    for (const cost of costAt("r3"))
      expect(cost).toMatchObject({ complete: true, finalCredits: 4 });
  }
  expect(hashState(initial)).toBe(before);
});

it("keeps the complete Corp board and the exact native end without offering a second HQ placement", () => {
  const { initial, ice, agenda } = opening();
  const head = getLegalActions(initial, "corp").find(
    (a) => a.source === agenda && a.payload?.serverId === "new_remote",
  )!;
  const after = apply(initial, "corp", (a) => a.actionId === head.actionId);
  const full = getLegalActions(after, "corp");
  const install = full.find(
    (a) => a.type === "install_card" && a.source === ice,
  )!;
  expect(install).toBeDefined();
  const end = full.find((a) => a.type === "end_turn")!;
  const {
    legalActions,
    publicEvents: _,
    ...expected
  } = getPlayerView(after, "corp", { publicEventLimit: 0 });
  expect(legalActions).toContainEqual(install);
  const before = structuredClone(initial);
  withEngineFactFrame(() => {
    const risk = quoteCorpAgendaInstallRisk(initial, head);
    expect(risk?.complete && risk.projectedView).toEqual(expected);
    const board = projectCorpBoard(after, "risk");
    expect(board.view).toEqual(expected);
    expect(board.actions.some((a) => a.source === ice)).toBe(false);
    expect(board.actions).toContainEqual(end);
    expect(board.actions.filter((a) => a.type === "advance_card")).toEqual(
      full.filter((a) => a.type === "advance_card"),
    );
    expect(quoteCorpScoreDevelopment(initial, head)).toMatchObject({
      complete: true,
      steps: ["advance_agenda", "advance_agenda"],
    });
    const closing = board.actions.find((a) => a.type === "end_turn")!;
    closing.label = "local edit";
    expect(findCurrentLegalAction(after, "corp", end.actionId)).toEqual(end);
    expect(findCurrentLegalAction(after, "corp", install.actionId)).toEqual(
      install,
    );
    expect(getLegalActions(after, "corp")).toEqual(full);
    expect(projectCorpBoard(after, true).actions).toContainEqual(install);
    const closed = apply(after, "corp", (a) => a.actionId === end.actionId);
    const replay = replayEvents(
      initial,
      closed.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(closed));
  });
  expect(initial).toEqual(before);
});

it("revalidates the closing offer and funding after changes at the same version", () => {
  const { initial, agenda } = opening();
  const after = apply(
    initial,
    "corp",
    (a) => a.source === agenda && a.payload?.serverId === "new_remote",
  );
  withEngineFactFrame(() => {
    const { actions } = projectCorpBoard(after, "risk");
    const submit = (type: "advance_card" | "end_turn") =>
      applyAction(after, {
        matchId: after.matchId,
        side: "corp",
        actionId: actions.find((a) => a.type === type)!.actionId,
        clientKnownStateVersion: after.stateVersion,
      });
    expect(submit("advance_card").ok).toBe(true);
    after.corp.credits = 0;
    expect(submit("advance_card").ok).toBe(false);
    projectCorpBoard(after, "risk");
    addCorpActionDebt(after, { amount: 1, reason: "test", source: agenda });
    const before = structuredClone(after);
    expect(submit("end_turn").ok).toBe(false);
    expect(after).toEqual(before);
  });
});

it("retains agenda placements after funding and across restricted install windows", () => {
  const { initial, agenda } = opening();
  const credit = getLegalActions(initial, "corp").find(
    (a) => a.type === "gain_credit",
  )!;
  const quote = quoteCorpActionRisk(initial, credit, {
    includeAgendaContinuations: true,
  });
  expect(quote?.complete && quote.agendaInstallContinuations).toContainEqual(
    expect.objectContaining({
      agendaCardId: agenda,
      targetServerId: "new_remote",
    }),
  );

  const { played, first } = edgerunnerInstallWindowStart();
  const runner = passRestrictedCorpInstallWindow(first, "corp");
  const closed = passRestrictedCorpInstallWindow(runner, "runner");
  expect(
    getLegalActions(played, "corp").some((a) => a.type === "install_card"),
  ).toBe(true);
  for (const state of [played, first, runner, closed]) {
    expect(projectCorpBoard(state, "risk")).toEqual(projectCorpBoard(state));
  }
});
