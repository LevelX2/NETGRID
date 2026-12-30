import {
  createCorpTurnForecast,
  getLegalActions,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { forecastScoreWindows } from "./corp-score-windows";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  pairedIce,
  singleRunPair,
  saveToEleven,
  defendRun,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";

it.each([false, true])(
  "funds both known ICE from the first free decision through scoring (reverse %s)",
  (reverse) => {
    const { start, scanner, corridor, income, agenda, top } = singleRunPair();
    // Only the fixture can see the losing pair below the mandatory draw.
    if (reverse) {
      const pair = [432, 424].map(
        (n) =>
          start.corp.rd.find(
            (id) => start.cardInstances[id]!.definitionId === n,
          )!,
      );
      expect(pair.every(Boolean)).toBe(true);
      start.corp.rd = [
        top,
        ...pair,
        ...start.corp.rd.slice(1).filter((id) => !pair.includes(id)),
      ];
      expect(validateGameState(start).errors).toEqual([]);
    }
    releaseAiMatchRuntime(start.matchId);
    try {
      let state = start;
      const step = () => diagnose(state, "Maestro", corp, true, true, reverse);
      for (const source of [corridor, income]) {
        const { summary, state: next } = step();
        const c = summary.probe.search!.strategicChoice!;
        expect(c.block).toBeNull();
        const { rows, leaders } = validateCompetitionPriceReceipt(c);
        expect(leaders).toEqual([c.selected]);
        expect(c.competition).toMatchObject({
          reason: "change",
          tieBreak: { method: "funded_rd_followup", selected: c.selected },
        });
        expect(summary.legal.find((a) => a.id === summary.choice)?.source).toBe(
          source,
        );
        const winner = rows!.find((r) => r.index === c.selected)!;
        expect(winner.schedule?.opportunity?.rdFollowUp).toEqual({
          status: "funded",
          install: 1,
          rez: 7,
          margin: 0,
        });
        const corrupt = structuredClone(c);
        const tie =
          corrupt.competition && "tieBreak" in corrupt.competition
            ? corrupt.competition.tieBreak
            : undefined;
        if (tie?.method !== "funded_rd_followup")
          throw Error("missing follow-up");
        tie.comparisons[0]!.delta++;
        expect(() => validateCompetitionPriceReceipt(corrupt)).toThrow(
          "corp_explanation:funded_rd_tie",
        );
        state = next;
      }
      state = step().state;
      const fort = state.corp.servers.find((s) => s.id === "r2")!;
      expect(fort.ice).toEqual([corridor]);
      expect(fort.root).toContain(agenda);
      expect(state.corp.credits).toBe(17);
      state = play(state, read(state, "corp", "end_turn"));
      state = saveToEleven(state);
      state = passRunnerAndDraw(state);
      expect(state.corp.hq).toContain(top);
      const stop = step();
      expect(stop.summary.owner).toBe("corp.defend_servers");
      state = stop.state;
      expect(state.corp.servers.find((s) => s.id === "rd")!.ice.at(-1)).toBe(
        scanner,
      );
      for (let i = 0; i < 2; i++) state = step().state;
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
      state = play(state, read(state, "corp", "end_turn"));
      state = play(state, read(state, "runner", "start_run", undefined, "rd"));
      state = defendRun(state, scanner);
      state = play(state, read(state, "runner", "start_run", undefined, "rd"));
      state = play(state, read(state, "runner", "continue_run"));
      expect(state.run).toBeUndefined();
      state = play(state, read(state, "runner", "start_run", undefined, "r2"));
      state = defendRun(state, corridor);
      expect(state.corp.credits).toBe(3);
      state = passRunnerAndDraw(state);
      for (let i = 0; i < 4; i++) state = step().state;
      expect(state.corp.scoreArea).toContain(agenda);
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it.each([
  { held: 451, pox: 0, status: "funded" },
  { held: 451, pox: 2, status: "short" },
  { held: 449, pox: 0, status: "breakable" },
])("requotes a held layer on the closed board %j", ({ held, pox, status }) => {
  const { start, scanner, corridor, income, agenda } = singleRunPair();
  // Keep the installed wall at r1. Use a distinct copy from R&D.
  const source =
    held === 451
      ? corridor
      : start.corp.rd.find(
          (id) => start.cardInstances[id]!.definitionId === held,
        )!;
  if (source !== corridor) {
    start.corp.hq[start.corp.hq.indexOf(corridor)] = source;
    start.corp.rd[start.corp.rd.indexOf(source)] = corridor;
    start.cardInstances[source]!.zone = { side: "corp", zone: "hq" };
    start.cardInstances[corridor]!.zone = { side: "corp", zone: "rd" };
  }
  if (pox) start.poxCountersByServer = { rd: pox };
  expect(validateGameState(start).errors).toEqual([]);
  const fort = play(
    start,
    read(start, "corp", "install_card", scanner, "new_remote"),
  );
  const state = play(fort, read(fort, "corp", "play_operation", income));
  const forecast = (from: GameState) => {
    const install = read(from, "corp", "install_card", agenda, "r2");
    const step = createCorpTurnForecast(from, true).start(install.actionId);
    if (!step.known || !step.runnerWindow.complete) throw Error("open window");
    return step.runnerWindow;
  };
  const before = hashState(state);
  const window = forecast(state);
  expect(window.heldRdIce?.source).toBe(source);
  expect(window.heldRdIce?.projectedView).not.toHaveProperty("legalActions");
  expect(window.projectedView.own.credits).toBe(17);
  expect(hashState(state)).toBe(before);
  const twin = structuredClone(state);
  twin.corp.rd.reverse();
  twin.runner.stack.reverse();
  twin.runner.grip.reverse();
  expect(forecast(twin)).toEqual(window);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: corp,
  });
  const plan = forecastScoreWindows(
    input,
    window,
    7,
    undefined,
    undefined,
    true,
  )?.[0];
  expect(plan?.opportunity?.rdAfterSaving?.terminal).toBe(true);
  if (status === "breakable") {
    expect(plan?.opportunity?.rdFollowUp).toBeUndefined();
  } else {
    expect(plan?.opportunity?.rdFollowUp).toEqual({
      status,
      rez: 4,
      install: pox ? 2 : 1,
      margin: pox ? -1 : 0,
    });
  }
});

it("does not claim a funded follow-up with one credit missing", () => {
  const { start, scanner, income } = singleRunPair(12);
  const state = play(
    start,
    read(start, "corp", "install_card", scanner, "new_remote"),
  );
  const { summary } = diagnose(state, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  const { rows } = validateCompetitionPriceReceipt(c);
  const operation = summary.legal.find((a) => a.source === income)!;
  const price = rows!.find(
    (r) => c.bindings[r.index]!.action === operation.id,
  )!;
  expect(price.schedule?.opportunity?.rdFollowUp).toEqual({
    status: "short",
    install: 1,
    rez: 4,
    margin: -1,
  });
  expect(c.competition).not.toMatchObject({
    tieBreak: { method: "funded_rd_followup" },
  });
});

it("checks both known ICE when two early runs strand the operation", () => {
  const { start, scanner, corridor, agenda, income } = pairedIce();
  // Same cards and deadline, but spend the spare click on the second
  // layer now. Both stops are affordable before the Corp plays for cash.
  let state = play(
    start,
    read(start, "corp", "install_card", scanner, "new_remote"),
  );
  state = play(state, read(state, "corp", "install_card", agenda, "r2"));
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.type === "play_operation" && a.source === income,
    ),
  ).toBe(true);
  state = play(state, read(state, "corp", "install_card", corridor, "rd"));
  state = play(state, read(state, "corp", "end_turn"));
  releaseAiMatchRuntime(start.matchId);
  try {
    state = play(state, read(state, "runner", "start_run", undefined, "rd"));
    state = defendRun(state, corridor);
    state = play(state, read(state, "runner", "start_run", undefined, "r2"));
    state = defendRun(state, scanner);
    state = passRunnerAndDraw(state);
    expect(state.corp.credits).toBe(1);
    expect(state.corp.hq).toContain(income);
    expect(
      getLegalActions(state, "corp").some(
        (a) => a.type === "play_operation" && a.source === income,
      ),
    ).toBe(false);
    for (let i = 0; i < 3; i++)
      state = diagnose(state, "Maestro", corp, true, true).state;
    expect(state.cardInstances[agenda]!.advancementCounters).toBeLessThan(2);
    verifyReplay(start, state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});
