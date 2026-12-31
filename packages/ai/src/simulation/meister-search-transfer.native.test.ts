import { validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it, vi } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import * as schedule from "../plans/corp-search-schedule";
import {
  explainCorpDecisions,
  maestroPlanCompetition,
  simulateAiGame,
  type CorpStrategyBatch,
} from "../simulation";
import type { AiSimulationAppliedActionCapture } from "./ai-simulation-config";
import { actions, play, read, verifyReplay } from "./corp-fort.test-support";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { deck } from "./corp-strategy-choice.test-support";
import { diagnose } from "./meister-money-clicks.test-support";

const start = ["install_card", "rez_card", "activated_card_ability"];
const twice = [...start, "activated_card_ability"];
const covered = [...start, "install_card"];
const common = {
  rulesFormatId: "unlimited",
  corpDifficulty: "hard",
  runnerDifficulty: "hard",
  corpProfileId: "corp-maestro-v0.1-hard",
  replayPolicy: "always",
} as const;

function inHand(state: GameState, definition: number) {
  const found = state.corp.hq.filter(
    (id) => state.cardInstances[id]!.definitionId === definition,
  );
  expect(found).toHaveLength(1);
  return found[0]!;
}

// Controlled search only. Keep the same groups, budget and native queues.
// Move just one existing path to the front of the investment's queue.
// Neither the search itself nor the subsequent clicks are mocked.
function orderPath(
  get: () => { head: string; card: string; ice?: string } | undefined,
) {
  const moved: number[] = [];
  const distribute = schedule.scheduleCorpSearch;
  const control = vi
    .spyOn(schedule, "scheduleCorpSearch")
    .mockImplementation((plan, queues, limit, visit, stops, observe) => {
      const target = get();
      const group = target && plan.groups.find((g) => g.action === target.head);
      if (!group || !target)
        return distribute(plan, queues, limit, visit, stops, observe);
      const queue = queues[group.option]!;
      let next = queue[0];
      let depth = 0;
      return distribute(
        plan,
        queues,
        limit,
        (node) => {
          const stop = visit(node);
          if (node !== next || stop !== "expanded") return stop;
          depth++;
          const index = queue.findIndex(
            (child) =>
              "path" in child &&
              Array.isArray(child.path) &&
              child.path.length === depth &&
              child.path.every((part, i) =>
                i === 2 && target.ice
                  ? part.source === target.ice && part.server === "rd"
                  : part.source === target.card,
              ) &&
              "move" in child &&
              !!child.move &&
              typeof child.move === "object" &&
              "type" in child.move &&
              child.move.type === (target.ice ? covered : twice)[depth],
          );
          expect(index).toBeGreaterThanOrEqual(0);
          if (index > 0) moved.push(depth);
          next = queue.splice(index, 1)[0]!;
          queue.unshift(next);
          return stop;
        },
        stops,
        observe,
      );
    });
  return { moved, restore: () => control.mockRestore() };
}

function prefix91(collect: boolean) {
  const batches: CorpStrategyBatch[] = [];
  const applied: AiSimulationAppliedActionCapture[] = [];
  let head: string | undefined;
  let source: string | undefined;
  const control =
    collect &&
    orderPath(() => (head && source ? { head, card: source } : undefined));
  try {
    const game = simulateAiGame({
      ...common,
      matchId: "meister-compare-1990d219-091",
      seed: "be3710efc49416cec63b089c166b5dbeae18882aadcbf56c908f3835b051faad",
      simulationRngSeed:
        "e4f5498d2e1616e546bc7af1039bf3a3932525d355439bc3b5c7a24e3b8b7338",
      maxActions: 25,
      deckSnapshots: {
        corp: deck("standard_corp_rent_to_own_war_engine"),
        runner: deck("standard_runner_bit_denial_lock"),
      },
      corpOrderTrial: { ...maestroPlanCompetition, searchMethod: "uniform" },
      corpDecisionDetails: true,
      corpStrategyCapture: (b) => batches.push(b),
      diagnosticAppliedActionCapture(step) {
        if (step.actionIndex === 19) {
          source = inHand(step.stateAfter, 521); // BBS-Flüsterkampagne
          head = read(
            step.stateAfter,
            "corp",
            "install_card",
            source,
            "new_remote",
          ).actionId;
        }
        if (step.actionIndex >= 20) {
          head = undefined;
          if (step.side === "corp") applied.push(step);
        }
      },
    });
    expect(game.errors).toEqual([]);
    expect(game.replayOk).toBe(true);
    if (control) expect(control.moved).toEqual([1, 2]);
    const batch = batches[0]!;
    expect(explainCorpDecisions(batch)).toHaveLength(batch.windows.length);
    const first = batch.windows.find((w) => w.index === 20)!;
    const choice = first.domain!.search.strategicChoice!;
    const entry = read(
      applied[0]!.stateBefore,
      "corp",
      "install_card",
      source,
      "new_remote",
    );
    const index = choice.bindings.findIndex((b) => b.action === entry.actionId);
    const price = choice.competition!.rows!.find((r) => r.index === index)!;
    const path = choice.options[index]!.outlook!;
    const search = first.observation!.search!;
    const selected = choice.bindings[choice.selected]!;
    expect(selected.action).toBe(applied[0]!.legalAction.actionId);
    expect(first.comparison!.winner).toMatchObject({
      candidate: selected.candidate,
      plan: selected.plan,
      invocation: selected.invocation,
      stepFingerprint: selected.step,
    });
    expect(applied.at(-1)!.legalAction.type).toBe("end_turn");
    verifyReplay(applied[0]!.stateBefore, applied.at(-1)!.stateAfter);
    // Visit numbers can move when the first completed path is longer.
    // Other commands must still reach and price the same alternatives.
    const others = choice
      .competition!.rows!.filter((r) => r.index !== index)
      .map((r) => ({
        index: r.index,
        total: r.total,
        risk: r.attack,
        ends: r.endings?.map(({ path, free, total }) => ({
          path,
          free,
          total,
        })),
      }));
    return {
      batch,
      applied,
      choice,
      path,
      search,
      price,
      source,
      index,
      others,
    };
  } finally {
    if (control) control.restore();
  }
}

