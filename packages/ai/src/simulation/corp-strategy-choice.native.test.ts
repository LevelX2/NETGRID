import { describe, expect, it } from "vitest";
import { evaluateDeterministicCorpStrategy } from "../simulation";
import { deck, seed, run } from "./corp-strategy-choice.test-support";

describe("Corp strategic offer comparison before commitment", () => {
  it(
    "reconsiders a soft money continuation and checks the exact installation after the first command",
    { timeout: 120000 },
    () => {
      const initial = "584927bb3a5882735384f02fa87d1f61";
      const decks = {
        corp: deck("standard_corp_trq10_a3_2"),
        runner: deck("standard_runner_trq25_p2r_1"),
      };
      const experiment = {
        mode: "evaluate",
        scope: "portfolio",
        positionPlanning: true,
        evaluate: evaluateDeterministicCorpStrategy,
      } as const;
      const watch = run(
        { ...experiment, continuation: "observe" },
        initial,
        decks,
        79,
      );
      const bind = run(
        { ...experiment, continuation: "bind" },
        initial,
        decks,
        79,
      );
      // Match the exact task across both runs even when earlier turns take
      // a different number of actions.
      const installs = watch.batch.positionReviews!.filter(
        (r) =>
          r.offset === 1 &&
          r.goal === "economy" &&
          r.type === "install_card" &&
          r.target === "new_remote",
      );
      expect(installs).toHaveLength(1);
      const before = installs[0]!;
      const changed = bind.batch.positionReviews!.find(
        (r) => r.origin === before.origin && r.offset === before.offset,
      )!;
      expect(before).toMatchObject({
        reason: "protected",
        matched: false,
        reopened: false,
        selected: null,
        type: "install_card",
      });
      expect(changed).toMatchObject({
        reason: "continued",
        index: before.index,
        goal: before.goal,
        reopened: true,
        matched: true,
        type: "install_card",
        source: before.source,
        target: before.target,
      });
      expect(changed.offered).toBe(changed.selected);
      expect(changed.selected).toEqual(expect.any(Number));
      // Equal value may have a different index in a fresh comparison.
      // The confirmed continued step, not the tie-breaking slot, is the contract.
      expect(changed.advantage).toBe(0);
      const watched = watch.game.actionSequence[changed.index]!;
      const bound = bind.game.actionSequence[changed.index]!;
      expect(watched.actionType).toBe("gain_credit");
      expect(bound).toMatchObject({
        actionType: "install_card",
        corpNewRemoteCreated: true,
        installPlacement: "ice",
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const confirmed = bind.batch.study.agendaWindows.find(
        (w) => w.actionIndex === changed.index,
      )!;
      expect(confirmed).toMatchObject({
        actionType: "install_card",
        stateVersion: bound.stateVersionBefore,
        stateHashAfter: bound.stateHashAfter,
        selection: "direct",
      });
      const hashes = (g: typeof bind) =>
        g.game.actionSequence.map((s) => s.stateHashAfter);
      expect(hashes(watch).slice(0, changed.index)).toEqual(
        hashes(bind).slice(0, changed.index),
      );
      expect(hashes(watch)[changed.index]).not.toBe(
        hashes(bind)[changed.index],
      );
    },
  );
  it(
    "keeps all reviews out of the evaluator and values the use of credits on the selected path",
    { timeout: 90000 },
    () => {
      const result = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          positionPlanning: true,
          purposeCredits: true,
          continuation: "bind",
          evaluate: (x) => {
            expect(
              JSON.stringify(x.alternatives.map((t) => t.outlook)),
            ).not.toMatch(/actionId|instanceId|origin|source|target|matches/);
            return evaluateDeterministicCorpStrategy(x);
          },
        },
        "5be93db97762fa1751f60ee6ad87f688",
        {
          corp: deck("standard_corp_neon_escrow"),
          runner: deck("standard_runner_trq25_p2r_1"),
        },
        64,
      );
      expect(
        result.choices.some((c) =>
          c.options.some((o) => o.outlook?.income?.kind === "surplus"),
        ),
      ).toBe(true);
      expect(
        result.batch.positionReviews?.some((r) => r.reason === "incomplete"),
      ).toBe(true);
    },
  );
  it(
    "prices the native wait even when no current risk payload is attached",
    { timeout: 90000 },
    () => {
      const probe = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          positionPlanning: true,
          evaluate: (x) => x.alternatives.map(() => 0),
        },
        "f0cb3fcae4111531594ca366ae0a5422",
        {
          corp: deck("standard_corp_universal_fast_advance"),
          runner: deck(
            "standard_classic_runner_prep_economy_pressure_2026_07_01",
          ),
        },
        80,
      );
      expect(
        probe.choices.some((c) =>
          c.options.some((o) => o.outlook?.before.window === "measured"),
        ),
      ).toBe(true);
    },
  );
  it(
    "reopens a financed operation with native costs and leaves neutral commands unchanged",
    { timeout: 120000 },
    () => {
      const initial = "954ee87c80a0f6f9531f43a9f8692292";
      const decks = {
        corp: deck("standard_corp_syds_ice_pfandhaus_2026_07_09"),
        runner: deck("standard_runner_rnd_interface_dig"),
      };
      const original = run(undefined, initial, decks, 40);
      const traced = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          positionPlanning: true,
          evaluate(x) {
            const o = x.alternatives.map((t) => t.outlook!);
            expect(o.reduce((n, t) => n + t.nodes, 0)).toBeLessThanOrEqual(24);
            expect(o.every((t) => t.steps.length <= 4)).toBe(true);
            expect(JSON.stringify(o)).not.toMatch(
              /actionId|instanceId|definitionId|serverId|randomCounter|matchId/,
            );
            const scores = evaluateDeterministicCorpStrategy(x);
            expect(
              evaluateDeterministicCorpStrategy({
                ...x,
                alternatives: [...x.alternatives].reverse(),
              }),
            ).toEqual([...scores].reverse());
            return scores.map(() => 0);
          },
        },
        initial,
        decks,
        40,
      );
      expect(traced.game.actionSequence.map((s) => s.stateHashAfter)).toEqual(
        original.game.actionSequence.map((s) => s.stateHashAfter),
      );
      const o = traced.choices
        .find((c) => c.index === 36)!
        .options.find((x) => x.investment === "prepare_operation")!.outlook!;
      expect(o.before.cash).toBe(4);
      expect(o.steps[0]).toMatchObject({ type: "gain_credit", cashAfter: 5 });
      const financed = o.unlocked.find(
        (line) => line.length === 2 && line[1]?.type === "play_operation",
      );
      expect(financed?.[1]).toMatchObject({
        type: "play_operation",
        credits: 5,
        clicks: 1,
        financed: true,
      });
      expect(financed?.[1]?.cashAfter).toBe(9);
    },
  );
  it(
    "offers a conditional sale separately from ordinary income and binds only the installation",
    { timeout: 90000 },
    () => {
      const seed = "3b082cab8824cd950f25e7b140312270";
      const decks = {
        corp: deck("standard_corp_syds_ice_pfandhaus_2026_07_09"),
        runner: deck("standard_runner_rnd_interface_dig"),
      };
      const original = run(undefined, seed, decks, 96);
      const neutral = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          evaluate(x) {
            return x.alternatives.map(() => 0);
          },
        },
        seed,
        decks,
        96,
      );
      // The diagnostic proposal counts grow, but every executed state is unchanged.
      expect(neutral.game.actionSequence.map((s) => s.stateHashAfter)).toEqual(
        original.game.actionSequence.map((s) => s.stateHashAfter),
      );
      const offer = neutral.choices.find((c) => c.index === 94)!;
      const slot = offer.options.findIndex((o) => !!o.liquidation);
      expect(slot).toBeGreaterThanOrEqual(0);
      expect(offer.options[slot]).toMatchObject({
        role: "economy",
        investment: "install_card",
        funding: null,
        campaign: { projectedNetCredits: 0 },
        liquidation: {
          eligibleLayers: 2,
          saleClicks: 1,
          conditionalCredits: 4,
          currentProtection: "preserved",
          protectedSales: 1,
          projectedSales: 2,
        },
        abilities: { prepared: ["ice_sale"], live: [] },
      });
      expect(offer.options[slot]!.forecast.steps).toHaveLength(1);
      expect(offer.options[slot]!.forecast.remainingCredits.minimum).toBe(8);
      expect(offer.reference).not.toBe(slot);
      const changed = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          actionIndex: 94,
          evaluate(x) {
            expect(x.portfolio).toBe(true);
            expect(JSON.stringify(x.alternatives)).not.toMatch(
              /instanceId|definitionId|Syd Meyer/,
            );
            return x.alternatives.map((o) => Number(!!o.liquidation));
          },
        },
        seed,
        decks,
        96,
      );
      const actual = changed.choices.find((c) => c.index === 94)!;
      expect(actual.selected).toBe(slot);
      const bound = actual.bindings[slot]!;
      expect(
        changed.batch.study.agendaWindows.find((w) => w.actionIndex === 94),
      ).toMatchObject({
        actionId: bound.action,
        actionType: "install_card",
        resolution: {
          kind: "plan",
          candidateId: bound.candidate,
          planId: bound.plan,
          stateVersion: actual.version,
        },
      });
      expect(
        changed.game.actionSequence.slice(0, 94).map((s) => s.stateHashAfter),
      ).toEqual(
        original.game.actionSequence.slice(0, 94).map((s) => s.stateHashAfter),
      );
      expect(changed.choices.filter((c) => c.values)).toHaveLength(1);
    },
  );
});
