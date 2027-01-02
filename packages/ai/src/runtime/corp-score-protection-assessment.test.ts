import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { type VisibleCard } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  assessCorpScoreProtection,
  withAccessCalculations,
  corpVisibleSingleSubroutineIsUnbreakable,
  compareExactProbabilities,
  type CorpAccessPathLedger,
  type ExactProbability,
  type CorpScoreProtectionAssessmentInput,
  visiblePreparedRunnerBreakerCandidates,
} from "./corp-score-protection-assessment";

const QUARTER: ExactProbability = { numerator: 1, denominator: 4 };

describe("assessCorpScoreProtection", () => {
  it("charges unbroken direct pay-or-stop routines once and reuses only run-only funds", () => {
    const card = ice("gate", 18);
    const quote = effectiveQuote(card);
    const check = (
      amount: number,
      cash: number,
      runOnly: number,
      paths?: CorpAccessPathLedger,
      prep = 0,
    ) =>
      assessCorpScoreProtection(
        {
          serverIce: [
            {
              ...card,
              effectiveRunQuote: {
                ...quote,
                subroutines: [
                  ...quote.subroutines,
                  {
                    id: "first",
                    type: "end_the_run_unless_runner_pays",
                    amount,
                  },
                  {
                    id: "second",
                    type: "end_the_run_unless_runner_pays",
                    amount: 1,
                  },
                ],
              },
            },
          ],
          runnerRig: [],
          runnerCredits: cash,
          runnerRunOnlyCredits: runOnly,
          ...(prep ? { runnerPreparationCreditClicks: prep } : {}),
          maximumRunnerAccessSuccessProbability: QUARTER,
        },
        paths,
      );
    expect(check(2, 1, 1)).toMatchObject({
      knowledge: "known",
      protectsScore: true,
    });
    expect(check(-1, 5, 0)).toMatchObject({ knowledge: "unknown" });
    const paths: CorpAccessPathLedger = new WeakMap();
    const result = check(2, 4, 1, paths);
    if (result.knowledge !== "known") throw Error(result.unknownReason);
    expect(result.protectsScore).toBe(false);
    expect(result.runnerCreditsRemainingOnBestAccessPath).toBe(2);
    const ledger = paths.get(result);
    if (!ledger || typeof ledger === "string") throw Error("missing charge");
    const debit = ledger[0]!.pay!;
    const after = debit(4);
    expect(after?.traceEligibleCredits).toBe(2);
    expect(debit(2, after)?.traceEligibleCredits).toBe(0);
    expect(debit(1, after)).toBeUndefined();
    const prepared = check(2, 1, 1, paths, 3);
    if (prepared.knowledge !== "known") throw Error(prepared.unknownReason);
    const preparedLedger = paths.get(prepared);
    if (!preparedLedger || typeof preparedLedger === "string")
      throw Error("missing prepared payments");
    expect(preparedLedger[0]!.pay!(4)?.traceEligibleCredits).toBe(2);

    // Independent projections may ask for the same payment history.
    // Reusing the probability alone would make the second run free.
    const shared = withAccessCalculations(() => {
      const first = check(2, 4, 1, new WeakMap());
      const another: CorpAccessPathLedger = new WeakMap();
      const replayed = check(2, 4, 1, another);
      expect(replayed).toBe(first);
      expect(replayed).toEqual(result);
      if (replayed.knowledge !== "known") throw Error(replayed.unknownReason);
      const routes = another.get(replayed);
      if (!routes || typeof routes === "string") throw Error("missing charge");
      const pay = routes[0]!.pay!;
      const spent = pay(4);
      expect(spent?.traceEligibleCredits).toBe(2);
      expect(pay(2, spent)?.traceEligibleCredits).toBe(0);
      expect(pay(1, spent)).toBeUndefined();
      expect(check(2, 1, 1, another)).toMatchObject({ protectsScore: true });
      expect(check(5, 4, 1, another)).toMatchObject({ protectsScore: true });
      expect(check(-1, 4, 1, another)).toMatchObject({ knowledge: "unknown" });
      for (const enabled of [true, false]) {
        const nested = withAccessCalculations(() => check(2, 4, 1, another), enabled);
        expect(nested).toEqual(first);
        expect(nested).not.toBe(first);
      }
      expect(check(2, 4, 1, another)).toBe(first);
      return first;
    });
    expect(check(2, 4, 1, paths)).not.toBe(shared);
  });
  it.each([undefined, 0, 1])(
    "only certifies Scrap Eater's non-payable program trash with zero quoted hosted ICE: %s",
    (hosted) => {
      const scrapEater = ice("scrap-eater", 1319);
      const quote = effectiveQuote(scrapEater);
      const assessment = assessCorpScoreProtection({
        serverIce: [
          {
            ...scrapEater,
            effectiveRunQuote: {
              ...quote,
              subroutines: quote.subroutines.map((subroutine) =>
                subroutine.type === "corp_burn_hosted_ice_trash_program"
                  ? {
                      ...subroutine,
                      ...(hosted === undefined
                        ? {}
                        : { publicHostedIceForProgramTrash: hosted }),
                    }
                  : subroutine,
              ),
            },
          },
        ],
        runnerRig: [],
        runnerCredits: 20,
        maximumRunnerAccessSuccessProbability: QUARTER,
      });
      expect(assessment).toMatchObject(
        hosted === 0
          ? {
              knowledge: "known",
              protectsScore: true,
              runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
            }
          : {
              knowledge: "unknown",
              unknownReason: "unsupported_access_relevant_ice_effect",
            },
      );
    },
  );

  it("prices public source wear between encounters and keeps separate breakers independent", () => {
    const assess = (runnerCredits: number, specialist = false) =>
      assessCorpScoreProtection({
        serverIce: [ice("inner", 98), ice("outer", 449)],
        runnerRig: [
          runnerProgram("prometheus", 1322),
          ...(specialist ? [runnerProgram("dwarf", 233)] : []),
        ],
        runnerCredits,
        maximumRunnerAccessSuccessProbability: QUARTER,
      });
    expect(assess(2)).toMatchObject({ knowledge: "known", protectsScore: true });
    expect(assess(3)).toMatchObject({
      knowledge: "known",
      protectsScore: false,
      runnerCreditsRemainingOnBestAccessPath: 0,
    });
    expect(assess(2, true)).toMatchObject({
      knowledge: "known",
      protectsScore: false,
      runnerCreditsRemainingOnBestAccessPath: 0,
    });
  });
  it.each([false, true])("separates the printed die reward from the actual stop with breaker %s", (breaker) => {
    expect(assessCorpScoreProtection({
      serverIce: [ice("die-wall", 1223)],
      runnerRig: breaker ? [runnerProgram("wedge", 630)] : [],
      runnerCredits: 30,
      maximumRunnerAccessSuccessProbability: QUARTER,
    })).toMatchObject({
      knowledge: "known",
      protectsScore: !breaker,
      runnerAccessSuccessProbability: { numerator: breaker ? 1 : 0, denominator: 1 },
    });
  });
  it("keeps direct access conservatively possible for deflection instead of claiming a guaranteed stop", () => {
    expect(assessCorpScoreProtection({
      serverIce: [ice("trapdoor", 18)], runnerRig: [], runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    })).toMatchObject({
      knowledge: "known", protectsScore: false,
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
    });
  });
  it("spends an optional encounter strength source only once along the path", () => {
    const assessment = (walls: number, sources: number, credits: number) =>
      assessCorpScoreProtection({
        serverIce: Array.from({ length: walls }, (_, i) =>
          // Wedge (1) plus the current Faultline reduction (2) exactly
          // reaches Crystal Wall (3), leaving only the break to pay.
          ice(`wall-${i}`, 444),
        ),
        runnerRig: [
          runnerProgram("wedge", 630),
          ...Array.from({ length: sources }, (_, i) =>
            runnerProgram(`stock-${i}`, 666),
          ),
        ],
        runnerCredits: credits,
        maximumRunnerAccessSuccessProbability: QUARTER,
      });
    expect(assessment(1, 0, 1)).toMatchObject({
      knowledge: "known",
      protectsScore: true,
    });
    expect(assessment(1, 1, 1)).toMatchObject({
      knowledge: "known",
      protectsScore: false,
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
      runnerCreditsRemainingOnBestAccessPath: 0,
    });
    expect(assessment(1, 1, 0)).toMatchObject({
      knowledge: "known",
      protectsScore: true,
    });
    expect(assessment(2, 1, 2)).toMatchObject({
      knowledge: "known",
      protectsScore: true,
    });
    expect(assessment(2, 2, 2)).toMatchObject({
      knowledge: "known",
      protectsScore: false,
    });
  });

  it("retains finite strength stock for the later encounter and excludes inactive stock", () => {
    const input = {
      serverIce: [ice("inner", 444), ice("outer", 450)],
      runnerRig: [runnerProgram("wedge", 630), runnerProgram("stock", 666)],
      runnerCredits: 2,
      maximumRunnerAccessSuccessProbability: QUARTER,
    };
    expect(assessCorpScoreProtection(input)).toMatchObject({
      knowledge: "known",
      protectsScore: false,
    });
    expect(assessCorpScoreProtection({
      ...input,
      runnerCreditPoolHorizon: "depleted",
    })).toMatchObject({ knowledge: "known", protectsScore: true });
    input.runnerRig[1]!.maintenance = true;
    expect(assessCorpScoreProtection(input)).toMatchObject({
      knowledge: "known",
      protectsScore: true,
    });
  });

  it("includes the finite reduction in a single-subroutine impossibility certificate", () => {
    const card = ice("wall", 444);
    const input = {
      ice: { ...card, effectiveRunQuote: effectiveQuote(card) },
      runnerRig: [runnerProgram("wedge", 630)],
      runnerCredits: 1,
    };
    expect(corpVisibleSingleSubroutineIsUnbreakable(input)).toBe(true);
    input.runnerRig.push(runnerProgram("stock", 666));
    expect(corpVisibleSingleSubroutineIsUnbreakable(input)).toBe(false);
    const higher = ice("fire-wall", 457);
    expect(corpVisibleSingleSubroutineIsUnbreakable({
      ...input, ice: {...higher, effectiveRunQuote: effectiveQuote(higher)},
    })).toBe(true);
  });

  it("certifies direct access at probability 1 when no ICE is active", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [],
      runnerRig: [],
      runnerSetAside: [{ ...preparedRentICon(), known: false }],
      runnerMemoryUsed: 0,
      runnerMemoryLimit: 4,
      runnerCredits: 3,
      maximumRunnerAccessSuccessProbability: {
        numerator: 0,
        denominator: 1,
      },
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
      protectsScore: false,
      requiredRandomBreakSuccesses: 0,
      runnerCreditsRemainingOnBestAccessPath: 3,
    });
  });

  it("compares exact probabilities without unsafe Number arithmetic", () => {
    expect(
      compareExactProbabilities(
        {
          numerator: Number.MAX_SAFE_INTEGER - 1,
          denominator: Number.MAX_SAFE_INTEGER,
        },
        { numerator: 1, denominator: 1 },
      ),
    ).toBe(-1);
    expect(
      compareExactProbabilities(
        { numerator: 2, denominator: 4 },
        { numerator: 1, denominator: 2 },
      ),
    ).toBe(0);
    expect(
      compareExactProbabilities(
        { numerator: 2, denominator: 1 },
        { numerator: 1, denominator: 1 },
      ),
    ).toBeUndefined();
  });

  it("keeps access at 1 through Pocket VR and Hunter", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("pocket", 472), ice("hunter", 461)],
      runnerRig: [],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
      protectsScore: false,
      requiredRandomBreakSuccesses: 0,
    });
  });

  it("conservatively keeps access at 1 through known non-ETR encounter disruption", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("shock-r", 480)],
      runnerRig: [],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
      protectsScore: false,
    });
  });

  it.each([
    ["Filter", 456],
    ["Data Wall 2.0", 450],
  ])(
    "requires one successful Blink check against %s",
    (_title, definitionId) => {
      const assessment = assessCorpScoreProtection({
        serverIce: [ice("etr", definitionId)],
        runnerRig: [blink()],
        runnerCredits: 0,
        maximumRunnerAccessSuccessProbability: QUARTER,
      });

      expect(assessment).toMatchObject({
        knowledge: "known",
        runnerAccessSuccessProbability: { numerator: 1, denominator: 2 },
        protectsScore: false,
        requiredRandomBreakSuccesses: 1,
        randomBreaks: [
          {
            attempts: 1,
            successProbabilityPerAttempt: {
              numerator: 1,
              denominator: 2,
            },
            combinedSuccessProbability: {
              numerator: 1,
              denominator: 2,
            },
          },
        ],
      });
    },
  );

  it.each([
    [11, 0, 11],
    [12, 1, 0],
  ])(
    "pays the next-encounter lock before an inner ETR from %s credits",
    (credits, access, remaining) => {
      const assessment = assessCorpScoreProtection({
        serverIce: [ice("inner", 482), ice("outer", 480)],
        runnerRig: [runnerProgram("krash", 251)],
        runnerCredits: credits,
        maximumRunnerAccessSuccessProbability: QUARTER,
      });
      expect(assessment).toMatchObject({
        knowledge: "known",
        runnerAccessSuccessProbability: { numerator: access, denominator: 1 },
      });
      if (access && assessment.knowledge === "known")
        expect(assessment.runnerCreditsRemainingOnBestAccessPath).toBe(
          remaining,
        );
    },
  );

  it("blocks staged Worm access when outer Shock prevents the next hard ETR break", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("inner", 490), ice("outer", 480)],
      runnerRig: [runnerProgram("worm", 286)],
      runnerCredits: 40,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });
    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      protectsScore: true,
    });
  });

  it.each([false, true])(
    "consumes the lock only at a real rezzed encounter (intervening rezzed=%s)",
    (rezzed) => {
      const assessment = assessCorpScoreProtection({
        serverIce: [
          ice("inner", 482),
          { ...ice("middle", 461), rezzed },
          ice("outer", 480),
        ],
        runnerRig: [runnerProgram("krash", 251)],
        runnerCredits: 4,
        maximumRunnerAccessSuccessProbability: QUARTER,
      });
      expect(assessment).toMatchObject({
        knowledge: "known",
        runnerAccessSuccessProbability: {
          numerator: rezzed ? 1 : 0,
          denominator: 1,
        },
      });
    },
  );

  it("relays a new lock through a locked Shock without inventing a break", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("inner", 482), ice("middle", 480), ice("outer", 480)],
      runnerRig: [runnerProgram("krash", 251)],
      runnerCredits: 4,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });
    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
  });

  it("multiplies two necessary Blink successes to exactly 1/4", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("filter", 456), ice("data-wall", 450)],
      runnerRig: [blink()],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 1, denominator: 4 },
      protectsScore: true,
      requiredRandomBreakSuccesses: 2,
    });
  });

  it("combines two independent Blink instances against one ETR to exactly 3/4", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("data-wall", 450)],
      runnerRig: [blink("blink-1"), blink("blink-2")],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 3, denominator: 4 },
      protectsScore: false,
      requiredRandomBreakSuccesses: 1,
      randomBreaks: [
        {
          breakerInstanceId: "blink-1",
          attempts: 1,
          successProbabilityPerAttempt: { numerator: 1, denominator: 2 },
        },
        {
          breakerInstanceId: "blink-2",
          attempts: 1,
          successProbabilityPerAttempt: { numerator: 1, denominator: 2 },
        },
      ],
    });
  });

  it("compounds the combined two-Blink probability across two independent ETRs", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("filter", 456), ice("data-wall", 450)],
      runnerRig: [blink("blink-1"), blink("blink-2")],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 9, denominator: 16 },
      protectsScore: false,
      requiredRandomBreakSuccesses: 2,
    });
  });

  it("uses a stable free matching breaker instead of Blink", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("data-wall", 450)],
      runnerRig: [
        blink("blink-1"),
        blink("blink-2"),
        runnerProgram("stable-wall-breaker", 249),
      ],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
      protectsScore: false,
      requiredRandomBreakSuccesses: 0,
      randomBreaks: [],
    });
  });

  it("returns access probability 0 for an unbroken ETR barrier", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("data-wall", 450)],
      runnerRig: [],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      protectsScore: true,
      requiredRandomBreakSuccesses: 0,
    });
  });

  it("projects static hypothetical ICE only with explicit matching facts", () => {
    const definition = planningCardFactsByDefinitionId(456)!;
    const assessment = assessCorpScoreProtection({
      serverIce: [
        {
          instanceId: "projected-filter",
          definitionId: 456,
          known: true,
          rezzed: true,
          strength: definition.strength!,
          subtypes: definition.subtypes.slice(),
        },
      ],
      runnerRig: [blink()],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 1, denominator: 2 },
      protectsScore: false,
    });
  });

  it("fails closed instead of filling missing hypothetical ICE facts from the catalog", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [
        {
          instanceId: "projected-filter",
          definitionId: 456,
          known: true,
          rezzed: true,
        },
      ],
      runnerRig: [blink()],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "unknown",
      protectsScore: false,
      unknownReason: "unknown_rezzed_ice",
    });
  });

  it("uses the parent-provided threshold instead of a hardcoded cutoff", () => {
    const common = {
      serverIce: [ice("filter", 456)],
      runnerRig: [blink()],
      runnerCredits: 0,
    };

    expect(
      assessCorpScoreProtection({
        ...common,
        maximumRunnerAccessSuccessProbability: {
          numerator: 1,
          denominator: 2,
        },
      }),
    ).toMatchObject({ knowledge: "known", protectsScore: true });
    expect(
      assessCorpScoreProtection({
        ...common,
        maximumRunnerAccessSuccessProbability: QUARTER,
      }),
    ).toMatchObject({ knowledge: "known", protectsScore: false });
  });

  it("fails closed for unknown rezzed ICE", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [
        {
          instanceId: "unknown-ice",
          known: false,
          type: "ice",
          rezzed: true,
          owner: "corp",
        } as VisibleCard,
      ],
      runnerRig: [],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "unknown",
      protectsScore: false,
      unknownReason: "unknown_rezzed_ice",
    });
  });

  it("fails closed for an unknown installed Runner card", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("data-wall", 450)],
      runnerRig: [
        {
          instanceId: "unknown-program",
          known: false,
          type: "program",
          owner: "runner",
        } as VisibleCard,
      ],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "unknown",
      protectsScore: false,
      unknownReason: "unknown_runner_rig_card",
    });
  });

  it("ignores an inactive concealed Runner resource", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("filter", 456)],
      runnerRig: [
        {
          instanceId: "unknown-resource",
          known: false,
          concealed: true,
          hiddenRunnerResource: true,
          type: "resource",
          subtypes: ["hidden_runner_resource"],
          rezzed: false,
          owner: "runner",
        } as VisibleCard,
      ],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      protectsScore: true,
    });
  });

  it("models two visible independent random breakers instead of treating them as unknown", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("data-wall", 450)],
      runnerRig: [blink("blink-1"), blink("blink-2")],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      protectsScore: false,
      runnerAccessSuccessProbability: { numerator: 3, denominator: 4 },
    });
  });

  it.each([3, 4, 5, 7, 8])(
    "certifies encounter-local paid breakers across two Reinforced Walls at %s credits",
    (credits) => {
      const assessment = assessCorpScoreProtection({
        serverIce: [ice("inner-wall", 475), ice("outer-wall", 475)],
        runnerRig: [runnerProgram("worm", 31), runnerProgram("rent", 35)],
        runnerCredits: credits,
        maximumRunnerAccessSuccessProbability: QUARTER,
      });

      expect(assessment).toMatchObject({
        knowledge: "known",
        protectsScore: credits < 8,
        runnerAccessSuccessProbability: {
          numerator: credits >= 8 ? 1 : 0,
          denominator: 1,
        },
        ...(credits >= 8
          ? { runnerCreditsRemainingOnBestAccessPath: credits - 8 }
          : {}),
      });
    },
  );

  it.each([
    { alternative: true, spent: [] },
    { alternative: false, spent: ["rent"] },
  ])(
    "counts run-end trash once across both walls and avoids it when possible (alternative: $alternative)",
    ({ alternative, spent }) => {
      const runnerRig = [runnerProgram("rent", 35)];
      if (alternative) runnerRig.push(runnerProgram("worm", 31));
      expect(
        assessCorpScoreProtection({
          serverIce: [ice("inner-wall", 475), ice("outer-wall", 475)],
          runnerRig,
          runnerCredits: 8,
          maximumRunnerAccessSuccessProbability: QUARTER,
        }),
      ).toMatchObject({
        knowledge: "known",
        runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
        runnerCreditsRemainingOnBestAccessPath: 0,
        spentBreakerIds: spent,
      });
    },
  );

  it("does not use a general-credit dominance proof for restricted pools", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("wall", 475)],
      runnerRig: [
        runnerProgram("worm", 31),
        runnerProgram("rent", 35),
        recurringCreditPool(
          "cloak",
          223,
          "using_icebreaker_during_run_non_noisy",
        ),
      ],
      runnerCredits: 4,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });
    expect(assessment).toMatchObject({
      knowledge: "unknown",
      unknownReason: "unsupported_breaker_combination",
    });
  });

  it("fails closed when mixed breakers can preserve strength for later encounters", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("endless-corridor", 451)],
      runnerRig: [
        runnerProgram("decoder-1", 34),
        runnerProgram("decoder-2", 34),
      ],
      runnerCredits: 8,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "unknown",
      protectsScore: false,
      unknownReason: "unsupported_breaker_combination",
    });
  });

  it.each([
    [
      "unknown definition",
      {
        ...blink(),
        definitionId: syntheticCardDefinitionId("missing-definition"),
      },
    ],
    [
      "wrong visible type",
      {
        ...blink(),
        type: "resource",
      },
    ],
    [
      "invalid visible strength",
      {
        ...blink(),
        strength: -1,
      },
    ],
    [
      "missing visible breaker strength",
      {
        ...blink(),
        strength: undefined,
      },
    ],
  ])("fails closed for a Runner rig card with %s", (_label, badCard) => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("data-wall", 450)],
      runnerRig: [badCard as VisibleCard],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "unknown",
      protectsScore: false,
      unknownReason: "unknown_runner_rig_card",
    });
  });

  it("fails closed for duplicate Runner rig and ICE instance identities", () => {
    expect(
      assessCorpScoreProtection({
        serverIce: [ice("wall", 450)],
        runnerRig: [blink("duplicate"), blink("duplicate")],
        runnerCredits: 0,
        maximumRunnerAccessSuccessProbability: QUARTER,
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "duplicate_runner_rig_instance",
    });
    expect(
      assessCorpScoreProtection({
        serverIce: [ice("duplicate", 456), ice("duplicate", 450)],
        runnerRig: [],
        runnerCredits: 0,
        maximumRunnerAccessSuccessProbability: QUARTER,
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "duplicate_ice_instance",
    });
  });

  it.each([
    [
      "instance",
      {
        iceInstanceId: "other-wall",
      },
    ],
    [
      "definition",
      {
        iceDefinitionId: 456,
      },
    ],
    [
      "break surcharge",
      {
        breakSubroutineAdditionalCostPerSubroutine: -1,
      },
    ],
  ])(
    "fails closed when an effective quote has an invalid %s binding",
    (_label, override) => {
      const card = ice("wall", 450);
      const assessment = assessCorpScoreProtection({
        serverIce: [
          {
            ...card,
            effectiveRunQuote: {
              ...effectiveQuote(card),
              ...override,
            },
          },
        ],
        runnerRig: [blink()],
        runnerCredits: 0,
        maximumRunnerAccessSuccessProbability: QUARTER,
      });

      expect(assessment).toMatchObject({
        knowledge: "unknown",
        protectsScore: false,
        unknownReason: "invalid_effective_run_quote",
      });
    },
  );

  it("uses effective quote strength for break affordability", () => {
    const card = ice("wall", 450);
    const assessment = assessCorpScoreProtection({
      serverIce: [
        {
          ...card,
          effectiveRunQuote: {
            ...effectiveQuote(card),
            effectiveStrength: 3,
          },
        },
      ],
      runnerRig: [runnerProgram("stable-wall-breaker", 249)],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      protectsScore: true,
    });
  });

  it("charges the effective per-subroutine break surcharge", () => {
    const card = ice("wall", 450);
    const assessment = assessCorpScoreProtection({
      serverIce: [
        {
          ...card,
          effectiveRunQuote: {
            ...effectiveQuote(card),
            breakSubroutineAdditionalCostPerSubroutine: 1,
          },
        },
      ],
      runnerRig: [runnerProgram("stable-wall-breaker", 249)],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      protectsScore: true,
    });
  });

  it("spends a visible non-noisy pool only once and keeps the installed breaker for the second run", () => {
    const input = {
      serverIce: [ice("filter", 456)],
      runnerRig: [
        runnerProgram("decoder", 591),
        recurringCreditPool(
          "cloak",
          223,
          "using_icebreaker_during_run_non_noisy",
        ),
      ],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    };
    expect(assessCorpScoreProtection(input)).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
      runnerCreditsRemainingOnBestAccessPath: 0,
      protectsScore: false,
    });
    const second = { ...input, runnerCreditPoolHorizon: "depleted" as const };
    expect(assessCorpScoreProtection(second)).toMatchObject({
      knowledge: "known",
      protectsScore: true,
    });
    expect(assessCorpScoreProtection({ ...second, runnerCredits: 1 })).toMatchObject({
      knowledge: "known",
      protectsScore: false,
      runnerCreditsRemainingOnBestAccessPath: 0,
    });
  });

  it.each(["current", "next_runner_turn"] as const)(
    "uses only the %s recurring-pool horizon in the shared funded-path assessment",
    (horizon) => {
      const pool = recurringCreditPool(
        "cloak",
        223,
        "using_icebreaker_during_run_non_noisy",
      );
      pool.counterDisplays![0]!.amount = 0;
      pool.counterDisplays![0]!.creditPool = {
        ...pool.counterDisplays![0]!.creditPool!,
        capacity: 1,
        refresh: {
          timing: "start_of_runner_turn",
          behavior: "refill_to_capacity_if_used",
        },
      };
      const assessment = assessCorpScoreProtection({
        serverIce: [ice("filter", 456)],
        runnerRig: [runnerProgram("decoder", 591), pool],
        runnerCredits: 0,
        runnerCreditPoolHorizon: horizon,
        maximumRunnerAccessSuccessProbability: QUARTER,
      });
      expect(assessment).toMatchObject({
        knowledge: "known",
        protectsScore: horizon === "current",
      });
      const twoLayers = assessCorpScoreProtection({
        serverIce: [ice("outer", 456), ice("inner", 456)],
        runnerRig: [runnerProgram("decoder", 591), pool],
        runnerCredits: 0,
        runnerCreditPoolHorizon: horizon,
        maximumRunnerAccessSuccessProbability: QUARTER,
      });
      expect(twoLayers).toMatchObject({
        knowledge: "known",
        protectsScore: true,
      });
      expect(pool.counterDisplays![0]!.amount).toBe(0);
    },
  );

  it("does not spend a killer-only credit pool through a non-killer breaker", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("filter", 456)],
      runnerRig: [
        runnerProgram("decoder", 591),
        recurringCreditPool("killer-bank", 223, "using_killer_during_run"),
      ],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      protectsScore: true,
    });
  });

  it("consumes a visible recurring breaker credit across consecutive ICE", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("outer-filter", 456), ice("inner-filter", 456)],
      runnerRig: [
        runnerProgram("decoder", 591),
        recurringCreditPool(
          "cloak",
          223,
          "using_icebreaker_during_run_non_noisy",
        ),
      ],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      protectsScore: true,
    });
  });

  it("ignores restricted breaker credits when no visible icebreaker can spend them", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("filter", 456)],
      runnerRig: [
        recurringCreditPool(
          "cloak",
          223,
          "using_icebreaker_during_run_non_noisy",
        ),
      ],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      protectsScore: true,
    });
  });

  it("uses encounter strength for Clown instead of charging the printed pump cost", () => {
    const card = ice("wall", 450);
    const input = {
      serverIce: [
        {
          ...card,
          effectiveRunQuote: { ...effectiveQuote(card), encounterStrength: 2 },
        },
      ],
      runnerRig: [runnerProgram("breaker", 249), runnerProgram("clown", 224)],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    };
    expect(assessCorpScoreProtection(input)).toMatchObject({
      knowledge: "known",
      protectsScore: false,
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
    });
    expect(
      assessCorpScoreProtection({
        ...input,
        serverIce: [
          {
            ...card,
            effectiveRunQuote: {
              ...effectiveQuote(card),
              encounterStrength: 3,
            },
          },
        ],
      }),
    ).toMatchObject({
      knowledge: "known",
      protectsScore: true,
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
  });

  it("fails closed when encounter strength is not quoted for a visible modifier", () => {
    const clownDefinition = planningCardFactsByDefinitionId(224)!;
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("wall", 450)],
      runnerRig: [
        {
          instanceId: "clown",
          definitionId: clownDefinition.id,
          title: clownDefinition.title,
          type: clownDefinition.type,
          subtypes: clownDefinition.subtypes.slice(),
          known: true,
          owner: "runner",
        } as VisibleCard,
      ],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "unknown",
      protectsScore: false,
      unknownReason: "unsupported_runner_access_effect",
    });
  });

  it("keeps a relevant random-strength Sentry breaker unsupported", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("sentry", 435)],
      runnerRig: [runnerProgram("ai-boon", 214)],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "unknown",
      protectsScore: false,
      unknownReason: "unsupported_runner_access_effect",
    });
  });

  it.each([undefined, 1, 2])(
    "binds the effective run ban to its quoted duration %s on a different ICE",
    (amount) => {
      // Consumer contract. A new printed identity is not required for
      // an Engine-supplied additional effect on an existing gate.
      const gate = ice("other-gate", 473);
      const quote = effectiveQuote(gate);
      const paths: CorpAccessPathLedger = new WeakMap();
      const result = assessCorpScoreProtection({
        serverIce: [{
          ...gate,
          effectiveRunQuote: {
            ...quote,
            subroutines: [
              {
                id: "restriction",
                type: "set_runner_run_lock_actions",
                ...(amount !== undefined ? { amount } : {}),
              },
              ...quote.subroutines,
            ],
          },
        }],
        runnerRig: [runnerProgram("decoder", 591)],
        runnerCredits: 10,
        runnerActionsAfterRunStart: 2,
        maximumRunnerAccessSuccessProbability: QUARTER,
      }, paths);
      if (amount === undefined) {
        expect(result).toMatchObject({
          knowledge: "unknown",
          unknownReason: "unsupported_access_relevant_ice_effect",
        });
        return;
      }
      if (result.knowledge !== "known") throw Error(result.unknownReason);
      const variants = paths.get(result);
      if (amount === 1) {
        expect(variants).toBe("lock_release");
        return;
      }
      if (!Array.isArray(variants)) throw Error("missing access paths");
      expect(variants.map((v) => [v.lastRunOnly, v.actionsLost])).toEqual([
        [true, undefined],
        [undefined, undefined],
      ]);
    },
  );

  it("fails closed for a trace with missing success effect", () => {
    const hunter = ice("hunter", 461);
    const quote = effectiveQuote(hunter);
    const assessment = assessCorpScoreProtection({
      serverIce: [
        {
          ...hunter,
          effectiveRunQuote: {
            ...quote,
            subroutines: quote.subroutines.map((subroutine) => {
              const { traceSuccessEffect: _omitted, ...withoutEffect } =
                subroutine;
              return withoutEffect;
            }),
          },
        },
      ],
      runnerRig: [],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "unknown",
      protectsScore: false,
      unknownReason: "unsupported_access_relevant_ice_effect",
    });
  });

  it("fails closed when catalog mechanics contradict a nominal no-op trace effect", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("cinderella", 440)],
      runnerRig: [],
      runnerCredits: 0,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "unknown",
      protectsScore: false,
      unknownReason: "unsupported_access_relevant_ice_effect",
    });
  });

  it("counts a public Shell-counter breaker after its mandatory next-turn removal", () => {
    const input: CorpScoreProtectionAssessmentInput = {
      serverIce: [ice("filter", 456)],
      runnerRig: [shellTraders()],
      runnerSetAside: [preparedRentICon()],
      runnerMemoryUsed: 0,
      runnerMemoryLimit: 4,
      runnerCredits: 3,
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    };
    const assessment = assessCorpScoreProtection(input);

    expect(assessment).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
      protectsScore: false,
      runnerCreditsRemainingOnBestAccessPath: 0,
    });
    expect(visiblePreparedRunnerBreakerCandidates(input)).toMatchObject({
      status: "known",
      candidates: [{ card: { instanceId: "prepared-rent-i-con" }, installCreditCost: 2 }],
    });
  });

  it.each([0, 3])(
    "accounts for hosted prepared Cyfermaster and %i credit clicks",
    (preparation) => {
      const prepared = {
        ...runnerProgram("cyfer", 228),
        memoryCost: 1,
        counters: { shell: 1 },
      } as VisibleCard;
      const input: CorpScoreProtectionAssessmentInput = {
        serverIce: [ice("puzzle", 17)],
        runnerRig: [
          shellTraders(),
          { ...runnerProgram("afreet", 213), memoryCost: 1 },
        ],
        runnerSetAside: [prepared],
        runnerMemoryUsed: 4,
        runnerMemoryLimit: 4,
        runnerCredits: 4,
        runnerPreparationCreditClicks: preparation,
        maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      };
      const assessment = assessCorpScoreProtection(input);
      expect(assessment).toMatchObject({
        knowledge: "known",
        protectsScore: preparation === 0,
        runnerAccessSuccessProbability: {
          numerator: preparation === 0 ? 0 : 1,
          denominator: 1,
        },
      });
      if (preparation === 3)
        expect(visiblePreparedRunnerBreakerCandidates(input)).toMatchObject({
          status: "known",
          candidates: [{ card: { instanceId: "cyfer", hostedOn: "afreet" } }],
        });
    },
  );

  it.each([
    ["is hidden", { known: false }, 0, 4, 3, "unknown"],
    ["does not fit memory", {}, 3, 4, 3, "protected"],
    ["cannot pay the remaining counters", {}, 0, 4, 1, "protected"],
  ] as const)(
    "does not treat a prepared breaker as an immediate threat when it %s",
    (
      _label,
      cardPatch,
      runnerMemoryUsed,
      runnerMemoryLimit,
      runnerCredits,
      expected,
    ) => {
      const assessment = assessCorpScoreProtection({
        serverIce: [ice("filter", 456)],
        runnerRig: [shellTraders()],
        runnerSetAside: [{ ...preparedRentICon(), ...cardPatch }],
        runnerMemoryUsed,
        runnerMemoryLimit,
        runnerCredits,
        maximumRunnerAccessSuccessProbability: {
          numerator: 0,
          denominator: 1,
        },
      });

      if (expected === "unknown") {
        expect(assessment).toMatchObject({
          knowledge: "unknown",
          protectsScore: false,
          unknownReason: "unsupported_public_staged_breaker",
        });
        return;
      }
      expect(assessment).toMatchObject({
        knowledge: "known",
        runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
        protectsScore: true,
      });
    },
  );
});

