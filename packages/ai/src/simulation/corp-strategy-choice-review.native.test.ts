import { describe, expect, it } from "vitest";
import { explainInvestments } from "./corp-economy-routes";
import { explainIceRoutes } from "./corp-ice-routes";
import { creditUse } from "../plans/corp-credit-use";
import { discretionaryOpening } from "../plans/corp-opening-choice";
import { compareProtectionTasks } from "../plans/corp-protection-allocation";
import {
  evaluateDeterministicCorpStrategy,
  explainCorpDecisions,
  explainCreditVsProtectionDraw,
  type CorpStrategicInput,
  type CorpStrategyExperiment,
} from "../simulation";
import {
  deck,
  seed,
  run,
  followUp,
  receipts,
  measuredConfig,
} from "./corp-strategy-choice.test-support";

describe("Corp strategic offer review after the choice", () => {
  it.each([
    {
      seed: "389b443328681a498c6c4b8b871c2c08",
      corp: "standard_corp_mr96xg94",
      runner: "standard_runner_ice_destruction_runner",
      index: 137,
      reason: "opening_scope",
    },
    {
      seed: "b636218e7c29a72be2ed266b24674252",
      corp: "standard_corp_mr96xg94",
      runner: "standard_runner_ice_destruction_runner",
      index: 21,
      reason: "no_current_agenda",
    },
  ])(
    "labels the last click when the window is $reason",
    ({ seed, corp, runner, index, reason }) => {
      const { choices } = run(
        {
          mode: "evaluate",
          scope: "midgame",
          actionIndex: index,
          evaluate(x) {
            expect(x.context.position.clicks).toBe(1);
            return x.alternatives.map(() => 0);
          },
        },
        seed,
        { corp: deck(corp), runner: deck(runner) },
        index + 1,
        reason === "opening_scope" ? "openingScopeFunded" : undefined,
      );
      const one = choices.find((c) => c.index === index)!;
      expect(
        one.options.some(
          (o) =>
            o.investment === "install_card" &&
            o.runnerWindow &&
            !o.runnerWindow.known &&
            o.runnerWindow.reason === reason,
        ),
      ).toBe(true);
      expect(one.selected).toBe(one.reference);
    },
    180000,
  );
  it("prices the preparation click before repeated HQ accesses on the original last click", () => {
    const { batch, choices, game } = run(
      { mode: "observe", scope: "midgame", explainDecisions: true },
      "389b443328681a498c6c4b8b871c2c08",
      {
        corp: deck("standard_corp_mr96xg94"),
        runner: deck("standard_runner_ice_destruction_runner"),
      },
      137,
      "openingScope",
    );
    const explained = explainCorpDecisions(batch);
    const investments = (i: number) =>
      explained.find((w) => w.index === i)!.investments;
    const installed = investments(47).find((x) =>
      x.order?.heads.some((h) => h.executed),
    )!;
    const activated = investments(48).find((x) =>
      x.order?.heads.some((h) => h.executed),
    )!;
    expect(installed.check).toMatchObject({
      result: "campaign_admitted",
      phase: "install",
      site: "r1",
      payback: { projectedNetCredits: 5 },
    });
    expect(activated.check).toMatchObject({
      phase: "rez",
      source: installed.check.source,
      site: installed.check.site,
    });
    const rivals = investments(134);
    expect(
      rivals
        .filter((v) => v.order)
        .map((v) => v.check.site)
        .sort(),
    ).toEqual(["new_remote", "r2"]);
    expect(rivals.find((v) => v.check.site === "r1")).toMatchObject({
      check: { result: "campaign_site_funding_unproven" },
      order: null,
    });
    expect(
      rivals.flatMap((v) => v.order?.heads.map((h) => h.executed) ?? []),
    ).toEqual([false, false]);
    const receipt = batch.study.agendaWindows.find(
      (w) => w.actionIndex === 47,
    )!;
    for (const corrupt of [
      "site",
      "version",
      "balance",
      "price",
      "definition",
      "duplicate",
      "need",
    ]) {
      const copy = structuredClone(batch.windows.find((w) => w.index === 47)!);
      const rows = copy.domain!.resources.campaigns;
      const check = rows.find((x) => x.action === installed.check.action)!;
      if (corrupt === "site") check.site = "r2";
      if (corrupt === "version") check.version++;
      if (corrupt === "price") check.actionCost++;
      if (corrupt === "balance") check.setup!.remainingGeneral--;
      if (corrupt === "definition") check.definition++;
      if (corrupt === "duplicate") rows.push(check);
      if (corrupt === "need") check.need = "other";
      expect(() => explainInvestments(copy, receipt)).toThrow(
        corrupt === "need" ? "investment_offer" : "investment_binding",
      );
    }
    const defense = explained.find((w) => w.index === 135)!.defense!;
    const extra = defense.routes.find((r) =>
      r.orders.some((o) => o.specialized),
    )!;
    const other = extra.command.action;
    expect(extra.command.site).toBe("r1");
    expect(extra.orders).toMatchObject([
      {
        eligible: false,
        retained: false,
        materialized: false,
        specialized: true,
        heads: [{ priority: "P4", searched: true, recommended: false }],
      },
    ]);
    expect(defense.installation!.command.action).not.toBe(other);
    expect(defense.installation!.command.site).toBe(extra.command.site);
    const frame = batch.windows.find((w) => w.index === 135)!;
    const applied = batch.study.agendaWindows.find(
      (w) => w.actionIndex === 135,
    )!;
    for (const corrupt of ["route", "base", "parent", "submitted"]) {
      const copy = structuredClone(frame);
      const plan = copy.domain!.admission.plans.find((p) =>
        p.specialized.includes(other),
      )!;
      if (corrupt === "route") plan.specialized = [];
      if (corrupt === "base") plan.enumerated.push(other);
      if (corrupt === "parent") plan.parent = "other";
      if (corrupt === "submitted")
        copy.observation!.heads.find((h) => h.action === other)!.stage =
          "duplicate";
      expect(() => explainIceRoutes(copy, applied)).toThrow("ice_admission");
    }
    const window = explained.find((w) => w.index === 136)!;
    expect(window.clicks).toBe(1);
    expect(window.agendaExposure).toMatchObject({
      actions: 3,
      identifiedPoints: 2,
      agendas: [{ title: "Marine Arcology", points: 2 }],
      rd: true,
      open: false,
      terminal: false,
    });
    const {
      windowPairs: pairs,
      windowChecks,
      safekeeping,
    } = window.observation;
    expect(pairs).toHaveLength(5);
    expect(windowChecks).toMatchObject([
      { purpose: "score", pair: 0, projectedSite: "r3", reserve: 3 },
      { purpose: "score", pair: 1, projectedSite: "r1", reserve: 3 },
      { purpose: "score", pair: 2, projectedSite: "r2", reserve: 3 },
      { purpose: "safekeeping", pair: 3, projectedSite: "r1", reserve: 0 },
      { purpose: "safekeeping", pair: 4, projectedSite: "r2", reserve: 0 },
    ]);
    expect(safekeeping).toMatchObject(
      [1, 2].map((j) => ({
        action: pairs[j]!.action,
        outcome: "risk",
        reason: "increases_access_exposure",
      })),
    );
    for (const [j, pair] of pairs.entries()) {
      const check = windowChecks[j]!;
      expect(check).toMatchObject({
        action: pair.action,
        reserve: pair.reserve,
      });
      expect(pair.install).toMatchObject({
        access: { agendas: [{ site: check.projectedSite }] },
      });
      expect(pair.wait).toMatchObject({
        knowledge: "known",
        maximum: 3,
        exposure: 1.5,
        access: {
          exposure: {
            preparationClicks: 1,
            steps: Array(3).fill({
              entry: "hq",
              target: "hq",
              exposureGain: 0.5,
            }),
          },
        },
      });
      expect(pair.install).toMatchObject({
        knowledge: "known",
        maximum: 3,
        exposure: 2,
      });
    }
    expect(choices.find((c) => c.index === 136)?.block).toBe("single_purpose");
    expect(game.actionSequence[136]!.actionType).toBe("gain_credit");
  }, 180000);
  it("keeps the planner's central target when comparing tasks", () => {
    const start = "361c206a7c4ce8774ff41d4e58cffe92";
    const decks = {
      corp: deck("standard_corp_trq25_p3r_1"),
      runner: deck("standard_runner_ice_destruction_runner"),
    };
    const base = run({ mode: "observe" }, start, decks, 24);
    const tasks = run(
      {
        mode: "evaluate",
        scope: "tasks",
        evaluate(x) {
          const roles = x.alternatives.map((o) => o.role);
          expect(new Set(roles).size).toBe(roles.length);
          return roles.map(() => 0);
        },
      },
      start,
      decks,
      24,
    );
    const one = tasks.choices.find((c) => c.index === 19)!;
    expect(one.rejected.some((r) => r.reason === "same_task")).toBe(true);
    expect(one.options[one.reference]!.site).toBe("hq");
    expect(one.bindings[one.reference]).toEqual(
      base.choices.find((c) => c.index === 19)!.bindings[
        base.choices.find((c) => c.index === 19)!.reference
      ],
    );
    expect(tasks.game.actionSequence).toEqual(base.game.actionSequence);
  }, 120000);
  it("retains both funded placements but never opens the protected central priority", () => {
    const { batch, choices } = run(
      { mode: "observe", scope: "tasks" },
      "1a6a5e78c6da77bdaedcf1d309986d83",
      {
        corp: deck("standard_corp_ivory_bastion"),
        runner: deck("standard_runner_bit_denial_lock"),
      },
      5,
    );
    const conflict = batch.windows.find((w) => w.index === 3)!.domain!.band
      .decision!;
    const { tasks, offers } = conflict;
    expect(tasks.score.placement!.ice).toBe(tasks.defense.placements[0]!.ice);
    expect(tasks.defense.placements[0]!.fort).toBe("hq");
    expect(tasks.score.deadline).toMatchObject({
      advancesNeeded: 4,
      advancesNow: 1,
      advancesNext: 3,
    });
    expect(offers.score.layer).toMatchObject({
      rezCredits: 1,
      reserveCredits: 4,
    });
    expect(
      compareProtectionTasks(conflict, offers, () => {
        throw Error("priority");
      }),
    ).toEqual({ kind: "score", reason: "funded_opening" });
    const ordinary = { ...conflict, defense: "P5" as const, opening: false };
    expect(
      compareProtectionTasks(ordinary, offers, (x) => {
        expect(x.defense).toHaveLength(1);
        expect(JSON.stringify(x)).not.toContain(tasks.score.placement!.ice);
        return { central: 1, score: 0 };
      }).kind,
    ).toBe("generic");
    expect(
      choices
        .find((c) => c.index === 3)!
        .options.map((o) => o.role)
        .sort(),
    ).toEqual(["economy", "score"]);
  }, 120000);
  it("compares the two funded opening sites once before Defense commits the same ICE", () => {
    const start = "6d006e6ab32154dbca34bcc60d1f1530";
    const decks = {
      corp: deck("standard_corp_ivory_bastion"),
      runner: deck("standard_runner_bit_denial_lock"),
    };
    const base = run({ mode: "observe", scope: "tasks" }, start, decks, 4);
    const frame = base.batch.windows.at(-1)!;
    const d = frame.domain!.band.decision!;
    expect(d.reason).toBe("funded_opening");
    const { input, binding } = frame.allocationRequests.find(
      (q) =>
        q.binding.centralAction === d.actions[0] &&
        q.binding.scoreAction === d.scoreAction &&
        q.binding.project === d.project &&
        q.binding.need === d.need,
    )!;
    expect(discretionaryOpening(input)).toBe(true);
    for (const z of [
      { threat: "acute" as const },
      { threat: "terminal" as const },
      { successfulTurns: 1 },
      { multiaccess: true },
      { recentRunsOrAccesses: 1 },
      { accessAfter: { numerator: 1, denominator: 2 } },
    ])
      expect(
        discretionaryOpening({ ...input, central: { ...input.central, ...z } }),
      ).toBe(false);
    for (const w of [
      { timing: null },
      { closeout: true },
      { reserveCredits: input.score.creditsLeft + 1 },
      { scoreCredits: input.score.creditsLeft + 1 },
      { timing: { ...input.score.timing!, guaranteedNext: 0 } },
    ])
      expect(
        discretionaryOpening({ ...input, score: { ...input.score, ...w } }),
      ).toBe(false);
    const compare = (central: number) => {
      const calls: unknown[] = [];
      const trial = run(
        {
          mode: "opening",
          scope: "tasks",
          actionIndex: frame.index,
          evaluateOpening(pair) {
            calls.push(pair);
            return { central, score: 0 };
          },
        },
        start,
        decks,
        4,
      );
      expect(calls).toEqual([input]);
      return trial;
    };
    expect(compare(0).game.actionSequence).toEqual(base.game.actionSequence);
    const other = compare(1);
    expect(other.game.actionSequence.slice(0, frame.index)).toEqual(
      base.game.actionSequence.slice(0, frame.index),
    );
    const alt = other.batch.windows.at(-1)!.domain!.band.decision!;
    expect(alt.tasks).toEqual(d.tasks);
    expect(alt).toMatchObject({
      kind: "generic",
      reason: "opening_choice",
      taskValues: { central: 1, score: 0 },
    });
    expect(alt.tasks.defense.placements).toContainEqual(
      expect.objectContaining({
        action: binding.centralAction,
        ice: binding.ice,
        fort: input.central.fort,
      }),
    );
    expect(alt.tasks.score.placement).toMatchObject({
      ice: binding.ice,
      fort: "new_remote",
    });
    const step = other.batch.study.agendaWindows.at(-1)!;
    const chosen = other.choices.at(-1)!;
    expect(chosen.options[chosen.selected]?.provider).toBe("defense");
    expect(step).toMatchObject({
      actionType: "install_card",
      actionId: binding.centralAction,
      resolution: {
        kind: "plan",
        stateVersion: binding.version,
        planId: chosen.bindings[chosen.selected]!.plan,
        candidateId: chosen.bindings[chosen.selected]!.candidate,
      },
    });
    expect(() => compare(Number.NaN)).toThrow("corp_allocation:invalid_values");
    expect(() =>
      run(
        {
          mode: "opening",
          scope: "tasks",
          actionIndex: 4,
          evaluateOpening() {
            throw Error("forbidden");
          },
        },
        "651a3e238dbb82872e4a40327a036e02",
        decks,
        5,
      ),
    ).toThrow("corp_protection:unavailable_task");
  }, 120000);
  it("binds the competing ordinary protection task once through Defense", () => {
    expect(() =>
      run(
        {
          mode: "protection",
          scope: "tasks",
          actionIndex: 3,
          evaluateProtection() {
            throw Error("forbidden");
          },
        },
        "1a6a5e78c6da77bdaedcf1d309986d83",
        {
          corp: deck("standard_corp_ivory_bastion"),
          runner: deck("standard_runner_bit_denial_lock"),
        },
        5,
      ),
    ).toThrow("corp_protection:unavailable_task");
    const initial = "741b94cf8371a8e40381106bbe6bb3ee";
    const decks = {
      corp: deck("standard_corp_ivory_bastion"),
      runner: deck("standard_runner_rnd_interface_dig"),
    };
    const baseline = run(
      { mode: "observe", scope: "tasks" },
      initial,
      decks,
      14,
    );
    expect(() =>
      run(
        {
          mode: "protection",
          scope: "tasks",
          actionIndex: 14,
          evaluateProtection() {
            throw Error("active_commitment");
          },
        },
        initial,
        decks,
        15,
      ),
    ).toThrow("corp_protection:unavailable_task");
    const calls: unknown[] = [];
    const other = run(
      {
        mode: "protection",
        scope: "tasks",
        actionIndex: 13,
        evaluateProtection(offers) {
          calls.push(offers);
          return { central: 1, score: 0 };
        },
      },
      initial,
      decks,
      14,
    );
    expect(other.game.actionSequence.slice(0, 13)).toEqual(
      baseline.game.actionSequence.slice(0, 13),
    );
    const a = baseline.batch.windows.at(-1)!.domain!.band.decision!;
    const b = other.batch.windows.at(-1)!.domain!.band.decision!;
    expect(calls).toEqual([a.offers]);
    expect(b.tasks).toEqual(a.tasks);
    expect(a.kind).toBe("score");
    expect(b.kind).toBe("generic");
    const step = other.batch.study.agendaWindows.at(-1)!;
    expect(b.actions).toContain(step.actionId);
    expect(baseline.batch.study.agendaWindows.at(-1)).toMatchObject({
      actionId: a.scoreAction,
      actionType: "draw_card",
    });
    expect(step.actionType).toBe("install_card");
    expect(b.centralTarget).toBe("hq");
    expect(step.resolution).toMatchObject({
      kind: "plan",
      replan: "turn_changed",
      stateVersion: b.version,
    });
  }, 120000);
  it("switches the actual installation with public central pressure and keeps the reference prefix", () => {
    const start = "361c206a7c4ce8774ff41d4e58cffe92";
    const decks = {
      corp: deck("standard_corp_trq25_p3r_1"),
      runner: deck("standard_runner_ice_destruction_runner"),
    };
    const base = run({ mode: "observe" }, start, decks, 24);
    const calls: CorpStrategicInput[] = [];
    const result = run(
      {
        mode: "evaluate",
        evaluate(x) {
          calls.push(x);
          return evaluateDeterministicCorpStrategy(x);
        },
      },
      start,
      decks,
      24,
    );
    const choice = result.choices.find((c) => c.index === 19)!;
    const binding = choice.bindings[choice.selected]!;
    expect(result.game.actionSequence.slice(0, 19)).toEqual(
      base.game.actionSequence.slice(0, 19),
    );
    expect(choice.options[choice.reference]!.site).toBe("hq");
    expect(choice.options[choice.selected]!.site).toBe("rd");
    expect(binding.action).not.toBe(choice.bindings[choice.reference]!.action);
    expect(
      result.batch.study.agendaWindows.find((w) => w.actionIndex === 19),
    ).toMatchObject({
      actionId: binding.action,
      actionType: "install_card",
      resolution: {
        kind: "plan",
        candidateId: binding.candidate,
        planId: binding.plan,
        stateVersion: choice.version,
      },
    });
    const x = calls.find((item) =>
      item.alternatives.some((o) => o.role === "hand"),
    )!;
    expect(evaluateDeterministicCorpStrategy(x)).toEqual(choice.values);
    const inverse = {
      ...x,
      context: {
        ...x.context,
        position: { ...x.context.position, hqPressure: 1, rdPressure: 0 },
      },
    };
    const values = evaluateDeterministicCorpStrategy(inverse);
    expect(values[choice.reference]).toBeGreaterThan(values[choice.selected]!);
  }, 120000);
  it("hands the selected score protection to the actual executor before the next free choice", () => {
    const { batch, choices } = run({
      mode: "evaluate",
      actionIndex: 3,
      evaluate: (x) =>
        x.alternatives.map(
          (o) => +(o.role === "score" && o.provider === "defense"),
        ),
    });
    const first = choices[0]!,
      binding = first.bindings[first.selected]!,
      applied = batch.study.agendaWindows[0]!;
    expect(first.selected).not.toBe(first.reference);
    expect(binding.action).not.toBe(first.bindings[first.reference]!.action);
    expect(applied.actionType).toBe("install_card");
    expect(applied.actionId).toBe(binding.action);
    expect(applied.resolution).toMatchObject({
      kind: "plan",
      candidateId: binding.candidate,
      planId: binding.plan,
      stateVersion: first.version,
    });
    expect(binding.need).not.toBeNull();
    expect(choices.filter((x) => x.values)).toHaveLength(1);
    expect(choices[1]!.version).toBeGreaterThan(first.version);
  });
  it("waits for internal continuation even if the full search was necessary", () => {
    const { choices, batch } = run(
      { mode: "evaluate", evaluate: (x) => x.alternatives.map(() => 0) },
      "860bba3f4e289bfc83bcb73f03720453",
      {
        corp: deck("standard_corp_ivory_bastion"),
        runner: deck("standard_runner_bit_denial_lock"),
      },
    );
    expect(
      batch.study.agendaWindows.find((w) => w.actionIndex === 5)?.resolution,
    ).toMatchObject({ kind: "plan", continuation: true });
    expect(choices.find((w) => w.index === 5)).toMatchObject({
      block: "retained",
      values: null,
    });
  });
  it(
    "rechecks the requested second HQ layer in Defense and compares both funded orders",
    { timeout: 120000 },
    () => {
      const seed = "e86e2696c85ed065117e3ef82ff5570e";
      const decks = {
        corp: deck("standard_corp_ivory_bastion"),
        runner: deck("standard_runner_bit_denial_lock"),
      };
      const experiment = {
        mode: "evaluate",
        scope: "portfolio",
        positionPlanning: true,
        continuation: "bind",
        purposeCredits: true,
        evaluate: evaluateDeterministicCorpStrategy,
      } as const;
      const original = run(experiment, seed, decks, 21);
      const missing = original.batch.positionReviews!.find(
        (r) =>
          r.reason === "not_offered" &&
          r.type === "install_card" &&
          r.target === "hq",
      )!;
      expect(missing).toMatchObject({ matched: false, cost: 1 });
      const revised = run(
        { ...experiment, followUpOffers: true },
        seed,
        decks,
        21,
      );
      const reviewed = revised.batch.positionReviews!.find(
        (r) => r.index === missing.index,
      )!;
      expect(reviewed).toMatchObject({
        source: missing.source,
        target: missing.target,
        matched: true,
        installation: { stage: "offered", provider: "defense" },
      });
      expect(revised.game.actionSequence.slice(0, missing.index)).toEqual(
        original.game.actionSequence.slice(0, missing.index),
      );
      const choice = revised.choices.find((c) => c.index === reviewed.index)!;
      const binding = choice.bindings[choice.selected]!;
      expect(binding.action).toBe(reviewed.installation!.action);
      expect(choice.options[choice.selected]!.provider).toBe("defense");
      expect(
        revised.batch.study.agendaWindows.find(
          (w) => w.actionIndex === reviewed.index,
        )?.resolution,
      ).toMatchObject({
        kind: "plan",
        actionId: binding.action,
        planId: binding.plan,
        candidateId: binding.candidate,
        stateVersion: choice.version,
      });
      const tied = run(
        { ...experiment, followUpOffers: true, resolveTies: true },
        seed,
        decks,
        21,
      );
      const change = tied.batch.positionReviews!.find(
        (r) => r.reason === "safer_tie" && r.target === "hq",
      )!;
      expect(change).toMatchObject({ matched: false, advantage: 0 });
      const comparison = tied.choices.find((c) => c.index === change.index)!;
      const chosen = comparison.options[comparison.selected]!,
        requested = comparison.options[change.offered!]!;
      expect(chosen.site).toBe(requested.site);
      expect(chosen.protection!.access).toEqual(requested.protection!.access);
      expect(chosen.protection!.rez).toBeLessThan(requested.protection!.rez);
    },
  );

  it(
    "does not forecast a second new remote after the first fort was built",
    { timeout: 120000 },
    () => {
      const initial = "1b06e82190c5d6523990756e8707fbd3";
      const decks = {
        corp: deck("standard_corp_chrome_rush_bureau"),
        runner: deck("standard_runner_ice_destruction_runner"),
      };
      const previous = run(followUp, initial, decks, 47, "firstFort");
      const revised = run(
        { ...followUp, followUpOffers: true },
        initial,
        decks,
        47,
        "firstFort",
      );
      const request = previous.batch.positionReviews!.find(
        (r) => r.index === 46,
      )!;
      expect(request).toMatchObject({
        goal: "remote",
        reason: "not_offered",
        type: "install_card",
        target: "new_remote",
      });
      const before = previous.choices.find((c) => c.index === request.origin)!;
      const after = revised.choices.find((c) => c.index === request.origin)!;
      expect(before.bindings[before.selected]!.site).toBe("new_remote");
      expect(revised.game.actionSequence.slice(0, request.origin)).toEqual(
        previous.game.actionSequence.slice(0, request.origin),
      );
      const first = after.bindings.findIndex(
        (b) => b.action === before.bindings[before.selected]!.action,
      );
      expect(first).toBeGreaterThanOrEqual(0);
      expect(after.options[first]!.outlook!.steps[1]?.type).not.toBe(
        "install_card",
      );
      expect(
        revised.batch.positionReviews!.some(
          (r) =>
            r.index === request.index &&
            r.source === request.source &&
            r.target === request.target,
        ),
      ).toBe(false);
    },
  );

  it(
    "retains the physical agenda requested after funding even with equivalent strategic features",
    { timeout: 120000 },
    () => {
      const revised = run(
        { ...followUp, followUpOffers: true },
        "e9fbe9f400f948262722ce1708a7ed36",
        {
          corp: deck("standard_corp_dr_dreffs_letzte_visite"),
          runner: deck("standard_runner_trq19_a2_1"),
        },
        90,
      );
      const checked = revised.batch.positionReviews!.find(
        (r) => r.index === 89,
      )!;
      expect(checked).toMatchObject({
        goal: "economy",
        matched: true,
        installation: { provider: "score", stage: "offered" },
      });
      const choice = revised.choices.find((c) => c.index === checked.index)!;
      const plans = choice.bindings.filter(
        (b, i) =>
          b.site === checked.target && choice.options[i]!.provider === "score",
      );
      expect(new Set(plans.map((b) => b.action)).size).toBeGreaterThan(1);
      expect(choice.bindings[choice.selected]!.action).toBe(
        checked.installation!.action,
      );
    },
  );

  it(
    "explains the private comparison without changing inputs, selection, execution or replay",
    { timeout: 120000 },
    () => {
      const config = {
        ...receipts,
        earlyDefense: true,
        defenseVariants: true,
        planReview: true,
        goalPressure: true,
      } as const;
      const decks = {
        corp: deck("standard_corp_chrome_rush_bureau"),
        runner: deck("standard_runner_ice_destruction_runner"),
      };
      const seed = "287f9f4687a0b3be5a4e734337bc889c";
      function sample(explain: boolean) {
        const inputs: CorpStrategicInput[] = [];
        const result = run(
          {
            ...config,
            ...(explain ? { explainDecisions: true as const } : {}),
            evaluate(input) {
              inputs.push(input);
              return evaluateDeterministicCorpStrategy(input);
            },
          },
          seed,
          decks,
          48,
          "hqFirst",
        );
        return { ...result, inputs };
      }
      const control = sample(false),
        traced = sample(true);
      expect(control.batch.windows.every((w) => !("observation" in w))).toBe(
        true,
      );
      expect(() => explainCorpDecisions(control.batch)).toThrow(
        "missing_or_stale_observation",
      );
      expect(traced.inputs).toEqual(control.inputs);
      expect(traced.choices).toEqual(control.choices);
      expect(traced.batch.study.agendaWindows).toEqual(
        control.batch.study.agendaWindows,
      );
      expect(traced.game.finalStateHash).toBe(control.game.finalStateHash);
      const windows = explainCorpDecisions(traced.batch);
      expect(windows.length).toBe(traced.batch.study.agendaWindows.length);
      expect(
        windows.some((w) => w.decision?.block && !w.decision.evaluated),
      ).toBe(true);
      expect(
        windows.some((w) =>
          w.decision?.options.some((o) => o.binding.additionalDefense),
        ),
      ).toBe(true);
      expect(windows.some((w) => w.observation.previews.length)).toBe(true);
      const forecast = windows.flatMap((w) =>
        w.observation.previews.flatMap((p) => p.position?.agendaWindow ?? []),
      );
      expect(forecast.length).toBeGreaterThan(0);
      for (const result of forecast) {
        expect(result.version).toBeGreaterThan(result.from);
        for (const site of result.sites) {
          expect(site.firstMarker).toBe(
            site.markers > 0 &&
              (site.prior === null || site.prior.markers === 0),
          );
          if (result.unresolved !== null) expect(site.access).toBeNull();
        }
      }
      const bound = forecast[0]!;
      bound.from++;
      expect(() => explainCorpDecisions(traced.batch)).toThrow(
        "corp_explanation:agenda_site_binding",
      );
      bound.from--;
      const owner = traced.batch.windows.find((w) =>
        w.planOffers?.trace.some((t) => t.stage === "score_discovery"),
      )!;
      const claim = owner.planOffers!.trace.find(
        (t) => t.stage === "score_discovery",
      )!;
      const origin = claim.scoreOrigin!;
      expect(origin).toBeGreaterThanOrEqual(0);
      claim.scoreOrigin = owner.domain!.discovered.length;
      expect(() => explainCorpDecisions(traced.batch)).toThrow(
        "corp_explanation:score_origin",
      );
      claim.scoreOrigin = origin;
      const at29 = windows.find((w) => w.index === 29)!;
      expect(at29.agendaExposure).toMatchObject({
        actions: 1,
        identifiedPoints: 2,
        agendas: [{ title: "Corporate Downsizing", points: 2 }],
        rd: false,
        open: false,
        terminal: false,
      });
      const pair = at29.observation.windowPairs[0]!;
      expect(pair).toMatchObject({
        version: 29,
        reserve: 3,
        wait: {
          knowledge: "known",
          maximum: 2,
          rez: 2,
          access: {
            maximum: {
              preparationClicks: 0,
              steps: [
                { entry: "archives", target: "hq", depth: 1, maximumGain: 2 },
              ],
            },
            agendas: [{ site: "hq", points: 2 }],
          },
        },
        install: {
          knowledge: "known",
          maximum: 2,
          rez: 0,
          access: {
            maximum: { steps: [{ entry: "r1", target: "r1", maximumGain: 2 }] },
            agendas: [{ site: "r1", points: 2 }],
          },
        },
      });
      pair.version++;
      expect(() => explainCorpDecisions(traced.batch)).toThrow(
        "corp_explanation:agenda_window_binding",
      );
      pair.version--;
      expect(
        windows.some((w) => w.decision?.options.some((o) => o.contributions)),
      ).toBe(true);
      expect(windows.some((w) => w.decision?.linear?.basic.rows)).toBe(true);
      expect(windows.some((w) => w.decision?.linear?.search)).toBe(true);
      for (const w of windows) {
        const d = w.decision;
        if (!d) continue;
        expect(d.origins).toHaveLength(10);
        if (!d.evaluated) expect(d.linear).toBeNull();
        const draft = d.linear?.basic;
        if (draft?.rows) {
          expect(d.open).toEqual([]);
          const search = d.linear!.search!;
          expect(search.groups).toHaveLength(d.options.length);
          for (const group of search.groups) {
            const recorded = group.entries.find(
              (r) => r.index === group.retained,
            )!;
            expect(recorded.value).toBe(draft.rows[group.option]!.total);
            expect(group.highest).toBe(
              Math.max(...group.entries.map((r) => r.value)),
            );
            expect(group.first).toBe(group.leaders[0]);
            expect(group.gain).toBeGreaterThanOrEqual(0);
            for (const index of group.open)
              expect(
                w.observation.previews[index]!.position?.after.attack,
              ).toBeNull();
          }
          expect(draft.rows).toHaveLength(d.options.length);
          for (const row of draft.rows) {
            const option = d.options[row.index]!;
            expect(option.after!.window).toBe("measured");
            const before = draft.origin ? option.before!.free : 0;
            expect(row.components.liquidity).toBe(
              Math.min(2, option.after!.free) - Math.min(2, before),
            );
            expect(
              Object.values(row.components).reduce((a, b) => a + b, 0),
            ).toBe(row.total);
          }
        }
        for (const p of w.observation.previews) {
          expect(p.followUps.length).toEqual(p.path.length - 1);
          expect(d.options[p.option]).toBeDefined();
          if (p.value === null) expect(p.position).toBeUndefined();
          else
            expect(
              Object.values(p.position!.contributions).reduce(
                (a, b) => a + b,
                0,
              ),
            ).toBe(p.value);
        }
        expect(w.candidates.some((c) => c.outcome === "not_observed")).toBe(
          false,
        );
        if (d.evaluated)
          expect(d.options[d.selected]!.binding.action).toBe(
            w.execution.action,
          );
        for (const o of d.options) {
          if (d.evaluated) expect(o.adjustment).toBe(0);
          if (d.open.length || !d.evaluated) expect(o.contributions).toBeNull();
          if (o.contributions)
            expect(
              Object.values(o.contributions).reduce((a, b) => a + b, 0),
            ).toEqual(o.value);
        }
      }
      const bad = windows
        .flatMap((w) => w.observation.previews)
        .find((p) => p.position)!;
      const original = bad.value!;
      bad.value = original + 1;
      expect(() => explainCorpDecisions(traced.batch)).toThrow(
        "corp_explanation:preview_binding",
      );
      bad.value = original;
      const version = traced.batch.windows[0]!.observation!;
      version.version++;
      expect(() => explainCorpDecisions(traced.batch)).toThrow(
        "stale_observation",
      );
    },
  );
  it(
    "compares two HQ funding recipients and liquidity, then executes exactly one basic credit",
    { timeout: 120000 },
    () => {
      const initial = "1b06e82190c5d6523990756e8707fbd3";
      const index = 32;
      const decks = {
        corp: deck("standard_corp_chrome_rush_bureau"),
        runner: deck("standard_runner_ice_destruction_runner"),
      };
      const config = {
        ...receipts,
        earlyDefense: true,
        defenseVariants: true,
        planReview: true,
        goalPressure: true,
        explainDecisions: true,
      } as const;
      const expanded = { ...config, fundingPurposes: true } as const;
      const baseline = run(config, initial, decks, index + 2, "hqFirst");
      const trial = run(expanded, initial, decks, index + 2, "hqFirst");
      const previous = baseline.choices.find((c) => c.index === index)!;
      expect(previous.block).toBe("single_purpose");
      const calls = trial.choices.filter((c) => c.values);
      const call = calls.findIndex((c) => c.index === index);
      expect(call).toBeGreaterThanOrEqual(0);
      const choice = calls[call]!;
      const command = previous.bindings[previous.selected]!.action;
      expect(choice.bindings).toHaveLength(3);
      expect(new Set(choice.bindings.map((b) => b.action))).toEqual(
        new Set([command]),
      );
      expect(new Set(choice.bindings.map((b) => b.invocation)).size).toBe(1);
      expect(new Set(choice.bindings.map((b) => b.need)).size).toBe(3);
      expect(
        new Set(choice.bindings.flatMap((b) => b.fundedCard?.copy ?? [])).size,
      ).toBe(2);
      const targets = choice.options.map((o) => o.funding!.target);
      expect(targets).toEqual(expect.arrayContaining([2, 4, 5]));
      const small = targets.indexOf(2);
      expect(targets[choice.reference]).toBe(4);
      expect(choice.selected).toBe(choice.reference);
      expect(choice.values).toEqual([9, 9, 9]);
      expect(choice.options[targets.indexOf(5)]!.funding!.kind).toBe(
        "liquidity",
      );
      let nodes = 0;
      for (const o of choice.options) {
        expect(o.funding).toMatchObject({ gain: 1, balance: 2 });
        const preview = o.outlook!;
        expect(preview.steps[0]).toMatchObject({
          type: "gain_credit",
          cashAfter: 2,
          clicksAfter: 2,
        });
        nodes += preview.nodes;
        if (o.funding!.kind === "defense") {
          expect(o.site).toBe("hq");
          expect(
            preview.review!.refused.some(
              (r) => r.reason === "defense_recipient_changed",
            ),
          ).toBe(true);
        }
      }
      expect(nodes).toBeLessThanOrEqual(24);
      let current = 0;
      const changed = run(
        {
          ...expanded,
          evaluate(input) {
            if (current++ !== call)
              return evaluateDeterministicCorpStrategy(input);
            expect(input.alternatives).toEqual(choice.options);
            for (const b of choice.bindings) {
              if (b.fundedCard)
                expect(JSON.stringify(input)).not.toContain(b.fundedCard.copy);
            }
            return input.alternatives.map((_, i) => (i === small ? 10 : 0));
          },
        },
        initial,
        decks,
        index + 2,
        "hqFirst",
      );
      const selected = changed.choices.find((c) => c.index === index)!;
      expect(selected.selected).toBe(small);
      const recipient = choice.bindings[small]!;
      expect(selected.bindings[selected.selected]).toEqual(recipient);
      const windows = explainCorpDecisions(changed.batch);
      const evaluated = windows.find((w) => w.index === index)!.decision!;
      // The evaluator received 9/9/9. Both distinct installations were
      // still present in the preview and lost by one point there.
      for (const o of evaluated.options) {
        if (o.funding!.kind === "liquidity") {
          expect(o.installation).toBeNull();
          continue;
        }
        const r = o.installation!;
        expect(r.retained).toEqual([
          "gain_credit",
          "gain_credit",
          "gain_credit",
        ]);
        expect(r.retainedValue).toBe(9);
        const finished = r.attempts.filter((a) => a.stop === "turn_complete");
        expect(finished.map((a) => a.installStep).sort()).toEqual([2, 3]);
        for (const a of finished) {
          expect(a).toMatchObject({ retained: false, value: 8, gap: 1 });
          expect(a.changes!.reduce((sum, d) => sum + d.difference, 0)).toBe(1);
        }
      }
      expect(windows.find((w) => w.index === index)!.execution).toMatchObject({
        action: command,
        command: "gain_credit",
        resolution: {
          candidateId: recipient.candidate,
          planId: recipient.plan,
        },
      });
      const prefix = (sample: ReturnType<typeof run>) =>
        sample.game.actionSequence
          .slice(0, index + 1)
          .map((a) => a.stateHashAfter);
      expect(prefix(changed)).toEqual(prefix(baseline));
      expect(prefix(trial)).toEqual(prefix(baseline));
      expect(windows.find((w) => w.index === index + 1)).toMatchObject({
        credits: 2,
        clicks: 2,
      });
      // Same command on the next click is no evidence that the old
      // defense order is still offered under that recipient.
      expect(
        trial.batch.positionReviews!.find((r) => r.origin === index),
      ).toMatchObject({ reason: "not_offered", offered: null, matched: true });
    },
  );
  it(
    "submits additional installation paths to one scorer and rechecks the chosen exact copy",
    { timeout: 120000 },
    () => {
      const initial = "1b06e82190c5d6523990756e8707fbd3";
      const index = 32;
      const decks = {
        corp: deck("standard_corp_chrome_rush_bureau"),
        runner: deck("standard_runner_ice_destruction_runner"),
      };
      const config = {
        ...receipts,
        earlyDefense: true,
        defenseVariants: true,
        planReview: true,
        goalPressure: true,
        fundedInstallations: true,
      } as const;
      expect(() => run(config, initial, decks)).toThrow(
        "corp_strategy:experiment_config",
      );
      const expanded = {
        ...config,
        fundingPurposes: true,
        explainDecisions: true,
      } as const;
      const trial = run(expanded, initial, decks, index + 2, "hqFirst");
      const calls = trial.choices.filter((c) => c.values);
      const call = calls.findIndex((c) => c.index === index);
      expect(call).toBeGreaterThanOrEqual(0);
      const choice = calls[call]!;
      expect(choice.options).toHaveLength(3);
      const log = explainCorpDecisions(trial.batch).find(
        (w) => w.index === index,
      )!;
      const paths = log.decision!.paths!;
      const groups = log.decision!.options.map((o) => o.continuations);
      expect(groups).toHaveLength(3);
      for (const group of groups) {
        expect(group!.retained).toBe(2);
        expect(group!.rows.map((r) => r.path.indexOf("install_card"))).toEqual([
          1, 2, -1,
        ]);
        expect(group!.trials).toEqual([
          { rate: 3, values: [8, 8, 9], leaders: [2] },
          { rate: 2, values: [6, 6, 6], leaders: [0, 1, 2] },
          { rate: 1, values: [4, 4, 3], leaders: [0, 1] },
          { rate: 0, values: [2, 2, 0], leaders: [0, 1] },
        ]);
      }
      const gap = log.decision!.reserve!;
      expect(gap.rows).toHaveLength(7);
      expect(gap.trials[0]!.values).toEqual(paths.map((p) => p.value));
      expect(gap.trials[0]!.leaders).toEqual([0, 1, 2]);
      for (const [i, row] of gap.rows.entries()) {
        expect(row.penalty + row.otherFunding).toBe(
          paths[i]!.contributions.funding,
        );
      }
      expect(paths.map((p) => p.value)).toEqual([9, 9, 9, 8, 8, 8, 8]);
      expect(paths.filter((p) => p.selected)).toHaveLength(1);
      expect(paths.filter((p) => p.retained).map((p) => p.slot)).toEqual([
        0, 1, 2,
      ]);
      for (const p of paths.filter((p) => p.additional)) {
        const bound = choice.bindings[p.option]!;
        expect(p.followUps[p.path.indexOf("install_card") - 1]).toEqual({
          source: bound.fundedCard!.copy,
          server: "hq",
        });
      }
      function chooseInstallation(target: number) {
        let current = 0;
        return run(
          {
            ...expanded,
            evaluate(input) {
              if (current++ !== call)
                return evaluateDeterministicCorpStrategy(input);
              expect(input.alternatives).toHaveLength(7);
              for (const b of choice.bindings) {
                if (b.fundedCard)
                  expect(JSON.stringify(input)).not.toContain(
                    b.fundedCard.copy,
                  );
              }
              const scores = input.alternatives.map((o) =>
                o.funding?.target === target &&
                o.outlook?.steps[1]?.type === "install_card"
                  ? 11
                  : 9,
              );
              expect(scores.filter((v) => v === 11)).toHaveLength(1);
              return scores;
            },
          },
          initial,
          decks,
          index + 2,
          "hqFirst",
        );
      }
      const changed = chooseInstallation(2);
      const windows = explainCorpDecisions(changed.batch);
      const w = windows.find((a) => a.index === index)!;
      const selected = w.decision!.paths!.find((p) => p.selected)!;
      expect(w.decision!.options.map((o) => o.continuations)).toEqual(groups);
      expect(w.decision!.reserve).toEqual(gap);
      expect(selected).toMatchObject({
        additional: true,
        value: 11,
        adjustment: 3,
      });
      expect(w.execution.action).toBe(log.execution.action);
      expect(w.execution.hash).toBe(log.execution.hash);
      const review = changed.batch.positionReviews!.find(
        (r) => r.origin === index,
      )!;
      expect(review).toMatchObject({
        index: index + 1,
        type: "install_card",
        source: selected.followUps[0]!.source,
        target: "hq",
      });
      expect(w.decision!.options[selected.option]!.projected![1]!.type).toBe(
        "install_card",
      );
      expect(w.creditUse).toMatchObject({
        target: 2,
        targetReached: true,
        followUp: "target_action",
        affordability: "no_payment",
        next: {
          command: "install_card",
          source: selected.followUps[0]!.source,
          site: "hq",
        },
      });
      expect(review.matched).toBe(true);
      const immediate = w.observation.projectedIce.find(
        (p) => p.option === selected.option && p.path.length === 2,
      )!;
      expect(immediate.quote).toMatchObject({
        credits: 2,
        clicks: 2,
        site: "hq",
        source: selected.followUps[0]!.source,
        routes: [
          {
            install: 0,
            funded: true,
            current: true,
            gap: 0,
            selected: [{ credits: 2 }],
          },
        ],
      });
      expect(
        windows.find((p) => p.index === index + 1)!.observation.requestedIce,
      ).toEqual(immediate.quote);
      // Same first action and board. The other ICE has no currently
      // executable owner route. Never force it from a promising preview.
      const withheld = chooseInstallation(4);
      const other = explainCorpDecisions(withheld.batch).find(
        (a) => a.index === index,
      )!;
      const rejected = other.decision!.paths!.find((p) => p.selected)!;
      expect(rejected.additional).toBe(true);
      expect(rejected.followUps[0]!.source).not.toBe(
        selected.followUps[0]!.source,
      );
      expect(other.execution.hash).toBe(w.execution.hash);
      expect(other.creditUse).toMatchObject({
        target: 4,
        targetReached: false,
        followUp: "further_income",
        next: { command: "gain_credit" },
      });
      expect(
        withheld.batch.positionReviews!.find((r) => r.origin === index),
      ).toMatchObject({
        type: "install_card",
        target: "hq",
        source: rejected.followUps[0]!.source,
        matched: false,
        reason: "not_offered",
        installation: { reason: "owner_signal_without_current_route" },
      });
      const pathEvidence = choice.paths!;
      const later = other.observation.projectedIce.find(
        (p) => p.option === rejected.option && p.path.length === 2,
      )!;
      expect(later.quote).toMatchObject({
        credits: 2,
        clicks: 2,
        site: "hq",
        source: rejected.followUps[0]!.source,
        routes: [
          {
            install: 0,
            disposition: "funding_only",
            funded: false,
            current: false,
            gap: 2,
            selected: [],
            minimum: [{ credits: 4 }],
          },
        ],
      });
      const actual = explainCorpDecisions(withheld.batch).find(
        (p) => p.index === index + 1,
      )!;
      expect(actual.observation.requestedIce).toEqual(later.quote);
      later.quote.version++;
      expect(() => explainCorpDecisions(withheld.batch)).toThrow(
        "corp_explanation:projected_ice_binding",
      );
      const last = log.observation.previews
        .filter((p) => p.option === 0 && p.preferred)
        .at(-1)!;
      last.preferred = false;
      expect(() => explainCorpDecisions(trial.batch)).toThrow(
        "corp_reserve:search_binding",
      );
      last.preferred = true;
      pathEvidence.selected[0] = pathEvidence.selected[1]!;
      expect(() => explainCorpDecisions(trial.batch)).toThrow(
        "corp_explanation:path_selection",
      );
    },
  );
  it(
    "keeps the protection draw inventory and horizon outside the evaluator and before the blind draw",
    { timeout: 120000 },
    () => {
      const start = "741b94cf8371a8e40381106bbe6bb3ee";
      const decks = {
        corp: deck("standard_corp_ivory_bastion"),
        runner: deck("standard_runner_rnd_interface_dig"),
      };
      const { explainDecisions: _trace, ...config } = measuredConfig;
      function collect(explain: boolean, firstClick = false) {
        const inputs: CorpStrategicInput[] = [];
        const data = run(
          {
            ...config,
            ...(firstClick ? { firstClick: true as const } : {}),
            ...(explain ? { explainDecisions: true as const } : {}),
            evaluate(input) {
              inputs.push(input);
              return evaluateDeterministicCorpStrategy(input);
            },
          },
          start,
          decks,
          16,
        );
        return { ...data, inputs };
      }
      const old = collect(false),
        current = collect(true);
      expect(current.inputs).toEqual(old.inputs);
      expect(current.inputs.length).toBeGreaterThan(0);
      expect(current.game.actionSequence).toEqual(old.game.actionSequence);
      expect(current.choices).toEqual(old.choices);
      const inspect = () =>
        explainCorpDecisions(current.batch).find((w) => w.index === 13)!;
      const w = inspect();
      expect(w.execution.command).toBe("draw_card");
      const trial = collect(true, true);
      expect(trial.game.actionSequence).toEqual(current.game.actionSequence);
      expect(
        trial.inputs.map((input) => ({
          ...input,
          alternatives: input.alternatives.map(
            ({ firstClick: _quote, ...o }) => o,
          ),
        })),
      ).toEqual(current.inputs);
      const compared = explainCorpDecisions(trial.batch).find(
        (v) => v.index === 13,
      )!;
      expect(compared.observation.previews).toEqual(w.observation.previews);
      expect(w.decision?.firstClick).toBeUndefined();
      const click = compared.decision!.firstClick!;
      expect(click).toMatchObject({
        version: 13,
        abstain: "incomplete",
        values: null,
        rows: [
          {
            command: "gain_credit",
            reason: null,
            quote: { effects: { netCreditsAfterKnownAction: 1 } },
          },
          {
            command: "draw_card",
            reason: "information_boundary",
            quote: {
              protection: {
                remaining: 45,
                suitable: 16,
                scoreReserve: 5,
                freeClicks: 2,
                ordinaryInstallUpperBound: 16,
              },
              effects: {
                netCreditsAfterKnownAction: null,
                netHandAfterKnownAction: null,
              },
            },
          },
        ],
      });
      expect(
        click.scenarios.find((s) => s.reason === "score_reserve"),
      ).toMatchObject({
        target: 5,
        scores: [
          { delta: { liquidity: 0, clicks: -3, overload: 0, total: -3 } },
          {
            delta: null,
            handIfOrdinary: 5,
            utilityToTieCredit: 0,
            receiptToMatchCreditCash: 1,
          },
        ],
        leaders: [],
      });
      const frame = current.batch.windows.find(
        (entry) => entry.index === w.index,
      )!;
      expect(explainCreditVsProtectionDraw(frame)).toMatchObject([
        {
          version: 13,
          credit: {
            availableBefore: 8,
            scoreReserve: { status: "already_met" },
          },
          draw: {
            freeClicks: 2,
            inventory: {
              status: "confirmed",
              suitableCopies: 16,
              remaining: 45,
            },
            funding: { status: "open" },
          },
        },
      ]);
      expect(w.protectionDraws).toMatchObject([
        {
          version: 13,
          selected: true,
          fort: "new_remote",
          present: true,
          inventory: "confirmed",
          suitable: 16,
          remaining: 45,
          reconciled: 16,
          hand: 4,
          handAfter: 5,
          capacity: 5,
          clicksAvailable: 2,
          creditReserve: 5,
          sameTurn: true,
          cleanup: false,
          exposed: false,
          cards: 1,
        },
      ]);
      const observed = w.observation.draws[0]!;
      expect(w.protectionDraws[0]!.oneClick).toMatchObject({
        cash: 8,
        creditIndex: 0,
        clicksAfter: 2,
        scoreReserve: {
          target: 5,
          buffer: 3,
          gain: 0,
          firstPositiveExtraCost: 2,
          exactClosureExtraCost: 4,
        },
      });
      const index = w.protectionDraws[0]!.option!;
      expect(w.decision!.options[index]!.stop).toBe("information_boundary");
      expect(w.decision!.immediate![index]!.after).toBeNull();
      expect(w.decision!.coverage!.byOption[index]).toMatchObject({
        visits: 1,
        unknown: 1,
        endings: 0,
        pending: 0,
      });
      const first = w.observation.previews.find((p) => p.visit === 1)!;
      first.visit = 2;
      expect(inspect).toThrow("corp_explanation:search_order");
      first.visit = 1;
      observed.reconciled = null;
      expect(inspect().protectionDraws[0]!.inventory).toBe("unresolved");
      observed.reconciled = 15;
      expect(inspect().protectionDraws[0]!.inventory).toBe("disagrees");
      observed.reconciled = 16;
      observed.sameTurn = false;
      expect(() => inspect()).toThrow(
        "corp_explanation:protection_draw_binding",
      );
      observed.sameTurn = true;
      observed.fort = "hq";
      expect(() => inspect()).toThrow(
        "corp_explanation:protection_draw_binding",
      );
    },
  );
  it(
    "rechecks only the bound agenda in the physical fort opened by its own ICE",
    { timeout: 120000 },
    () => {
      const decks = {
        corp: deck("standard_corp_ivory_bastion"),
        runner: deck("standard_runner_trq25_p2r_1"),
      };
      const probe = (experiment: CorpStrategyExperiment) =>
        run(experiment, "corp-ice-project-32", decks, 36);
      const reference = probe(measuredConfig);
      const trial = probe({ ...measuredConfig, agendaAfterIceAt: 32 });
      expect(trial.game.actionSequence).toEqual(reference.game.actionSequence);
      const b = reference.choices.find((c) => c.index === 32)!;
      const c = trial.choices.find((t) => t.index === 32)!;
      expect(trial.choices.filter((t) => t.agendaAfterIce)).toEqual([c]);
      expect(b.agendaAfterIce).toBeUndefined();
      expect(c.bindings).toEqual(b.bindings);
      expect(b.values).toEqual([-8, -9, -4]);
      expect(c.values).toEqual([-8, -9, 28]);
      expect(c.paths).toBeUndefined();
      expect(c.selected).toBe(2);
      const w = explainCorpDecisions(trial.batch).find((t) => t.index === 32)!;
      expect(w.decision!.agendaAfterIce).toMatchObject([
        {
          option: 2,
          agenda: "c2o6",
          ice: "c2s5",
          fort: "r1",
          requested: "new_remote",
          points: 4,
          quoted: true,
          extra: true,
          reason: null,
          stop: "expanded",
          measured: 2,
          retained: true,
        },
      ]);
      expect(w.observation.previews).toContainEqual(
        expect.objectContaining({
          option: 2,
          path: ["install_card", "install_card"],
          followUps: [{ source: "c2o6", server: "new_remote" }],
          stop: "no_continuation_rank",
        }),
      );
      const previous = reference.batch.windows.find((t) => t.index === 32)!
        .observation!.previews;
      const coverage = w.decision!.coverage!;
      expect(coverage.limit).toBe(24);
      expect(coverage.byDepth[0]).toBe(3);
      expect(coverage.covered).toBe(3);
      expect(coverage.byOption[2]!.endings).toBeGreaterThanOrEqual(2);
      expect(coverage.byOption[2]!.excluded).toBeGreaterThan(0);
      expect(coverage.byDepth.reduce((n, count) => n + count, 0)).toEqual(
        c.options.reduce((n, o) => n + o.outlook!.nodes, 0),
      );
      const priced = previous.filter((p) => p.value !== null);
      expect(
        w.observation.previews
          .filter((p) => p.value !== null)
          .slice(0, priced.length),
      ).toEqual(priced);
      expect(
        c.options.reduce((n, o) => n + o.outlook!.nodes, 0),
      ).toBeLessThanOrEqual(24);
      expect(
        trial.batch.positionReviews!.filter((r) => r.origin === 32),
      ).toMatchObject([
        {
          index: 33,
          type: "install_card",
          source: "c2o6",
          target: "r1",
          reason: "continued",
          matched: true,
        },
        { index: 34, type: "advance_card", reason: "priority", matched: true },
      ]);
      c.agendaAfterIce![0]!.fort = "r2";
      expect(() => explainCorpDecisions(trial.batch)).toThrow(
        "corp_explanation:agenda_after_ice_binding",
      );
    },
  );
});
