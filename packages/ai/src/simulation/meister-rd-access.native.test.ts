import { validateGameState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  offensiveMidgame,
  saveToEleven,
  breakRdWall,
  defendRun,
  passRunnerAndDraw,
  projectedWindowRisk,
} from "./meister-money-clicks.test-support";

it.each([521, 451])(
  "checks two lethal single accesses after saving against a fresh R&D defense (draw %i)",
  (draw) => {
    const start = offensiveMidgame(false, { runnerCredits: 5 });
    // Only the test knows the order. The first run must remove the top
    // card for the second. The other draw changes only the defense.
    const cards = [draw, 432, 424].map(
      (definition) =>
        start.corp.rd.find(
          (id) => start.cardInstances[id]!.definitionId === definition,
        )!,
    );
    expect(cards.every(Boolean)).toBe(true);
    start.corp.rd = [
      ...cards,
      ...start.corp.rd.filter((id) => !cards.includes(id)),
    ];
    expect(validateGameState(start).errors).toEqual([]);
    releaseAiMatchRuntime(start.matchId);
    try {
      let state = start;
      for (let i = 0; i < 3; i++)
        state = diagnose(state, "Maestro", corp, true, true).state;
      const fort = state.corp.servers.find((s) => s.id === "r2")!;
      expect(fort.root).toHaveLength(1);
      expect(state.corp.credits).toBe(17);
      expect(state.cardInstances[fort.root[0]!]!.advancementCounters).toBe(0);
      state = play(state, read(state, "corp", "end_turn"));
      state = saveToEleven(state);
      state = passRunnerAndDraw(state);
      expect(state.runner.credits).toBe(11);
      const after = diagnose(state, "Maestro", corp, true, true);
      const c = after.summary.probe.search!.strategicChoice!;
      const rows = validateCompetitionPriceReceipt(c).rows!;
      const chosen = rows.find((row) => row.index === c.selected)!;
      state = after.state;
      const planned = c.options[c.selected]!.outlook!.steps.map(
        (step) => step.type,
      );
      for (let i = 1; i < 3; i++) {
        const result = diagnose(state, "Maestro", corp, true, true);
        const decision = result.summary.probe.search!.strategicChoice!;
        validateCompetitionPriceReceipt(decision);
        expect(
          decision.options[decision.selected]!.outlook!.steps.map(
            (step) => step.type,
          ),
        ).toEqual(planned.slice(i));
        state = result.state;
      }
      const { risk } = projectedWindowRisk(state);
      expect(risk).toMatchObject({
        knowledge: "known",
        terminalAccessPossible: draw !== 451,
        maximumAccessiblePoints: draw === 451 ? 0 : 8,
        jointRezCredits: draw === 451 ? 11 : 7,
      });
      state = play(state, read(state, "corp", "end_turn"));
      if (draw === 451) {
        expect(chosen.attack).toMatchObject({
          rd: 0,
          maximum: 0,
          terminal: false,
        });
        expect(chosen.schedule).toMatchObject({
          kind: "next",
          jointRez: 11,
          access: 0,
        });
        state = play(
          state,
          read(state, "runner", "start_run", undefined, "rd"),
        );
        state = defendRun(state, cards[0]!);
        state = play(
          state,
          read(state, "runner", "start_run", undefined, "r2"),
        );
        state = defendRun(state, fort.ice[0]!);
        expect(state.corp.credits).toBe(3);
        expect(state.cardInstances[fort.root[0]!]!.advancementCounters).toBe(2);
        expect(planned).toEqual([
          "install_card",
          "advance_card",
          "advance_card",
        ]);
        state = passRunnerAndDraw(state);
        for (let i = 0; i < 4; i++) {
          const result = diagnose(state, "Maestro", corp, true, true);
          expect(
            result.summary.legal.find((a) => a.id === result.summary.choice),
          ).toMatchObject({
            type: i === 3 ? "score_agenda" : "advance_card",
            source: fort.root[0],
          });
          state = result.state;
        }
        expect(state.corp.scoreArea).toContain(fort.root[0]);
        expect(state.corp.credits).toBe(0);
      } else {
        expect(chosen.attack).toMatchObject({
          rd: 1,
          maximum: 8,
          terminal: true,
        });
        expect(planned).toEqual([
          "advance_card",
          "advance_card",
          "gain_credit",
        ]);
        expect(state.cardInstances[fort.root[0]!]!.advancementCounters).toBe(2);
        for (const agenda of cards.slice(1)) {
          expect(state.corp.rd[0]).toBe(agenda);
          state = breakRdWall(state);
          state = play(state, read(state, "runner", "access_card"));
          state = play(state, read(state, "runner", "steal_agenda"));
          expect(state.runner.scoreArea).toContain(agenda);
        }
        expect(state.winner).toBe("runner");
      }
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);