function ice(instanceId: string, definitionId: number): VisibleCard {
  const definition = planningCardFactsByDefinitionId(definitionId);
  if (!definition) throw new Error(`Missing test card ${definitionId}`);
  return {
    instanceId,
    definitionId,
    title: definition.title,
    type: "ice",
    subtypes: definition.subtypes.slice(),
    known: true,
    rezzed: true,
    strength: definition.strength,
    owner: "corp",
  } as VisibleCard;
}

function blink(instanceId = "blink"): VisibleCard {
  return runnerProgram(instanceId, 219);
}

function runnerProgram(instanceId: string, definitionId: number): VisibleCard {
  const definition = planningCardFactsByDefinitionId(definitionId);
  if (!definition) throw new Error(`Missing test card ${definitionId}`);
  return {
    instanceId,
    definitionId,
    title: definition.title,
    type: "program",
    subtypes: definition.subtypes.slice(),
    known: true,
    strength: definition.strength,
    owner: "runner",
  } as VisibleCard;
}

function shellTraders(): VisibleCard {
  const definition = planningCardFactsByDefinitionId(388);
  if (!definition) throw new Error("Missing The Shell Traders definition");
  return {
    instanceId: "shell-traders",
    definitionId: definition.id,
    title: definition.title,
    type: definition.type,
    subtypes: definition.subtypes.slice(),
    known: true,
    owner: "runner",
  } as VisibleCard;
}

