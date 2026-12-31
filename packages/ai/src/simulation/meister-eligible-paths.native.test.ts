import { expect, it, vi } from "vitest";
import * as linear from "./corp-linear-comparison";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { rankCorpPlans, type Price } from "./corp-plan-ranking";
import {
  corp,
  diagnose,
  meisterEMidgame,
} from "./meister-money-clicks.test-support";

function price(index: number, total: number): Price {
  return {
    index,
    total,
    attack: { maximum: 0, exposure: 0, terminal: false },
    components: {
      scored: 0,
      timing: 0,
      potential: 0,
      exposure: 0,
      threat: 0,
      liquidity: total,
      clicks: 0,
      overload: 0,
    },
  };
}

function compare(rows: Price[], commands?: number[], preStage2 = false) {
  return rankCorpPlans(
    rows,
    0,
    7,
    undefined,
    undefined,
    true,
    false,
    undefined,
    true,
    undefined,
    commands,
    preStage2,
  );
}

// Isolate the admission order at fixed prices. Only the last row changes.
it.each([
  { shared: false, commands: [0, 1, 2] },
  { shared: true, commands: [0, 1, 1] },
])(
  "erhält den sicheren Vorsprung auch bei gemeinsamer Aktion ($shared)",
  ({ commands }) => {
    const prior = price(0, 0),
      safe = price(1, 1),
      best = price(2, 2);
    expect(compare([prior, safe], commands)).toMatchObject({
      reason: "change",
      leaders: [1],
    });
    expect(compare([prior, safe, best], commands)).toMatchObject({
      reason: "change",
      leaders: [2],
    });
    for (const [veto, reason] of [
      [{ attack: { ...best.attack, maximum: 1 } }, "increased_risk"],
      [{ attack: { ...best.attack, exposure: 0.1 } }, "increased_risk"],
      [{ attack: { ...best.attack, terminal: true } }, "increased_risk"],
      [{ protected: false }, "unfunded"],
      [{ hqTransfer: "unproved" }, "hq_transfer_unproved"],
    ] as const) {
      const blocked = { ...best, ...veto };
      const rows = [prior, safe, blocked];
      expect(compare(rows, commands, true)).toMatchObject({
        reason,
        leaders: [2],
      });
      expect(compare(rows, commands)).toMatchObject({
        rows,
        reason: "change",
        leaders: [1],
        switchExcluded: [{ index: 2, reason }],
      });
      expect(compare([prior, blocked], commands)).toMatchObject({
        reason,
        leaders: [2],
      });
    }
    expect(
      compare(
        [
          prior,
          { ...safe, hqTransfer: "secured" },
          { ...best, attack: { ...best.attack, maximum: 1 } },
        ],
        commands,
      ),
    ).toMatchObject({
      reason: "change",
      leaders: [1],
      transferRiskExcluded: [{ index: 2, reason: "increased_risk" }],
    });
  },
);

it("prüft die Zulässigkeit vor dem Zusammenfassen gleich teurer Bindungen", () => {
  const prior = price(0, 0),
    blocked = { ...price(1, 2), protected: false };
  const safe = price(2, 2);
  const commands = [0, 1, 1];
  expect(compare([prior, blocked, safe], commands, true)).toMatchObject({
    reason: "unfunded",
    leaders: [1],
  });
  expect(compare([prior, blocked, safe], commands)).toMatchObject({
    reason: "change",
    leaders: [2],
    switchExcluded: [{ index: 1, reason: "unfunded" }],
  });
});

it("verwirft auch einen höheren Einbau, wenn ein weiterer Halteweg die Risikorechnung ändert", () => {
  const held = linear.priceHeldAgenda(
    {
      cards: 2,
      accesses: 1,
      reach: 1,
      points: 2,
      advance: 3,
      delay: false,
      draws: 4,
      turns: [3, 3],
      balance: 0,
    },
    0.5,
    "reserved",
  );
  const prior = {
    ...price(0, 0),
    hold: { ...held.hold, counted: true },
    attack: { maximum: 2, exposure: 1, terminal: false },
  };
  const install = {
    ...price(1, 1),
    attack: prior.attack,
    protected: false,
    contested: { funded: true, next: true, theftWins: false },
  };
  // This offer cannot itself win. It still proves that the same agenda
  // can stay in HQ with less exposure and no loss of time.
  const saferHold = {
    ...prior,
    ...price(2, 2),
    hold: { ...held.hold, counted: true, window: "next" as const },
    attack: { ...prior.attack, exposure: 0.5 },
    protected: false,
  };
  expect(compare([prior, install])).toMatchObject({
    reason: "change",
    leaders: [1],
    risk: { allowed: true },
  });
  const result = compare([prior, install, saferHold]);
  expect(result).toMatchObject({ reason: "unfunded", leaders: [2] });
  expect(compare([prior, install, { ...saferHold, total: 0 }])).toMatchObject({
    reason: "increased_risk",
    risk: { against: 2, allowed: false, reason: "no_time_saved" },
  });
  // The same constraint applies after another end of that hold wins
  // its binding. The veto must not erase the original exposure.
  const second = { ...prior, ...price(2, 0.5), attack: prior.attack };
  expect(compare([prior, install, second])).toMatchObject({
    reason: "change",
    leaders: [1],
  });
  const retained: Price = {
    ...second,
    endings: [
      {
        total: second.total,
        free: 0,
        path: ["gain_credit"],
        hold: second.hold,
      },
      {
        total: saferHold.total,
        free: 0,
        path: ["play_operation"],
        hold: saferHold.hold,
        excluded: {
          reason: "unfunded",
          measuredPeak: true,
          protected: false,
          attack: saferHold.attack,
          components: saferHold.components,
        },
      },
    ],
  };
  expect(compare([prior, install, retained])).toMatchObject({
    reason: "change",
    leaders: [2],
    switchExcluded: [{ index: 1, reason: "increased_risk" }],
  });
});

