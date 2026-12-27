import { describe, expect, it } from "vitest";
import { explainInvestments } from "./corp-economy-routes";
import { explainIceRoutes } from "./corp-ice-routes";
import { discretionaryOpening } from "../plans/corp-opening-choice";
import { compareProtectionTasks } from "../plans/corp-protection-allocation";
import { evaluateDeterministicCorpStrategy, explainCorpDecisions, type CorpStrategicInput } from "../simulation";
import { deck, seed, run } from "./corp-strategy-choice.test-support";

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
    const layers = defense.routes.filter((r) => r.orders.length > 0);
    expect(layers).toHaveLength(3);
    const installedIce = defense.installation!.command;
    expect(installedIce.site).toBe("r1");
    for (const route of layers) {
      expect(route.command.site).toBe(installedIce.site);
      expect(route.orders).toMatchObject([
        { eligible: true, retained: true, materialized: true },
      ]);
      const heads = route.orders[0]!.heads;
      expect(heads).toHaveLength(2);
      for (const head of heads)
        expect(head).toMatchObject({ priority: "P4", searched: true });
      expect(heads.filter((h) => h.recommended)).toHaveLength(
        route.command.action === installedIce.action ? 1 : 0,
      );
    }

    // All three layers now reach the ordinary offer. Model the narrower
    // admission separately to check a head added only by the specialist.
    const other = layers.find(
      (r) => r.command.action !== installedIce.action,
    )!.command.action;
    const frame = structuredClone(batch.windows.find((w) => w.index === 135)!);
    const applied = batch.study.agendaWindows.find(
      (w) => w.actionIndex === 135,
    )!;
    const domain = frame.domain!;
    const proposal = domain.admission.plans.find(
      (p) => p.specialized.includes(other),
    )!;
    proposal.enumerated = proposal.enumerated.filter((id) => id !== other);
    domain.band.actions = domain.band.actions.filter((id) => id !== other);
    const specialized = explainIceRoutes(frame, applied)!.routes.find(
      (r) => r.command.action === other,
    )!;
    expect(specialized.orders).toMatchObject([
      { materialized: false, specialized: true },
    ]);
    for (const corrupt of ["route", "base", "parent", "submitted"]) {
      const copy = structuredClone(frame);
      const plan = copy.domain!.admission.plans.find((p) =>
        p.specialized.includes(other),
      )!;
      if (corrupt === "route") plan.specialized = [];
      if (corrupt === "base") plan.enumerated.push(other);
      if (corrupt === "parent") plan.parent = "other";
      if (corrupt === "submitted")
        copy.observation!.heads.find(
          (h) => h.action === other && h.stage === "submitted",
        )!.stage = "duplicate";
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
});