function preparedRentICon(): VisibleCard {
  const card = runnerProgram("prepared-rent-i-con", 35);
  const definition = planningCardFactsByDefinitionId(35)!;
  return {
    ...card,
    memoryCost: definition.memoryCost,
    counters: { shell: 3 },
  } as VisibleCard;
}

function recurringCreditPool(
  instanceId: string,
  definitionId: number,
  use: "using_icebreaker_during_run_non_noisy" | "using_killer_during_run",
): VisibleCard {
  const definition = planningCardFactsByDefinitionId(definitionId);
  if (!definition) throw new Error(`Missing test card ${definitionId}`);
  return {
    instanceId,
    definitionId,
    title: definition.title,
    type: definition.type,
    subtypes: definition.subtypes.slice(),
    known: true,
    owner: "runner",
    counterDisplays: [
      {
        id: `${instanceId}-recurring`,
        amount: 1,
        displayKind: "recurring_credit",
        label: "Recurring credits",
        ariaLabel: "Recurring credits",
        creditPool: {
          kind: "recurring_credit",
          uses: [use],
        },
      },
    ],
  } as VisibleCard;
}

function effectiveQuote(card: VisibleCard) {
  if (!card.definitionId) throw new Error("Missing ICE definition id");
  const definition = planningCardFactsByDefinitionId(card.definitionId);
  if (!definition || definition.type !== "ice") {
    throw new Error(`Missing ICE definition ${card.definitionId}`);
  }
  return {
    iceInstanceId: card.instanceId,
    iceDefinitionId: definition.id,
    effectiveStrength: card.strength!,
    subroutines: (definition.subroutines ?? []).map((subroutine) => ({
      ...subroutine,
    })),
  };
}