it("091 trennt ausgelassene Auszahlung und späteren Nachzug trotz bestätigter Geldfolge", () => {
  const normal = prefix91(false);
  const { applied, choice, search, price } = normal;
  expect(search.groups[normal.index]!.pending).toBeGreaterThan(0);
  expect(price.endings!.map((end) => end.path)).toEqual([
    ["install_card", "advance_card", "install_card"],
    ["install_card", "advance_card", "gain_credit"],
  ]);
  expect(
    choice.options[choice.selected]!.outlook!.steps.map((s) => s.type),
  ).toEqual(["install_card", "gain_credit", "gain_credit"]);
  expect(applied[0]!.legalAction.payload?.serverId).toBe("archives");
  const next = normal.batch.windows.find((w) => w.index === 21)!;
  const follow = next.domain!.search.strategicChoice!;
  expect(follow.competition).toMatchObject({
    reason: "conditional_reference",
    continuation: { outcome: "confirmed" },
  });
  expect(follow.options[follow.selected]!.defense?.kind).toBe(
    "score_protection_draw",
  );
  expect(next.comparison!.winner.module).toBe("corp.defend_servers");
  expect(applied.map((x) => x.legalAction.type)).toEqual([
    "install_card",
    "draw_card",
    "gain_credit",
    "end_turn",
  ]);
  const rest = applied[0]!.stateAfter;
  const gain = play(rest, read(rest, "corp", "gain_credit"));
  const saved = play(gain, read(gain, "corp", "gain_credit"));
  expect(saved.corp.credits).toBe(
    choice.options[choice.selected]!.outlook!.after.cash,
  );
  expect(saved.corp.credits).toBe(applied.at(-1)!.stateAfter.corp.credits + 1);
  verifyReplay(rest, saved);

  const control = prefix91(true);
  expect(control.applied[0]!.input).toEqual(applied[0]!.input);
  expect(control.search.visits).toBe(search.visits);
  expect(control.search.commands).toBe(search.commands);
  const allocation = (s: typeof search) =>
    s.groups.map((g) => [g.action, g.command, g.visits]);
  expect(allocation(control.search)).toEqual(allocation(search));
  expect(control.others).toEqual(normal.others);
  expect(control.price.endings!.map((end) => end.path)).toEqual([
    twice,
    covered,
  ]);
  const archives = choice.competition!.rows!.find(
    (r) => r.index === choice.selected,
  )!;
  expect(control.price.total).toBe(archives.total);
  expect(control.path.after.free).toBe(
    choice.options[choice.selected]!.outlook!.after.free + 2,
  );
  expect(control.choice.competition).toMatchObject({
    tieBreak: { method: "funded_turn", selected: control.index },
  });
  expect(control.price.total).toBeGreaterThan(price.total);
  expect(control.path.steps.map((s) => s.type)).toEqual(twice);
  expect(control.choice.selected).toBe(control.index);
  expect(control.applied.slice(0, -1).map((x) => x.legalAction.type)).toEqual(
    twice,
  );
  expect(
    control.applied
      .slice(0, -1)
      .every((x) => x.legalAction.source === control.source),
  ).toBe(true);
  expect(control.applied.at(-1)!.stateAfter.corp.credits).toBe(
    control.path.after.cash,
  );
}, 120000);

