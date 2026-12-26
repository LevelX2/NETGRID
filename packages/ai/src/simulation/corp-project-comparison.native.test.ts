import { describe, expect, it } from "vitest";
import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import { applyAction, validateGameState } from "@netgrid/engine";
import { addRunnerFutureActionDebt } from "../../../engine/src/game/engine-runtime-internal/turn-action-economy-runtime";
import type { CorpScoreHandoff } from "../plans/corp-project-sequence";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
import type { GameState } from "@netgrid/shared";
import { readCorpAgendaInstallScoreHorizon } from "../actions/corp-agenda-install-score-horizon";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  buildAiDecisionInput,
  selectAiDecisionSideForState,
} from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { RUNTIME_CARDS } from "../ai-hints";
import {
  compareCorpProjectTurns,
  simulateAiGame,
  type CorpStrategyBatch,
} from "../simulation";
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
    replayPolicy: "always",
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
  it("binds the last protected opening to the offered agenda, reserve and ICE", () => {
    const opening = "902072346fbd6d69cb01994cbf67365f";
    const config = {
      ...setup,
      seed: opening,
      simulationRngSeed: opening + ":sim-rng",
      deckSnapshots: {
        corp: deck("standard_corp_ivory_bastion"),
        runner: deck("standard_runner_bit_denial_lock"),
      },
    };
    const batches: CorpStrategyBatch[] = [];
    const ordinary = simulateAiGame({ ...config, replayPolicy: "always" });
    const game = simulateAiGame({
      replayPolicy: "always",
      ...config,
      corpStrategyCapture: (b) => batches.push(b),
      corpProjectTrial: { mode: "progress", actionIndex: 3 },
    });
    expect(game.errors).toEqual([]);
    expect(game.replayOk && ordinary.replayOk).toBe(true);
    expect(game.actionSequence.slice(0, 3)).toEqual(
      ordinary.actionSequence.slice(0, 3),
    );
    const trials = batches[0]!.windows.flatMap(
      (w) => w.domain?.search.projectTrial ?? [],
    );
    expect(trials).toHaveLength(1);
    expect(trials[0]).toMatchObject({
      reference: "finance",
      selected: "install",
      values: { reason: "last_protected_window" },
      progress: {
        protectedWindow: {
          reservedCredits: 4,
          creditsAfterDefense: 4,
          clicksAfterDefense: 2,
          advancesRequired: 4,
          guaranteedNext: 3,
        },
      },
    });
    expect(
      batches[0]!.study.agendaWindows.find((w) => w.actionIndex === 3)
        ?.actionId,
    ).toBe(trials[0]!.install.action);
  });

  it("keeps the ordinary plan when a stopped run still leaves an installation and retry", () => {
    const seed = "34c3d4545fb0ef9ea4ce54ed6f1e92a0";
    const config = { ...setup, seed, simulationRngSeed: seed + ":sim-rng" };
    const batches: CorpStrategyBatch[] = [];
    const ordinary = simulateAiGame({ ...config, replayPolicy: "always" });
    const game = simulateAiGame({
      replayPolicy: "always",
      ...config,
      corpStrategyCapture: (b) => batches.push(b),
      corpProjectTrial: { mode: "horizon", actionIndex: 3 },
    });
    expect(game.errors).toEqual([]);
    expect(game.replayOk && ordinary.replayOk).toBe(true);
    expect(game.actionSequence).toEqual(ordinary.actionSequence);
    const search = batches[0]!.windows.map((w) => w.domain?.search);
    const trials = search.flatMap((s) => s?.projectTrial ?? []);
    expect(trials).toHaveLength(1);
    expect(trials[0]).toMatchObject({
      reference: "finance",
      selected: "finance",
      progress: { protectedWindow: { advancesRequired: 4 } },
      values: { reason: "unconfirmed_protection_duration" },
      horizon: {
        protection: {
          scope: "repeat_open",
          basicClicks: 4,
          afterStop: {
            clicks: 3,
            credits: 5,
            preparationClicks: 2,
            withInstall: 6,
          },
          unseenInstallPossible: true,
          publicPreparations: 0,
        },
      },
    });
    expect(search.some((s) => s?.sequence)).toBe(false);
  });

  it("takes the expiring sequence with just one ordinary Runner action left next turn", () => {
    const seed = "34c3d4545fb0ef9ea4ce54ed6f1e92a0";
    const states: GameState[] = [];
    const control = simulateAiGame({
      replayPolicy: "always",
      ...setup,
      seed,
      simulationRngSeed: seed + ":sim-rng",
      testOnlyDecisionCheckpointCapture: {
        actionIndices: [3],
        capture: (s) => states.push(s.state),
      },
    });
    expect(control.replayOk).toBe(true);
    let state = states[0]!;
    addRunnerFutureActionDebt(state, 3);
    expect(validateGameState(state).ok).toBe(true);
    let followUp: CorpScoreHandoff | undefined;
    try {
      for (const index of [3, 4, 5]) {
        const input = buildAiDecisionInput(state, "corp", {
          decisionId: "corp-retry-debt-" + index,
          difficulty: "hard",
          actionNumber: index,
          ownDeckSnapshot: setup.deckSnapshots.corp,
        });
        expect(input.playerView.runnerNextTurnBasicClicks).toBe(1);
        const probe: CorpAgendaProbe = { strategy: {} };
        const d = chooseAiAction(input, {
          ...simulationEngineRuntimeOptions(state, "corp"),
          corpAgendaProbe: probe,
          ...(index < 5
            ? {
                corpProjectTrial: {
                  index,
                  decisionId: input.decisionId,
                  version: state.stateVersion,
                  mode: "horizon",
                  ...(followUp ? { followUp } : {}),
                },
              }
            : {}),
        });
        expect(d.selectionKind).toBe("direct");
        const search = probe.strategy!.search!;
        const action = input.legalActions.find(
          (a) => a.actionId === d.actionId,
        )!;
        if (index === 3) {
          const trial = search.projectTrial!;
          expect(trial.horizon?.protection).toMatchObject({
            scope: "single_attempt_at_most",
            afterStop: { clicks: 0 },
          });
          expect(trial.selected).toBe("install");
          followUp = trial.handoff;
          expect(action.source).toBe(followUp!.ice);
        } else {
          expect(action.source).toBe(followUp!.agenda);
          if (index === 4)
            expect(search.sequence).toMatchObject({
              reason: "keep_protected_window",
              protectionHorizon: { scope: "single_attempt_at_most" },
            });
          else expect(action.type).toBe("advance_card");
        }
        const result = applyAction(state, {
          matchId: state.matchId,
          side: "corp",
          actionId: action.actionId,
          clientKnownStateVersion: state.stateVersion,
          ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
        });
        if (!result.ok) throw Error(result.error.message);
        state = result.state;
      }
      expect(validateGameState(state).ok).toBe(true);
    } finally {
      releaseAiMatchRuntime(state.matchId);
    }
  });

  it("releases the protected opening when HQ has a higher duty", () => {
    const seed = "902072346fbd6d69cb01994cbf67365f";
    const config = {
      ...setup,
      seed,
      simulationRngSeed: seed + ":sim-rng",
      deckSnapshots: {
        corp: deck("standard_corp_ivory_bastion"),
        runner: deck("standard_runner_bit_denial_lock"),
      },
    };
    const batches: CorpStrategyBatch[] = [];
    const one = simulateAiGame({
      replayPolicy: "always",
      ...config,
      corpStrategyCapture: (b) => batches.push(b),
      corpProjectTrial: { mode: "progress", actionIndex: 3 },
    });
    const full = simulateAiGame({
      replayPolicy: "always",
      ...config,
      corpStrategyCapture: (b) => batches.push(b),
      corpProjectTrial: { mode: "sequence", actionIndex: 3 },
    });
    expect(full.errors).toEqual([]);
    expect(full.replayOk && one.replayOk).toBe(true);
    expect(full.actionSequence).toEqual(one.actionSequence);
    const follow = batches[1]!.windows.flatMap(
      (w) => w.domain?.search.sequence ?? [],
    );
    expect(follow).toHaveLength(1);
    expect(follow[0]).toMatchObject({
      priority: "P3",
      reason: "protected_priority",
      fort: "r1",
    });
    expect(follow[0]!.selected).toEqual(follow[0]!.reference);
  });

  it("revalidates only the resident agenda and lets Score advance it without another intervention", () => {
    const seed = "34c3d4545fb0ef9ea4ce54ed6f1e92a0";
    const play = (mode: CorpProjectMode) => {
      const batches: CorpStrategyBatch[] = [];
      const game = simulateAiGame({
        replayPolicy: "always",
        ...setup,
        seed,
        simulationRngSeed: seed + ":sim-rng",
        corpStrategyCapture: (b) => batches.push(b),
        corpProjectTrial: { mode, actionIndex: 3 },
      });
      expect(game.errors).toEqual([]);
      expect(game.replayOk).toBe(true);
      return {
        batch: batches[0]!,
        hashes: game.actionSequence.map((s) => s.stateHashAfter),
      };
    };
    const one = play("progress"),
      full = play("sequence");
    const follow = full.batch.windows.flatMap(
      (w) => w.domain?.search.sequence ?? [],
    );
    expect(follow).toHaveLength(1);
    const f = follow[0]!;
    expect(f).toMatchObject({
      reason: "keep_protected_window",
      priority: "P4",
      fort: "r1",
      prior: { fort: "new_remote" },
      costs: {
        requiredNow: 1,
        availableNow: 1,
        afterIncome: 0,
        nextClicks: 3,
        rezCredits: 1,
        conversionCredits: 4,
        income: 4,
      },
    });
    expect(f.selected).not.toBe(f.reference);
    const diff = compareCorpProjectTurns(one, full, 4);
    expect(diff.added.map((s) => s.type)).toEqual([
      "install_card",
      "advance_card",
    ]);
    expect(
      diff.added.every(
        (s) => s.source === f.prior.agenda && s.project === f.prior.project,
      ),
    ).toBe(true);
    expect(diff.removed.map((s) => s.type)).toEqual([
      "play_operation",
      "play_operation",
    ]);
    expect(diff.end).toMatchObject({
      left: { credits: 12, clicks: 0 },
      right: { credits: 4, clicks: 0 },
    });
    expect(() => compareCorpProjectTurns(one, full, 5)).toThrow(
      "corp_sequence:prefix",
    );
    expect(compareCorpProjectTurns(full, full, 4).sameActionOrder).toBe(true);
    const invalid = structuredClone(full);
    invalid.hashes[4] = "stale";
    expect(() => compareCorpProjectTurns(one, invalid, 4)).toThrow(
      "corp_sequence:binding",
    );
    const truncated = structuredClone(full);
    truncated.batch.windows = truncated.batch.windows.filter(
      (w) => w.index < 6,
    );
    truncated.batch.study.agendaWindows =
      truncated.batch.study.agendaWindows.filter((w) => w.actionIndex < 6);
    expect(() => compareCorpProjectTurns(one, truncated, 4)).toThrow(
      "corp_sequence:incomplete_turn",
    );
  });

  it("does not interfere with the Engine's mandatory ICE allocation after releasing a protected opening", () => {
    const seed = "9e3539c13218ed35214a986f66e40ad9";
    const batches: CorpStrategyBatch[] = [];
    const run = (mode: CorpProjectMode) =>
      simulateAiGame({
        replayPolicy: "always",
        ...setup,
        seed,
        simulationRngSeed: seed + ":sim-rng",
        corpStrategyCapture: (b) => batches.push(b),
        corpProjectTrial: { mode, actionIndex: 3 },
      });
    const one = run("progress"),
      full = run("sequence");
    expect(one.errors).toEqual([]);
    expect(full.errors).toEqual([]);
    expect(full.replayOk && one.replayOk).toBe(true);
    expect(full.actionSequence).toEqual(one.actionSequence);
    const follow = batches[1]!.windows.find((w) => w.index === 4)!;
    expect(follow.kind).toBe("randomized");
    expect(follow.domain?.search.sequence).toMatchObject({
      reason: "protected_priority",
      priority: "P3",
    });
    const trace = (game: typeof full, batch: CorpStrategyBatch) => ({
      batch,
      hashes: game.actionSequence.map((s) => s.stateHashAfter),
    });
    expect(
      compareCorpProjectTurns(
        trace(one, batches[0]!),
        trace(full, batches[1]!),
        4,
      ).sameActionOrder,
    ).toBe(true);
  });

  it("selects the agenda at its last window, preserving prefix, route and later free play", () => {
    const ordinary = simulateAiGame({ ...setup, replayPolicy: "always" });
    const control = run("reference");
    const finance = run("finance");
    const install = run("install");
    const test = run("budget");
    const risk = run("risk");
    const progress = run("progress");
    expect(progress.game.actionSequence).toEqual(risk.game.actionSequence);
    expect(risk.trial.risk).toMatchObject({
      pressure: false,
      protection: "exposed",
      remainingAgendas: 1,
      hqBefore: 1,
      hqAfter: 2 / 3,
    });
    expect(risk.trial.values?.reason).toBe("exposed_fort_and_hq");
    expect(risk.game.actionSequence).toEqual(finance.game.actionSequence);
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
    for (const { trial, applied } of [control, install, test, risk]) {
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
  it("keeps a funded, urgent agenda above income through the next Corp turn", () => {
    // Construct a protected scoring fort and a real draw deadline.
    // This is a rule probe, never another independent game.
    const positions: GameState[] = [];
    simulateAiGame({
      replayPolicy: "always",
      ...setup,
      testOnlyDecisionCheckpointCapture: {
        actionIndices: [5],
        capture: (x) => positions.push(structuredClone(x.state)),
      },
    });
    let state = positions[0]!;
    const c = state.corp;
    const slot = c.rd.findIndex(
      (id) => state.cardInstances[id]!.definitionId === 449,
    );
    expect(slot).toBeGreaterThanOrEqual(0);
    const ice = c.rd.splice(slot, 1)[0]!;
    c.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      ice: [ice],
      root: [],
    });
    Object.assign(state.cardInstances[ice]!, {
      zone: { side: "corp", zone: "serverIce", serverId: "r1" },
      faceup: true,
      rezzed: true,
    });
    while (c.rd.length > 2) {
      const id = c.rd.pop()!;
      c.archives.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    }
    beginCorpDevelopmentTurn(state);
    expect(validateGameState(state).ok).toBe(true);
    const scope = "corp-project-deadline";
    const turn = state.turnSerial!;
    let agenda: string | undefined;
    try {
      for (
        let i = 5;
        i < 80 && !state.winner && state.turnSerial! <= turn + 2;
        i++
      ) {
        const side = selectAiDecisionSideForState(state).side!;
        const input = buildAiDecisionInput(state, side, {
          difficulty: "hard",
          decisionId: scope + ":" + i + ":" + side,
          actionNumber: i,
          ownDeckSnapshot: setup.deckSnapshots[side],
        });
        const probe: CorpAgendaProbe = { strategy: {} };
        const decision = chooseAiAction(input, {
          ...simulationEngineRuntimeOptions(state, "corp"),
          ...(i === 5 ? { corpAgendaProbe: probe } : {}),
        });
        const a = input.legalActions.find(
          (x) => x.actionId === decision.actionId,
        )!;
        if (i === 5) {
          expect(a).toMatchObject({
            type: "install_card",
            payload: { serverId: "r1" },
          });
          agenda = a.source;
          expect(readCorpAgendaInstallScoreHorizon(input, a)).toMatchObject({
            advancementRequirement: 3,
            maximumCurrentTurnAdvances: 0,
            nextCorpTurnFlexibleClicks: 3,
          });
          const d = probe.strategy!;
          expect(
            d.final?.find((p) => p.actions.includes(a.actionId)),
          ).toMatchObject({
            pressure: true,
            protection: { funded: true },
            installStatus: "known",
          });
          expect(
            d.search?.heads.find((h) => h.actionId === a.actionId)?.priority,
          ).toBe("P3");
          expect(
            d.search?.heads.some(
              (h) => h.fundingOrder && h.priority === "P4" && !h.equalToWinner,
            ),
          ).toBe(true);
        }
        expect(decision.selectionKind).toBe("direct");
        const result = applyAction(state, {
          matchId: state.matchId,
          side,
          actionId: a.actionId,
          clientKnownStateVersion: state.stateVersion,
          ...(decision.selectedChoices
            ? { selectedChoices: decision.selectedChoices }
            : {}),
        });
        if (!result.ok) throw Error(result.error.message);
        state = result.state;
        if (state.corp.scoreArea.includes(agenda!)) break;
      }
      expect(validateGameState(state).ok).toBe(true);
      expect(state.corp.scoreArea).toContain(agenda);
      expect(state.turnSerial).toBe(turn + 2);
    } finally {
      releaseAiMatchRuntime(scope);
    }
  });
  it("refuses a protected, unrelated, wrong-side or unobserved trial", () => {
    expect(() => run("budget", 3)).toThrow("corp_project:protected");
    expect(() => run("finance", 6)).toThrow("corp_project:unrelated_plan");
    expect(() => run("budget", 7)).toThrow("corp_project:main_window");
    expect(() =>
      simulateAiGame({
        replayPolicy: "always",
        ...setup,
        corpProjectTrial: { mode: "budget", actionIndex: 5 },
      }),
    ).toThrow("corp_project:config");
    expect(() =>
      simulateAiGame({
        replayPolicy: "always",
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
  it("distinguishes actual urgency, split exposure and missing forecasts", () => {
    const risk = {
      schema: "corp-agenda-risk-v1",
      pressure: true,
      protection: "protected",
      hqBefore: 1,
      remainingAgendas: 1,
      hqAfter: 2 / 3,
    } as const;
    const window: CorpProjectFacts = {
      ...facts,
      installation: "agenda",
      clicks: 1,
      timing: {
        advancementRequirement: 3,
        maximumCurrentTurnAdvances: 0,
        nextCorpTurnFlexibleClicks: 3,
      },
    };
    expect(evaluateCorpProjects(window, risk).reason).toBe(
      "protected_deadline",
    );
    expect(evaluateCorpProjects({ ...window, clicks: 2 }, risk).install).toBe(
      0,
    );
    for (const change of [
      { protection: "unknown" as const },
      { pressure: null },
      { pressure: false },
      {
        protection: "exposed" as const,
        pressure: false,
        remainingAgendas: 0,
        hqAfter: 0,
      },
      { protection: "exposed" as const, pressure: false, hqAfter: null },
    ]) {
      expect(
        evaluateCorpProjects(window, { ...risk, ...change }),
      ).toMatchObject({ finance: 0, install: 0 });
    }
    const leaked = { ...risk, winner: "corp" };
    expect(() => evaluateCorpProjects(window, leaked)).toThrow(
      "corp_project:risk_facts",
    );
    expect(() =>
      evaluateCorpProjects(window, { ...risk, remainingAgendas: 0 }),
    ).toThrow("corp_project:risk_facts");
    expect(() => evaluateCorpProjects(facts, risk)).toThrow(
      "corp_project:unexpected_risk",
    );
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
