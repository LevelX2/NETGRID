import { it, expect } from "vitest";
import {
  quoteCorpActionRisk,
  createCorpTurnForecast,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  forecastTwins,
  traceTagAtTurnExit,
  forecastStep,
} from "../../test-fixtures/corp-forecast-twins";
import { playerOutput } from "../../test-fixtures/hidden-information-twin";
import { applyChoice } from "../../test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";
function op(s: GameState, def: number) {
  return getLegalActions(s, "corp").find(
    (a) =>
      a.type === "play_operation" &&
      s.cardInstances[a.source]?.definitionId === def,
  )!;
}
it("LION-29 stops before a possible hidden response, including indirect and Maestro forecasts", () => {
  const { left, right, control } = forecastTwins();
  expect(quoteCorpActionRisk(control, op(control, 518))?.complete).toBe(true);
  for (const key of ["before", "passed", "final"] as const) {
    for (const hold of [true, false]) {
      const [a, b] = [left[key], right[key]].map((s) => {
        const t = structuredClone(s);
        if (!hold) delete t.reinforcedWindowHold;
        return t;
      }) as [GameState, GameState];
      const project = (s: GameState) => {
        const f = createCorpTurnForecast(s);
        const actions = getLegalActions(s, "corp").filter((a) =>
          ["gain_credit", "play_operation", "end_turn"].includes(a.type),
        );
        return {
          wait: f.wait(),
          quotes: actions.map((action) =>
            quoteCorpActionRisk(s, action, {
              includeAgendaContinuations: true,
            }),
          ),
          steps: actions
            .filter((a) => a.type !== "end_turn")
            .map((action) => JSON.stringify(f.start(action.actionId))),
        };
      };
      expect(project(a)).toEqual(project(b));
      if (key !== "before")
        expect(createCorpTurnForecast(a).wait().complete).toBe(false);
    }
  }
  for (const s of [left, right]) {
    expect(quoteCorpActionRisk(s.before, op(s.before, 518))?.complete).toBe(
      false,
    );
    expect(quoteCorpActionRisk(s.passed, op(s.passed, 514))?.complete).toBe(
      false,
    );
  }
});
it("LION-29 keeps all six Corp views equal and the real Runner reaction available", () => {
  const { initial, left, right } = forecastTwins();
  const paths = (s: typeof left) => [
    s.before,
    s.waiting,
    s.passed,
    s.final,
    forecastStep(s.passed, "play_operation", 514),
    forecastStep(s.final, "end_turn"),
  ];
  const first = paths(left),
    second = paths(right);
  for (const [i, s] of first.entries()) {
    expect(playerOutput(s, "corp")).toEqual(playerOutput(second[i]!, "corp"));
  }
  for (const s of [...first.slice(-2), ...second.slice(-2)]) {
    expect(validateGameState(s).errors).toEqual([]);
    const replay = replayEvents(
      initial,
      s.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(s));
  }
  expect(left.waiting.pendingChoice?.options).toHaveLength(1);
  expect(right.waiting.pendingChoice?.options).toHaveLength(2);
  const avoided = applyChoice(
    right.waiting,
    "runner",
    right.waiting.pendingChoice!.options.find((o) => o.id !== "pass")!.id,
  );
  expect(avoided.runner.tags).toBe(0);
  expect(right.passed.runner.tags).toBe(1);
});

it("LION-29 stops the Profiler before paying for a tag or exposing a concealed resource", () => {
  const { left, right } = forecastTwins(1007);
  for (const s of [left.passed, right.passed]) {
    const actions = getLegalActions(s, "corp").filter(
      (a) =>
        a.type === "activated_card_ability" &&
        s.cardInstances[a.source]?.definitionId === 1007,
    );
    expect(actions).toHaveLength(2);
    for (const a of actions)
      expect(quoteCorpActionRisk(s, a)).toMatchObject({
        complete: false,
        reason: "information_boundary",
      });
  }
});

it.each([499, 727] as const)(
  "LION-29 binds the boundary to the actual mode of %i",
  (def) => {
    const { left, right } = forecastTwins(545, def);
    for (const s of [left.passed, right.passed]) {
      const id = op(s, def).source;
      const actions = getLegalActions(s, "corp").filter(
        (a) => a.type === "play_operation" && a.source === id,
      );
      expect(actions).toHaveLength(def === 727 ? 2 : 1);
      for (const a of actions) {
        const risk = quoteCorpActionRisk(s, a);
        if (a.payload?.cardImplementationAbilityKey === "on_play_income") {
          expect(risk).toMatchObject({
            complete: true,
            projectedView: { own: { credits: s.corp.credits + 3 } },
          });
        } else
          expect(risk).toMatchObject({
            complete: false,
            reason: "information_boundary",
          });
      }
    }
  },
);

it("LION-29 stops the turn forecast at a public start-of-turn tag counter", () => {
  const { left, right } = forecastTwins();
  const a = traceTagAtTurnExit(left.before),
    b = traceTagAtTurnExit(right.before);
  expect(playerOutput(a, "corp")).toEqual(playerOutput(b, "corp"));
  for (const s of [a, b]) {
    expect(validateGameState(s).errors).toEqual([]);
    delete s.reinforcedWindowHold;
    expect(createCorpTurnForecast(s).wait()).toEqual({
      complete: false,
      reason: "information_boundary",
    });
  }
});
