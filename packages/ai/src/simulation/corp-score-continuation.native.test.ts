import { getLegalActions } from "@netgrid/engine";
import { expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { compareRdOutcomes } from "../plans/corp-rd-score-comparison";
import {
  apply,
  checkReplay,
  inputFor,
  setup,
  step,
} from "../corp/defense/score-rez-timing.test-support";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { simulateAiGame } from "../simulation";
import { expectCurrentPlanBinding } from "../test-fixtures/current-plan-binding.test-support";
import {
  CorpScoreContinuation,
  type CorpScoreTrial,
} from "./corp-score-continuation";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { simulationPerformanceSink } from "./simulation-performance";

// Free ICE decision, then a controlled single access through the mandatory draw.
function nextDecision() {
  const events: string[] = [];
  const trial = new CorpScoreContinuation({
    mode: "compare",
    capture: (r) => events.push(r.reason),
  });
  const { s, bound, deck } = setup({
    cash: 3,
    opening: true,
    fresh: true,
    hq: 4,
  });
  try {
    const input = inputFor(s, deck);
    const decision = chooseAiAction(input, simulationEngineRuntimeOptions(s, "corp"));
    const { action } = expectCurrentPlanBinding(input, decision, {
      root: "corp.defend_servers",
      executor: "corp.defend_servers",
    });
    expect(action.type).toBe("decline_rez");
    let after = apply(s, action);
    trial.applied(input, action, true);
    expect(events).toEqual(["opened"]);
    for (let i = 0; i < 10 && after.run; ++i) {
      const legal = getLegalActions(after, "runner");
      const next =
        legal.find((a) => a.type === "steal_agenda") ??
        legal.find((a) => a.type === "access_card") ??
        legal.find((a) => a.type === "continue_run");
      expect(next).toBeDefined();
      after = apply(after, next!);
    }
    const draw = step(after, "runner", "end_turn");
    expect(trial.prepare(inputFor(draw, deck))).toBeUndefined();
    const main = step(draw, "corp", "mandatory_draw");
    checkReplay(s, main);
    const current = inputFor(main, deck);
    expect(trial.prepare(current)?.targets).toEqual([
      { id: bound, site: "r1" },
    ]);
    return { trial, current, events };
  } finally {
    releaseAiMatchRuntime(s.matchId);
  }
}

// Invalidated views test the boundary only. They are never used as game results.
it.each([
  "other copy",
  "other fort",
  "less time",
  "less cash",
  "other turn",
  "other match",
])(
  "releases the exact post-pass claim on %s and never revives it",
  (reason) => {
    const { trial, current, events } = nextDecision();
    const changed = structuredClone(current);
    const v = changed.playerView;
    const site = v.servers.find((s) => s.id === "r1")!;
    switch (reason) {
      case "other copy":
        site.root[0]!.instanceId += "x";
        break;
      case "other fort":
        site.id = "r2";
        break;
      case "less time":
        v.own.clicks--;
        break;
      case "less cash":
        v.own.credits--;
        break;
      case "other turn":
        v.turnSerial = v.turnSerial! + 2;
        break;
      case "other match":
        changed.matchId += "x";
        break;
    }
    expect(trial.prepare(changed)).toBeUndefined();
    expect(trial.prepare(current)).toBeUndefined();
    expect(events).toEqual([
      "opened",
      reason.startsWith("less")
        ? "budget"
        : reason === "other turn" || reason === "other match"
          ? "expired"
          : "lost",
    ]);
  },
);
it("prices only a protected delay and a funded finish at exact break-even", () => {
  const half = 2n ** 57n;
  const price = (hits: bigint, finish = true, stop = true) =>
    compareRdOutcomes(
      { sufficient: hits, combinations: half * 2n },
      finish,
      stop,
    );
  expect(price(half - 1n)).toEqual({ selected: "score", margin: 2n });
  expect(price(half)).toEqual({ selected: "reference", margin: 0n });
  expect(price(half + 1n)).toEqual({ selected: "ice", margin: -2n });
  expect(price(1n, false, true).selected).toBe("ice");
  expect(price(1n, false, false).selected).toBe("reference");
  expect(price(half + 1n, true, false).selected).toBe("score");
  expect(() => price(-1n)).toThrow("corp_continuation:rd_counts");
});

it("isolates the opt-in controller and leaves ordinary simulation output intact", () => {
  const base = {
    seed: "score-continuation-smoke",
    matchId: "score-continuation",
    maxActions: 5,
    deckPerformance: false,
  } as const;
  const trial: CorpScoreTrial = {
    mode: "observe",
    capture: () => {
      throw Error("no HQ decision expected during opening");
    },
  };
  expect(simulationPerformanceSink({ corpScoreTrial: trial })).toBeUndefined();
  const control = simulateAiGame(base);
  const observed = simulateAiGame({ ...base, corpScoreTrial: trial });
  expect(control.errors).toEqual([]);
  expect(control.actionSequence).toHaveLength(5);
  expect(observed.actionSequence).toEqual(control.actionSequence);
  expect(observed.finalStateHash).toBe(control.finalStateHash);
  const rd = simulateAiGame({
    ...base,
    corpScoreTrial: { ...trial, scope: "rd" },
  });
  expect(rd.errors).toEqual([]);
  expect(rd.actionSequence).toEqual(control.actionSequence);
  expect(rd.finalStateHash).toBe(control.finalStateHash);
  expect(() =>
    simulateAiGame({
      ...base,
      corpScoreTrial: trial,
      corpControllerMode: "random_legal_bot",
    }),
  ).toThrow("corp_continuation:incompatible_controller");
});