it("037 trennt den zweiten Ertrag vom rechtzeitig finanzierten Schutz vor F&E", () => {
  const corp = deck("standard_corp_ivory_bastion");
  const captures: AiSimulationAppliedActionCapture[] = [];
  const game = simulateAiGame({
    ...common,
    matchId: "meister-compare-1990d219-037",
    seed: "39d92d0ee0efad16b17efa15d653fd2336571d19bd568299e308b17df4103b2e",
    simulationRngSeed:
      "3f63f2f7230a002fd1704d26200aebf638d3801435aae9ab64a07348d0826f75",
    deckSnapshots: { corp, runner: deck("standard_runner_rd_express") },
    maxActions: 4,
    corpOrderTrial: { ...maestroPlanCompetition, searchMethod: "reference" },
    corpStrategyCapture: () => {},
    diagnosticAppliedActionCapture(step) {
      if (step.actionIndex === 3) captures.push(step);
    },
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  const initial = captures[0]!.stateBefore;
  const card = inHand(initial, 521);
  const ice = inHand(initial, 477); // Fels ist stark
  const entry = read(initial, "corp", "install_card", card, "new_remote");
  const compare = (state: GameState, method: "reference" | "uniform") => {
    const { summary } = diagnose(
      state,
      "Maestro",
      corp,
      true,
      false,
      false,
      false,
      undefined,
      method,
    );
    const c = summary.probe.search!.strategicChoice!;
    const i = c.bindings.findIndex((b) => b.action === entry.actionId);
    const row = validateCompetitionPriceReceipt(c).rows!.find(
      (r) => r.index === i,
    )!;
    const end = c.options[i]!.outlook!;
    expect(c.selected).not.toBe(i);
    expect(c.bindings[c.selected]!.action).toBe(summary.choice);
    const receipt = c.competition!;
    if (!("searchCoverage" in receipt)) throw Error("missing search coverage");
    const visits = receipt.searchCoverage!.map((g) => g.visits);
    return {
      row,
      path: end.steps.map((s) => s.type),
      after: end.after,
      visits,
      selected: summary.choice,
    };
  };
  const normal = compare(initial, "reference");
  const uniform = compare(initial, "uniform");
  expect(normal.path).toEqual(covered);
  expect(uniform.path).toEqual(twice);
  expect(normal.row.total).toBeGreaterThan(uniform.row.total);
  expect(normal.after.attack).toMatchObject({ rd: 0, terminal: false });
  expect(uniform.after.attack).toMatchObject({ rd: 1, terminal: true });

  // Keep the first payout and exchange just the final visit. The better
  // funded endpoint still does not displace the winning money opener.
  const control = orderPath(() => ({ head: entry.actionId, card, ice }));
  try {
    const exchanged = compare(initial, "uniform");
    expect(control.moved).toEqual([3]);
    expect(exchanged.visits).toEqual(uniform.visits);
    expect(exchanged.path).toEqual(covered);
    expect(exchanged.after).toEqual(normal.after);
    expect(exchanged.row.total).toBe(normal.row.total);
    expect(exchanged.selected).toBe(uniform.selected);
  } finally {
    control.restore();
  }

  // Force the quoted campaign branch, not the selected opener. Change
  // only the starting cash. The competing ICE install remains legal.
  expect(initial.corp.credits).toBe(5);
  for (const credits of [5, 4, 3]) {
    const board = structuredClone(initial);
    RealEngineFixtureBuilder.forState(board).withCorpCredits(credits);
    expect(validateGameState(board).ok).toBe(true);
    const forecast = credits === 5 ? normal : compare(board, "reference");
    expect(forecast.after.attack?.rd).toBe(credits >= 4 ? 0 : 1);
    let s = play(
      board,
      read(board, "corp", "install_card", card, "new_remote"),
    );
    s = play(s, read(s, "corp", "rez_card", card));
    s = play(s, read(s, "corp", "activated_card_ability", card));
    const cash = play(s, read(s, "corp", "activated_card_ability", card));
    expect(cash.corp.credits).toBe(board.corp.credits + 4);
    verifyReplay(board, cash);
    s = play(s, read(s, "corp", "install_card", ice, "rd"));
    expect(s.corp.credits).toBe(board.corp.credits + 2);
    s = play(s, read(s, "corp", "end_turn"));
    s = play(s, read(s, "runner", "start_run", undefined, "rd"));
    if (credits >= 4) {
      s = play(s, read(s, "corp", "rez_ice", ice));
      expect(s.corp.credits).toBe(credits - 4);
      expect(s.corp.credits).toBe(forecast.after.free);
      s = play(s, read(s, "runner", "continue_run"));
      expect(s.run).toBeUndefined();
    } else {
      expect(actions(s, "corp", "rez_ice", ice)).toHaveLength(0);
    }
    verifyReplay(board, s);
  }
}, 60000);