describe("irrelevant unresolved random breaker strength", () => {
  it.each([214, 145])(
    "certifies a Wall/Gate path independently of %s strength",
    (definitionId) => {
      const assessment = assessCorpScoreProtection({
        serverIce: [ice("wall", 491), ice("gate", 473)],
        runnerRig: [runnerProgram("random", definitionId)],
        runnerCredits: 20,
        maximumRunnerAccessSuccessProbability: QUARTER,
      });
      expect(assessment).toMatchObject({
        knowledge: "known",
        protectsScore: true,
        runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      });
    },
  );
  it.each([1, 2, 3])(
    "preserves the actual matching breaker cost at %s credits",
    (credits) => {
      const assessment = assessCorpScoreProtection({
        serverIce: [ice("wall", 491), ice("gate", 473)],
        runnerRig: [
          runnerProgram("boon", 214),
          runnerProgram("dwarf", 233),
          runnerProgram("cyfer", 228),
        ],
        runnerCredits: credits,
        maximumRunnerAccessSuccessProbability: QUARTER,
      });
      expect(assessment).toMatchObject({
        knowledge: "known",
        runnerAccessSuccessProbability: {
          numerator: credits >= 3 ? 1 : 0,
          denominator: 1,
        },
      });
    },
  );
  it("keeps an unknown ICE path unknown", () => {
    const assessment = assessCorpScoreProtection({
      serverIce: [{ instanceId: "unknown", known: false, rezzed: true }],
      runnerRig: [runnerProgram("boon", 214)],
      runnerCredits: 20,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });
    expect(assessment.knowledge).toBe("unknown");
  });
  it("does not require a future random roll for an irrelevant publicly prepared breaker", () => {
    const staged = {
      ...runnerProgram("boon", 214),
      memoryCost: 1,
      counters: { shell: 1 },
    };
    const assessment = assessCorpScoreProtection({
      serverIce: [ice("wall", 491)],
      runnerRig: [shellTraders()],
      runnerSetAside: [staged],
      runnerMemoryUsed: 0,
      runnerMemoryLimit: 4,
      runnerCredits: 3,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });
    expect(assessment).toMatchObject({
      knowledge: "known",
      protectsScore: true,
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
  });
});

it("shares the irrelevant-strength proof with a single-subroutine certificate", () => {
  const wall = ice("wall", 491);
  wall.effectiveRunQuote = effectiveQuote(wall);
  const boon = runnerProgram("boon", 214);
  expect(
    corpVisibleSingleSubroutineIsUnbreakable({
      ice: wall,
      runnerRig: [boon],
      runnerCredits: 50,
    }),
  ).toBe(true);
  expect(
    corpVisibleSingleSubroutineIsUnbreakable({
      ice: wall,
      runnerRig: [boon, runnerProgram("dwarf", 233)],
      runnerCredits: 1,
    }),
  ).toBe(false);
});
