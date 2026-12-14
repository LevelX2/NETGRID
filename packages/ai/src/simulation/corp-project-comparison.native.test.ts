import { describe, expect, it } from "vitest";
import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import { RUNTIME_CARDS } from "../ai-hints";
import { simulateAiGame, type CorpStrategyBatch } from "../simulation";
import {
  evaluateCorpProjects,
  type CorpProjectFacts,
  type CorpProjectMode,
} from "../plans/corp-project-comparison";
import { standardSnapshot } from "./rd-express.test-support";

function deck(id: string) {
  const d = standardSnapshot(id),
    profile = classicFormatProfile("unlimited");
  return createDeckSnapshot(
    {
      ...d,
      deckId: d.sourceDeckId,
      createdAt: "2026-12-13",
      updatedAt: "2026-12-13",
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
}

const seed = "03ddfca52b6f7684e43ac3c3ae226860";
const setup = {
  seed,
  simulationRngSeed: seed + ":sim-rng",
  matchId: "corp-project-test",
  maxActions: 10,
  corpDifficulty: "hard",
  runnerDifficulty: "hard",
  rulesFormatId: "unlimited",
  deckSnapshots: {
    corp: deck("standard_corp_universal_fast_advance"),
    runner: deck("standard_classic_runner_prep_economy_pressure_2026_07_01"),
  },
} as const;

function run(mode: CorpProjectMode, index = 5) {
  const records: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    ...setup,
    corpProjectTrial: { mode, actionIndex: index },
    corpStrategyCapture: (b) => records.push(b),
  });
  expect(game.replayOk).toBe(true);
  expect(game.errors).toEqual([]);
  const batch = records[0]!;
  const trials = batch.windows.filter((w) => w.domain?.search.projectTrial);
  expect(trials).toHaveLength(1);
  const trial = trials[0]!.domain!.search.projectTrial!;
  const applied = batch.study.agendaWindows.find(
    (w) => w.actionIndex === index,
  )!;
  return { game, trial, applied };
}

describe("one Corp project decision before commitment", () => {
  it("selects the agenda at its last window, preserving prefix, route and later free play", () => {
    const ordinary = simulateAiGame(setup);
    const control = run("reference");
    const finance = run("finance");
    const install = run("install");
    const test = run("budget");
    expect(control.game.actionSequence).toEqual(ordinary.actionSequence);
    expect(finance.game.actionSequence).toEqual(ordinary.actionSequence);
    expect(test.game.actionSequence.slice(0, 5)).toEqual(
      ordinary.actionSequence.slice(0, 5),
    );
    expect(test.game.actionSequence).toEqual(install.game.actionSequence);
    expect(test.trial).toMatchObject({
      reference: "finance",
      selected: "install",
      values: { reason: "last_install_window" },
      facts: { funding: "income", gain: 4, credits: 9, clicks: 1 },
    });
    expect(test.trial.facts).toEqual(control.trial.facts);
    expect(test.trial.install).toEqual(control.trial.install);
    expect(control.applied.actionType).toBe("play_operation");
    expect(test.applied.actionType).toBe("install_card");
    for (const { trial, applied } of [control, install, test]) {
      const selected =
        trial.selected === "finance" ? trial.finance : trial.install;
      expect(applied.resolution).toMatchObject({
        kind: "plan",
        actionId: selected.action,
        candidateId: selected.candidate,
        continuation: false,
        stateVersion: trial.version,
      });
      expect(applied.actionId).toBe(selected.action);
    }
  });
  it("refuses a protected, unrelated, wrong-side or unobserved trial", () => {
    expect(() => run("budget", 3)).toThrow("corp_project:protected");
    expect(() => run("finance", 6)).toThrow("corp_project:unrelated_plan");
    expect(() => run("budget", 7)).toThrow("corp_project:main_window");
    expect(() =>
      simulateAiGame({
        ...setup,
        corpProjectTrial: { mode: "budget", actionIndex: 5 },
      }),
    ).toThrow("corp_project:config");
    expect(() =>
      simulateAiGame({
        ...setup,
        corpStrategyCapture: () => {},
        corpOrderTrial: { mode: "reference", actionIndex: 5 },
        corpProjectTrial: { mode: "finance", actionIndex: 5 },
      }),
    ).toThrow("corp_project:config");
  });
  const facts: CorpProjectFacts = {
    schema: "corp-project-budget-v1",
    credits: 3,
    clicks: 3,
    gain: 1,
    target: 14,
    funding: "liquidity",
    installClicks: 1,
    installCredits: 0,
    fundingClicks: 1,
    installation: "defense",
    timing: null,
  };
  it("compares purpose, deadline and known gap, without treating another receipt as certain", () => {
    expect(evaluateCorpProjects(facts).reason).toBe("liquidity_pressure");
    expect(evaluateCorpProjects({ ...facts, target: 6 })).toMatchObject({
      finance: 0,
      install: 0,
    });
    expect(
      evaluateCorpProjects({
        ...facts,
        funding: "remaining_capacity",
        target: null,
      }).install,
    ).toBe(1);
    expect(evaluateCorpProjects({ ...facts, funding: "score" }).finance).toBe(
      1,
    );
    const direct = {
      ...facts,
      installation: "agenda" as const,
      funding: "income" as const,
      target: null,
      timing: {
        advancementRequirement: 4,
        maximumCurrentTurnAdvances: 2,
        nextCorpTurnFlexibleClicks: 3,
      },
    };
    expect(evaluateCorpProjects(direct).finance).toBe(1);
    expect(
      evaluateCorpProjects({
        ...direct,
        clicks: 2,
        timing: { ...direct.timing, maximumCurrentTurnAdvances: 1 },
      }).install,
    ).toBe(1);
    expect(
      evaluateCorpProjects({
        ...direct,
        clicks: 1,
        timing: { ...direct.timing, maximumCurrentTurnAdvances: 0 },
      }).finance,
    ).toBe(1);
  });
  it("rejects incomplete or inconsistent quotes", () => {
    const leaked = { ...facts, winner: "corp" };
    expect(() => evaluateCorpProjects(leaked)).toThrow("corp_project:facts");
    for (const bad of [
      { target: null },
      { gain: NaN },
      { installClicks: 4 },
      { installCredits: 4 },
      { installation: "agenda" as const },
    ]) {
      expect(() => evaluateCorpProjects({ ...facts, ...bad })).toThrow(
        "corp_project:facts",
      );
    }
  });
});
