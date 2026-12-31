import { validateGameState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { reviewOffense } from "./corp-plan-ranking";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  offensiveMidgame,
  defendRun,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";

function nextDefense(
  draw: number,
  cash: number,
  breaker: boolean,
  runnerCredits: number,
) {
  const start = offensiveMidgame(false, { runnerCredits, cash });
  const top = start.corp.rd.find(
    (id) => start.cardInstances[id]!.definitionId === draw,
  )!;
  expect(top).toBeDefined();
  start.corp.rd.splice(start.corp.rd.indexOf(top), 1);
  start.corp.rd.unshift(top);
  if (breaker) {
    RealEngineFixtureBuilder.forState(start).withRunnerProgramInstalled(226);
    start.runner.memoryUsed++;
  }
  expect(validateGameState(start).errors).toEqual([]);
  const own = (d: number) =>
    start.corp.hq.find((id) => start.cardInstances[id]!.definitionId === d)!;
  const scanner = own(442),
    agenda = own(424);
  // Prescribe the same fort run (including no break) before varying
  // the actual hand, reserve and visible rig in the next Corp turn.
  let state = play(
    start,
    read(start, "corp", "install_card", scanner, "new_remote"),
  );
  state = play(state, read(state, "corp", "play_operation", own(493)));
  state = play(state, read(state, "corp", "install_card", agenda, "r2"));
  state = play(state, read(state, "corp", "end_turn"));
  state = play(state, read(state, "runner", "start_run", undefined, "r2"));
  state = play(state, read(state, "corp", "rez_ice", scanner));
  state = play(state, read(state, "runner", "continue_run"));
  expect(state.run).toBeUndefined();
  state = passRunnerAndDraw(state);
  expect(state.corp.hq).toContain(top);
  return { start, state, agenda, top };
}

it.each(
  [
    { draw: 451, cash: 13, breaker: false, kind: "next", rd: 0 },
    { draw: 451, cash: 12, breaker: false, kind: "second", rd: 0 },
    { draw: 451, cash: 13, breaker: true, kind: "next", rd: 1 },
    { draw: 449, cash: 13, breaker: false, kind: "next", rd: 1 },
    { draw: 521, cash: 13, breaker: false, kind: "next", rd: 1 },
  ].flatMap((base) => [
    { ...base, runnerCredits: 5 },
    { ...base, runnerCredits: 7, kind: base.breaker ? "second" : base.kind },
  ]),
)(
  "reassesses R&D and the fixed scoring deadline after the first fort run and draw %j",
  ({ draw, cash, breaker, kind, rd, runnerCredits }) => {
    const {
      start,
      state: initial,
      agenda,
      top,
    } = nextDefense(draw, cash, breaker, runnerCredits);
    releaseAiMatchRuntime(start.matchId);
    try {
      const first = diagnose(initial, "Maestro", corp, true, true);
      const c = first.summary.probe.search!.strategicChoice!;
      const { rows } = validateCompetitionPriceReceipt(c);
      const ice = first.summary.legal.find(
        (a) => a.source === top && a.mode === "ice" && a.target === "rd",
      );
      const install = rows!.find(
        (row) => c.bindings[row.index]!.action === ice?.id,
      );
      const chosen = rows!.find((row) => row.index === c.selected)!;
      if (draw === 521) expect(ice).toBeUndefined();
      else {
        expect(install?.attack.rd).toBe(rd);
        expect(install?.schedule?.kind).toBe(kind);
      }
      expect(chosen.attack.rd).toBe(rd);
      if (rd === 1) {
        const action = first.summary.legal.find(
          (a) => a.id === first.summary.choice,
        );
        if (breaker) expect(chosen.schedule?.access).toBe(1);
        if (breaker && runnerCredits === 5) {
          expect(first.summary.owner).toBe("corp.defend_servers");
          expect(c.bindings[c.selected]?.site).toBe("r2");
        } else if (!breaker && runnerCredits === 7) {
          // A single breach still fits, but the surcharge prevents two.
          expect(action).toMatchObject({ definition: 567, target: "rd" });
          expect(chosen.attack).toMatchObject({ maximum: 4, terminal: false });
        } else {
          expect(first.state.cardInstances[agenda]?.advancementCounters).toBe(
            1,
          );
        }
        verifyReplay(start, first.state);
        return;
      }
      expect(c.selected).toBe(install!.index);
      expect(install!.schedule!.jointRez).toBe(4);
      // Compare the incumbent as a challenger as well. A paid stop with a
      // later score is different from a stop at the original deadline.
      const advance = rows!.find(
        (row) => row.endings?.[0]?.path[0] === "advance_card",
      )!;
      expect(
        reviewOffense(rows!, advance.index)?.find(
          (row) => row.index === install!.index,
        )?.response,
      ).toBe("covered");
      expect(first.state.corp.credits).toBe(cash - 4);
      let state = first.state;
      for (let i = 0; i < 2; ++i)
        state = diagnose(state, "Maestro", corp, true, true).state;
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(
        cash === 12 ? 1 : 2,
      );
      state = play(state, read(state, "corp", "end_turn"));
      state = play(state, read(state, "runner", "start_run", undefined, "rd"));
      if (cash === 12) {
        expect(install!.schedule).toMatchObject({
          free: 4,
          advance: 4,
          shortfall: 0,
        });
        expect(install!.schedule!.opportunity?.scoreFirst).toBeUndefined();
        state = defendRun(state, top);
        expect(state.corp.credits).toBe(4);
        verifyReplay(start, state);
        // Spending the last click on a second counter leaves the stop unfunded.
        const rush = install!.endings!.find(
          (e) => e.path[2] === "advance_card",
        )!;
        expect(rush.total).toBe(install!.total);
        expect(rush.schedule!.opportunity?.scoreFirst).toMatchObject({
          status: "known",
          shortfall: 1,
          reserved: 3,
          rez: 0,
          access: 0,
          rd: 1,
          maximum: runnerCredits === 7 ? 8 : 4,
          terminal: runnerCredits === 7,
        });
        releaseAiMatchRuntime(start.matchId);
        state = first.state;
        for (let i = 0; i < 2; ++i)
          state = play(state, read(state, "corp", "advance_card", agenda));
        state = play(state, read(state, "corp", "end_turn"));
        state = play(
          state,
          read(state, "runner", "start_run", undefined, "rd"),
        );
        state = defendRun(state, top, false);
        expect(state.cardInstances[top]?.rezzed).toBe(false);
        expect(state.corp.credits).toBe(6);
      } else {
        expect(install!.schedule!.opportunity?.scoreFirst).toBeUndefined();
        state = defendRun(state, top);
        expect(state.corp.credits).toBe(3);
        state = passRunnerAndDraw(state);
        for (let i = 0; i < 4; i++)
          state = diagnose(state, "Maestro", corp, true, true).state;
        expect(state.corp.scoreArea).toContain(agenda);
      }
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);
