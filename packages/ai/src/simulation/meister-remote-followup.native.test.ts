import { appendFileSync } from "node:fs";
import { getLegalActions, getPlayerView, hashState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  chooseRunDefense,
  corp,
  diagnose,
} from "./meister-money-clicks.test-support";
import { meisterOpening } from "./meister-opening.test-support";

type Method = "reference" | "uniform";
function opening(otherDraw: boolean) {
  const state = meisterOpening(45);
  const deck = state.corp.rd;
  const index = deck.findIndex(
    (id) => state.cardInstances[id]!.definitionId === 405,
  );
  expect(index).toBeGreaterThanOrEqual(0);
  [deck[0], deck[index]] = [deck[index]!, deck[0]!];
  if (otherDraw) {
    const other = deck.findIndex(
      (id) => state.cardInstances[id]!.definitionId !== 405,
    );
    [deck[0], deck[other]] = [deck[other]!, deck[0]!];
  }
  return state;
}

// The Runner passes once, then either passes or runs the installed agenda.
// No knowledge of that controlled response is given to the Corporation.
function follow(
  method: Method,
  attack: boolean,
  otherDraw = false,
  forceInstall = false,
) {
  const initial = opening(otherDraw);
  const target = initial.corp.rd[0]!;
  let state = initial;
  const choices: unknown[] = [];
  const moves: unknown[] = [];
  const playTurn = (first = false) => {
    for (let i = 0; state.activeSide === "corp" && i < 16; i++) {
      const row = diagnose(
        state,
        "Maestro",
        corp,
        true,
        true,
        false,
        false,
        undefined,
        method,
      );
      const s = row.summary;
      const chosen = s.legal.find((a) => a.id === s.choice)!;
      if (first)
        choices.push([
          s.choice,
          s.owner,
          s.plan,
          s.step,
          s.route,
          s.after.randomCounter,
        ]);
      const choice = s.probe.search?.strategicChoice;
      moves.push({
        turn: state.turnSerial,
        type: chosen.type,
        card: chosen.definition,
        site: chosen.target,
        owner: s.owner,
        credits: s.after.credits,
        reason: choice?.competition?.reason ?? choice?.block,
        agenda: s.legal
          .filter((a) => a.source === target && a.type === "install_card")
          .map((a) => [
            a.target,
            choice?.actionReviews?.find((x) => x.action === a.id),
          ]),
      });
      state = row.state;
    }
    expect(state.activeSide).toBe("runner");
  };
  const pass = () => {
    state = play(state, read(state, "runner", "end_turn"));
    state = play(state, read(state, "corp", "mandatory_draw"));
  };
  releaseAiMatchRuntime(initial.matchId);
  try {
    playTurn(true);
    const openingCredits = state.corp.credits;
    const site = state.corp.servers.find(
      (s) => s.kind === "remote" && s.ice.length,
    );
    expect(site).toBeDefined();
    if (otherDraw) {
      verifyReplay(initial, state);
      return { choices };
    }
    pass();
    expect(state.corp.hq).toContain(target);
    if (forceInstall)
      state = play(
        state,
        read(state, "corp", "install_card", target, site!.id),
      );
    playTurn();
    const fort = state.corp.servers.find((s) => s.root.includes(target));
    const cash = state.corp.credits;
    if (attack && fort) {
      state = play(
        state,
        read(state, "runner", "start_run", undefined, fort.id),
      );
      moves.push({
        run: "start_run",
        site: fort.id,
        credits: state.corp.credits,
      });
      for (let n = 0; state.run && n < 12; n++) {
        const reaction = getLegalActions(state, "corp");
        const action = reaction.length
          ? chooseRunDefense(state)
          : read(state, "runner", "continue_run");
        state = play(state, action);
        moves.push({ run: action.type, credits: state.corp.credits });
      }
      expect(state.run).toBeUndefined();
    }
    const runCost = cash - state.corp.credits;
    const accessed = state.runner.scoreArea.includes(target);
    if (attack && fort) {
      expect(moves).toContainEqual(
        expect.objectContaining({ run: "start_run" }),
      );
      expect(state.corp.servers.find((s) => s.id === fort.id)?.root).toContain(
        target,
      );
      expect(accessed).toBe(false);
    }
    pass();
    playTurn();
    verifyReplay(initial, state);
    const report = {
      method,
      attack,
      forceInstall,
      openingCredits,
      installed: fort?.id ?? null,
      runCost,
      scored: state.corp.scoreArea.includes(target),
      stolen: state.runner.scoreArea.includes(target),
      turn: state.turnSerial,
      points: getPlayerView(state, "corp").own.agendaPoints,
      credits: state.corp.credits,
      moves,
      hash: hashState(state),
    };
    if (process.env.MEISTER_FORT_REPORT)
      appendFileSync(
        process.env.MEISTER_FORT_REPORT,
        JSON.stringify(report) + "\n",
      );
    return { choices, report };
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
}

it.each(["reference", "uniform"] as const)(
  "keeps the unseen mandatory draw private and follows the actual remote with %s",
  (method) => {
    const pass = follow(method, false);
    const attack = follow(method, true);
    expect(attack.choices).toEqual(pass.choices);
    expect(follow(method, false, true).choices).toEqual(pass.choices);
    expect(pass.report!.turn).toBe(attack.report!.turn);
    if (method === "uniform") {
      // The forecast promises enough money for five advances and both
      // defenses. Only one of the two ICE is tested by this Runner.
      for (const result of [pass.report!, attack.report!]) {
        expect(result.installed).not.toBeNull();
        expect(result.scored).toBe(true);
        expect(result.stolen).toBe(false);
        expect(result.credits).toBe(result.openingCredits - 5 - result.runCost);
      }
      expect(pass.report!.runCost).toBe(0);
      expect(attack.report!.runCost).toBe(2);
    }
    if (!pass.report!.installed) {
      expect(attack.report!.installed).toBeNull();
      expect(attack.report!.hash).toBe(pass.report!.hash);
      for (const run of [false, true]) {
        const control = follow(method, run, false, true);
        expect(control.report!.installed).not.toBeNull();
      }
    }
  },
  180000,
);

// Separate feasibility control. Here only the opening and the rez decision
// are chosen by H. The Corp then tries to spend all six clicks on the agenda.
it("isolates the price of defending the replaced installation from its scoring date", () => {
  const start = opening(false);
  const target = start.corp.rd[0]!;
  for (const attack of [false, true]) {
    releaseAiMatchRuntime(start.matchId);
    try {
      let state = start;
      for (let i = 0; i < 8 && state.activeSide === "corp"; i++)
        state = diagnose(
          state,
          "Maestro",
          corp,
          true,
          true,
          false,
          false,
          undefined,
          "reference",
        ).state;
      const fort = state.corp.servers.find(
        (s) => s.kind === "remote" && s.root.length && s.ice.length,
      )!;
      expect(fort).toBeDefined();
      const next = () => {
        state = play(state, read(state, "runner", "end_turn"));
        state = play(state, read(state, "corp", "mandatory_draw"));
      };
      next();
      state = play(state, read(state, "corp", "install_card", target, fort.id));
      for (let n = 0; n < 2; n++)
        state = play(state, read(state, "corp", "advance_card", target));
      state = play(state, read(state, "corp", "end_turn"));
      if (attack) {
        state = play(
          state,
          read(state, "runner", "start_run", undefined, fort.id),
        );
        for (let i = 0; i < 12 && state.run; i++) {
          const choice = getLegalActions(state, "corp").length
            ? chooseRunDefense(state)
            : read(state, "runner", "continue_run");
          state = play(state, choice);
        }
        expect(state.run).toBeUndefined();
        expect(
          state.corp.servers.find((s) => s.id === fort.id)?.root,
        ).toContain(target);
      }
      next();
      for (let n = 0; n < 2; n++)
        state = play(state, read(state, "corp", "advance_card", target));
      expect(state.corp.clicks).toBe(1);
      const last = getLegalActions(state, "corp").filter(
        (a) => a.type === "advance_card" && a.source === target,
      );
      if (attack) {
        expect(state.corp.credits).toBe(0);
        expect(last).toHaveLength(0);
        expect(
          getLegalActions(state, "corp").some(
            (a) => a.type === "score_agenda" && a.source === target,
          ),
        ).toBe(false);
      } else {
        expect(last).toHaveLength(1);
        state = play(state, last[0]!);
        state = play(state, read(state, "corp", "score_agenda", target));
        expect(state.corp.scoreArea).toContain(target);
        expect(state.corp.credits).toBe(3);
      }
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  }
}, 120000);