it("hält zwei vollständig gebundene Enden desselben Geldgebers bis zum Risikovergleich offen", () => {
  const start = meisterEMidgame({
    cash: 13,
    clicks: 2,
    cards: [424, 405, 493, 502],
    installedRd: 442,
  });
  const run = () =>
    diagnose(
      start,
      "Maestro",
      corp,
      true,
      false,
      false,
      false,
      undefined,
      "uniform",
    );
  const baseline = run();
  const original = baseline.summary.probe.search!.strategicChoice!;
  const payout = baseline.summary.legal.find(
    (a) => a.definition === 502 && a.type === "play_operation",
  )!;
  const index = original.bindings.findIndex((b) => b.action === payout.id);
  const firstCash = original.options[index]!.outlook!.steps[0]!.cashAfter;
  const prior = original.competition!.rows!.find(
    (r) => r.index === original.reference,
  )!;
  expect(original.options[prior.index]!.outlook!.steps[0]!.cashAfter).not.toBe(
    firstCash,
  );
  // Controlled prices only. Keep both engine transitions, all defense
  // quotes, the initial recommendation and the executor untouched.
  const evaluate = linear.compareLinearEndings;
  let raiseBlocked = false;
  const controlled = vi
    .spyOn(linear, "compareLinearEndings")
    .mockImplementation((...args) => {
      const result = evaluate(...args);
      if (!result.rows) return result;
      for (const [k, offer] of args[1].entries()) {
        const steps = offer.outlook?.steps;
        if (
          steps?.length !== 2 ||
          steps[0]!.type !== "play_operation" ||
          steps[0]!.cashAfter !== firstCash
        )
          continue;
        const row = result.rows[k]!;
        const safe = steps[1]!.type === "gain_credit";
        if (!safe && !raiseBlocked) continue;
        const total = safe ? 1 : 2;
        row.components.liquidity += total - row.total;
        row.total = total;
      }
      return result;
    });
  try {
    const control = run();
    const before = control.summary.probe.search!.strategicChoice!;
    expect(validateCompetitionPriceReceipt(before)).toMatchObject({
      reason: "change",
      leaders: [index],
    });
    raiseBlocked = true;
    const { summary, state } = run();
    const c = summary.probe.search!.strategicChoice!;
    const quote = validateCompetitionPriceReceipt(c);
    expect(c.reference).toBe(original.reference);
    expect(c.reference).toBe(before.reference);
    expect(c.options[index]).toEqual(before.options[index]);
    expect(c.bindings).toEqual(before.bindings);
    expect(summary.route).toEqual(control.summary.route);
    expect(summary.after).toEqual(control.summary.after);
    expect(quote.rows!.find((r) => r.index === c.reference)).toEqual(prior);
    expect(quote).toMatchObject({ reason: "change", leaders: [index] });
    const row = quote.rows!.find((r) => r.index === index)!;
    const rejected = row.endings!.find((e) => e.excluded)!;
    expect(rejected).toMatchObject({
      total: 2,
      path: ["play_operation", "play_operation"],
      excluded: { reason: "increased_risk", measuredPeak: true },
    });
    expect(rejected.excluded!.attack.exposure).toBeGreaterThan(
      prior.attack.exposure,
    );
    expect(row.attack).toEqual(prior.attack);
    expect(row.total).toBe(1);
    expect(c.options[index]!.outlook!.steps.map((s) => s.type)).toEqual([
      "play_operation",
      "gain_credit",
    ]);
    expect(c.bindings[index]).toEqual(original.bindings[index]);
    expect(c.bindings[index]).toMatchObject({
      action: summary.choice,
      plan: summary.plan,
      root: summary.plan,
    });
    expect(summary.owner).toBe("corp.economy");
    expect(summary.route).toMatchObject({
      actionId: payout.id,
      stateVersion: start.stateVersion,
      stepId: summary.step,
      planInstanceId: summary.plan,
    });
    expect(state.corp.credits).toBe(firstCash);
    expect(state.corp.clicks).toBe(1);
    expect(state.corp.archives).toContain(payout.source);
    const missing = structuredClone(c);
    const ends = missing.competition!.rows!.find(
      (r) => r.index === index,
    )!.endings!;
    delete ends.find((e) => e.excluded)!.excluded;
    expect(() => validateCompetitionPriceReceipt(missing)).toThrow(
      "corp_explanation:ending_price",
    );
  } finally {
    controlled.mockRestore();
  }
});
