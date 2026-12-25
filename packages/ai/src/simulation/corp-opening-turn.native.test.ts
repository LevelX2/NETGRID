import { describe, expect, it } from "vitest";
import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import { RUNTIME_CARDS } from "../ai-hints";
import {
  simulateAiGame,
  evaluateCorpTurn,
  type CorpTurnInput,
  type CorpTurnTrial,
} from "../simulation";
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

function setup(seed: string) {
  return {
    seed,
    matchId: "opening-turn-native",
    simulationRngSeed: seed + ":sim-rng",
    maxActions: 7,
    rulesFormatId: "unlimited",
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    deckSnapshots: {
      corp: deck("standard_corp_ivory_bastion"),
      runner: deck("standard_runner_bit_denial_lock"),
    },
  } as const;
}

describe("full opening turn comparison", () => {
  const config = setup("3499b287dd4fe6a135a0ec9cb981bfa3");
  it("re-prices all three steps, charges each ICE once, and exposes only the chosen replay", () => {
    const inputs: CorpTurnInput[] = [],
      proofs: Parameters<CorpTurnTrial["capture"]>[0][] = [],
      actions: string[] = [];
    const game = simulateAiGame({
      replayPolicy: "always",
      ...config,
      diagnosticAppliedActionCapture: (s) => actions.push(s.legalAction.type),
      corpTurnTrial: {
        evaluate(input) {
          expect(actions).toHaveLength(3);
          inputs.push(input);
          const values = evaluateCorpTurn(input);
          expect(values.central).toBeGreaterThan(values.score);
          return values;
        },
        capture(proof) {
          proofs.push(proof);
        },
      },
    });
    expect(game.replayOk).toBe(true);
    expect(inputs).toHaveLength(1);
    expect(actions.slice(3)).toEqual([
      "install_card",
      "install_card",
      "gain_credit",
      "end_turn",
    ]);
    const input = inputs[0]!;
    expect(input.central.steps.map((s) => s.site)).toEqual(["hq", "rd", null]);
    expect(input.score.steps.map((s) => s.site)).toEqual([
      "remote",
      "hq",
      null,
    ]);
    for (const x of [input.central, input.score]) {
      expect(
        x.steps.map((s) => [s.clicksAfter, s.cashAfter, s.rezAfter]),
      ).toEqual([
        [2, 5, 1],
        [1, 5, 5],
        [0, 6, 5],
      ]);
      expect(x).toMatchObject({ afterRez: 1, agenda: null });
    }
    expect(proofs).toEqual([
      { input, values: evaluateCorpTurn(input), confirmed: "central" },
    ]);
    expect(JSON.stringify(game)).not.toContain("corp-opening-turn-v1");
    expect(JSON.stringify(input)).not.toMatch(
      /actionId|instanceId|stateHash|candidateId|seed|winner|definitionId|matchId/,
    );
  });
  it("keeps the original plan on a tie, even after an opposing trial", () => {
    const baseline = simulateAiGame({ ...config, replayPolicy: "always" });
    const trial = simulateAiGame({
      replayPolicy: "always",
      ...config,
      corpTurnTrial: {
        evaluate: () => ({ score: 0, central: 0 }),
        capture: (x) => expect(x.confirmed).toBe("score"),
      },
    });
    expect(trial.finalStateHash).toBe(baseline.finalStateHash);
    expect(trial.actionSequence.map((s) => s.stateHashAfter)).toEqual(
      baseline.actionSequence.map((s) => s.stateHashAfter),
    );
  });
  it("keeps the scoring bill separate from the conditional ICE bill", () => {
    const receipts: CorpTurnInput[] = [];
    const game = simulateAiGame({
      replayPolicy: "always",
      ...setup("55abe697b4dd9de286872ffe4378b5f8"),
      deckSnapshots: {
        corp: deck("standard_corp_universal_fast_advance"),
        runner: deck("standard_runner_ice_destruction_runner"),
      },
      corpTurnTrial: {
        evaluate: evaluateCorpTurn,
        capture: (x) => receipts.push(x.input),
      },
    });
    expect(game.replayOk).toBe(true);
    expect(receipts).toHaveLength(1);
    const { score, central } = receipts[0]!;
    expect(score).toMatchObject({
      cash: 5,
      rez: 1,
      afterRez: 4,
      hq: 0,
      rd: 1,
      remote: 1,
      agenda: {
        planned: true,
        protected: true,
        credits: 3,
        clicks: 3,
        nextClicks: 3,
        requiredBeforeNextTurn: 3,
        gapAfterRez: 0,
        onTime: true,
      },
    });
    expect(central).toMatchObject({
      cash: 5,
      rez: 1,
      afterRez: 4,
      hq: 1,
      rd: 1,
      remote: 0,
      agenda: { planned: true, protected: false },
    });
  });
  it.each([
    ["ab7c69440e6a786ceafbfc25cd020b80", "missed_deadline"],
    ["7933bfcf9bb2283e4ef54bcfd621e8cb", "boundary_draw_card"],
  ])("stops before using an uncertain continuation for %s", (seed, reason) => {
    expect(() =>
      simulateAiGame({
        replayPolicy: "always",
        ...setup(seed!),
        corpTurnTrial: {
          evaluate() {
            throw Error("unexpected evaluator");
          },
          capture() {
            throw Error("unexpected capture");
          },
        },
      }),
    ).toThrow("corp_turn:" + reason);
  });
  it("requires a complete preview horizon", () => {
    expect(() =>
      simulateAiGame({
        replayPolicy: "always",
        ...config,
        maxActions: 6,
        corpTurnTrial: {
          evaluate: evaluateCorpTurn,
          capture() {
            throw Error("unexpected receipt");
          },
        },
      }),
    ).toThrow("corp_turn:config");
  });
});
