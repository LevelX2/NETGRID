import { expect, it } from "vitest";
import {
  simulateAiGame,
  maestroPlanCompetition as competition,
  explainCorpDecisions,
  type CorpStrategyBatch,
  type AiSimulationConfig,
} from "../simulation";
import { setup } from "./corp-strategy-choice.test-support";

function run(mode: "reference" | "plan_competition", details: boolean) {
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    ...setup,
    replayPolicy: "always",
    ...(mode === "plan_competition" ? { corpOrderTrial: competition } : {}),
    ...(details ? { corpDecisionDetails: true } : {}),
    corpStrategyCapture: (b) => batches.push(b),
  });
  expect(game.replayOk).toBe(true);
  expect(game.errors).toEqual([]);
  expect(batches).toHaveLength(1);
  expect(JSON.stringify(game)).not.toContain("ownerDecisions");
  return { game, batch: batches[0]! };
}

it.each(["reference", "plan_competition"] as const)(
  "observes %s at the same commands and bindings without executing a second strategy",
  { timeout: 120000 },
  (mode) => {
    const control = run(mode, false),
      detailed = run(mode, true);
    expect(detailed.game.actionSequence).toEqual(control.game.actionSequence);
    expect(detailed.game.finalStateHash).toBe(control.game.finalStateHash);
    expect(detailed.batch.study.agendaWindows).toEqual(
      control.batch.study.agendaWindows,
    );
    expect(detailed.batch.iceDestinations).toEqual(
      control.batch.iceDestinations,
    );
    expect(detailed.batch.planExecutions).toEqual(control.batch.planExecutions);
    expect(control.batch.windows.every((w) => !w.observation)).toBe(true);
    const frames = detailed.batch.windows;
    expect(
      frames.some((w) =>
        w.observation?.ownerDecisions.some(
          (d) => d.assessment?.purpose === "agenda_search",
        ),
      ),
    ).toBe(true);
    for (const [i, w] of frames.entries()) {
      expect(w.observation).toMatchObject({
        index: w.index,
        version: w.before.stateVersion,
      });
      if (!w.domain) continue;
      expect(w.observation?.admission).toBeDefined();
      const c = w.domain.search.strategicChoice;
      if (mode === "reference") {
        expect(w.observation?.procedure).toBe("reference");
        expect(c).toBeDefined();
        expect(c!.selected).toBe(c!.reference);
        expect(c!.values).toBeNull();
        expect(c!.competition).toBeUndefined();
        expect(w.observation?.scoring).toBeUndefined();
      } else {
        expect(c).toEqual(
          control.batch.windows[i]!.domain?.search.strategicChoice,
        );
        expect(w.observation?.procedure).toBe(
          c ? "plan_competition" : "ice_destination",
        );
      }
    }
    if (mode === "reference")
      expect(
        explainCorpDecisions(detailed.batch).some(
          (w) => w.decision?.options.length,
        ),
      ).toBe(true);
    else
      expect(
        frames.some((w) => w.domain?.search.strategicChoice?.competition),
      ).toBe(true);
  },
);

it("requires a private recorder and rejects mixed or incomplete trials", () => {
  const base = {
    ...setup,
    corpDecisionDetails: true,
    corpStrategyCapture: () => {},
  } as const;
  const invalid = (extra: AiSimulationConfig) =>
    expect(() => simulateAiGame({ ...base, ...extra })).toThrow(
      "corp_strategy:detail_config",
    );
  expect(() => simulateAiGame({ ...setup, corpDecisionDetails: true })).toThrow(
    "corp_strategy:detail_config",
  );
  invalid({ corpStrategyExperiment: { mode: "observe" } });
  invalid({ corpOrderTrial: { mode: "reference", actionIndex: 1 } });
  invalid({ corpOrderTrial: { ...competition, actionIndex: 1 } });
  invalid({ corpProjectTrial: { mode: "finance", actionIndex: 1 } });
  expect(() =>
    simulateAiGame({
      ...setup,
      corpStrategyCapture: () => {},
      corpOrderTrial: competition,
      corpStrategyExperiment: { mode: "observe" },
    }),
  ).toThrow("corp_strategy:experiment_config");
});
