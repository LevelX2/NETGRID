import type { CorpTurnStep } from "@netgrid/engine";
import { expect, it, vi } from "vitest";
import * as search from "../plans/corp-position-search";
import * as choices from "../plans/corp-strategy-choice";
import {
  compatibleCampaign,
  revalidateForecast,
} from "../plans/corp-free-forecast";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { reviewContinuations, rankCorpPlans } from "./corp-plan-ranking";
import { verifyReplay, read, play } from "./corp-fort.test-support";
import { corp, diagnose } from "./meister-money-clicks.test-support";
import { meisterOpening } from "./meister-opening.test-support";

type State = ReturnType<typeof meisterOpening>;

// Supply a single controlled suffix for ONE root only on the first click.
// The other roots, native prices, owner checks and all subsequent decisions
// remain live. This is not a claim about search coverage.
function cash(step: CorpTurnStep): CorpTurnStep {
  if (!step.known) return step;
  return {
    ...step,
    continuations: step.continuations
      .filter((a) => a.type === "gain_credit")
      .map((a) => ({
        ...a,
        project: () => cash(a.project()),
      })),
  };
}

function decide(
  state: State,
  reverse: boolean,
  head?: string,
  method?: choices.CorpSearchMethod,
) {
  const original = search.positionOutlooks;
  const project =
    head &&
    vi
      .spyOn(search, "positionOutlooks")
      .mockImplementation((forecast, ...args) =>
        original(
          {
            ...forecast,
            start: (id) =>
              id === head ? cash(forecast.start(id)) : forecast.start(id),
          },
          ...args,
        ),
      );
  try {
    const { state: after, summary } = diagnose(
      state,
      "Maestro",
      corp,
      true,
      true,
      reverse,
      false,
      undefined,
      method,
    );
    const c = summary.probe.search!.strategicChoice!;
    const { rows, top, reason } = validateCompetitionPriceReceipt(c);
    expect(c.block).toBeFalsy();
    const action = (index: number) =>
      summary.legal.find((a) => a.id === c.bindings[index]!.action)!;
    const price = (index: number) => rows!.find((row) => row.index === index)!;
    const slot = (type: string, definition?: number, target?: string) =>
      c.bindings.findIndex((_, index) => {
        const a = action(index);
        return (
          a.type === type && a.definition === definition && a.target === target
        );
      });
    const receipt = c.competition!;
    const review = "continuation" in receipt ? receipt.continuation : undefined;
    expect(action(c.selected).id).toBe(summary.choice);
    expect(summary.after.randomCounter).toBe(summary.before.randomCounter);
    return {
      after,
      summary,
      c,
      action,
      price,
      rows: rows!,
      slot,
      top,
      reason,
      review,
      selected: action(c.selected),
    };
  } finally {
    if (project) project.mockRestore();
  }
}

function remote(start: State) {
  const wall = start.corp.hq.find(
    (id) => start.cardInstances[id]!.definitionId === 450,
  )!;
  return read(start, "corp", "install_card", wall, "new_remote");
}

// The contract of this private baseline is the decision at 04dd51e527.
// Keep today's Engine, owner facts and exact bindings. Never import an
// action identifier or a future command from the earlier execution.
function earlierH(state: State, head?: string) {
  const result = decide(state, false, head, "pre_stage_2");
  const { c, summary, selected } = result;
  expect(c.preStage2).toBe(true);
  expect(c.commandGroups).toBeUndefined();
  expect(summary.observation!.search).toBeUndefined();
  expect(summary.owner).toBe("corp.defend_servers");
  const binding = c.bindings[c.selected]!;
  expect(binding).toMatchObject({
    root: summary.plan,
    plan: summary.plan,
    need: null,
    action: selected.id,
    site: selected.target,
  });
  const selectedHead = summary.probe.search!.heads.find(
    (h) => h.candidate === binding.candidate,
  );
  expect(selectedHead).toMatchObject({
    rootPlan: binding.root,
    plan: binding.plan,
    module: summary.owner,
    step: summary.step,
    stepFingerprint: binding.step,
    invocation: binding.invocation,
    actionId: selected.id,
  });
  expect(summary.route).toMatchObject({
    actionId: selected.id,
    stateVersion: state.stateVersion,
    planInstanceId: summary.plan,
    stepId: summary.step,
    capabilityId: "allocate_server_defense",
  });
  return result;
}

it.each([45, 46] as const)(
  "reproduces the free pre-stage-2 HQ opening and bound remainder with %i cards",
  (rd) => {
    const start = meisterOpening(rd);
    releaseAiMatchRuntime(start.matchId);
    try {
      const wall = earlierH(start);
      expect(wall.selected).toMatchObject({ definition: 450, target: "hq" });
      expect(wall.price(wall.c.selected).total).toBe(-9);
      expect(wall.summary.legal).toHaveLength(17);
      expect(wall.rows).toHaveLength(15);
      const asset = earlierH(wall.after);
      expect(asset.selected).toMatchObject({
        type: "install_card",
        definition: 529,
        target: "new_remote",
      });
      const rez = earlierH(asset.after);
      expect(rez.selected).toMatchObject({
        type: "rez_card",
        source: asset.selected.source,
        target: "r1",
      });
      const corridor = earlierH(rez.after);
      expect(corridor.selected).toMatchObject({
        definition: 451,
        target: "r1",
      });
      expect(corridor.after.corp).toMatchObject({ clicks: 0, credits: 8 });
      expect(
        corridor.after.corp.servers.find((s) => s.id === "r1"),
      ).toMatchObject({
        root: [asset.selected.source],
        ice: [corridor.selected.source],
      });
      verifyReplay(start, corridor.after);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it.each([45, 46] as const)(
  "separates the pre-stage-2 construction price from today's free remainder with %i cards",
  (rd) => {
    const start = meisterOpening(rd);
    const wall = remote(start);
    releaseAiMatchRuntime(start.matchId);
    try {
      // Only this first projection has a controlled suffix. All actual
      // decisions are free and carry the selected plan's memory forward.
      const first = earlierH(start, wall.actionId);
      expect(first.selected.id).toBe(wall.actionId);
      expect(first.c.bindings[first.c.selected]!.additionalDefense).toBe(true);
      expect(first.price(first.c.selected).total).toBeCloseTo(
        -9 + 3 * (4 / rd),
      );
      const forecast = first.summary.currentCommitment!.corpForecastTie!;
      expect(forecast.expected.fort).toMatchObject({
        site: "r1",
        ice: [wall.source],
        earlier: 4 / rd,
      });
      const next = earlierH(first.after);
      expect(next.summary.previousCommitment?.corpForecastTie).toEqual(
        forecast,
      );
      expect(next.review).toBeUndefined();
      expect(next.reason).toBe("tie");
      const money = next.price(next.slot("gain_credit"));
      expect(money.fort).toBeUndefined();
      expect(money.total).toBe(-6);
      expect(next.price(next.c.selected).total).toBe(money.total);
      expect(next.selected).toMatchObject({ definition: 451, target: "hq" });
      const last = earlierH(next.after);
      expect(last.selected).toMatchObject({ definition: 529, target: "r1" });
      expect(last.after.corp).toMatchObject({ clicks: 0, credits: 9 });
      verifyReplay(start, last.after);

      // Compare from the same free construction on the same board. The
      // current H variant prices the already installed ICE once per choice.
      releaseAiMatchRuntime(start.matchId);
      const current = decide(start, false, wall.actionId, "reference");
      expect(current.summary.after).toEqual(first.summary.after);
      expect(current.c.bindings[current.c.selected]).toEqual(
        first.c.bindings[first.c.selected],
      );
      const gain = decide(current.after, false, undefined, "reference");
      expect(gain.c.preStage2).toBeUndefined();
      expect(gain.selected.type).toBe("gain_credit");
      expect(gain.price(gain.c.selected).total).toBeCloseTo(-6 + 3 * (4 / rd));
      const finish = decide(gain.after, false, undefined, "reference");
      expect(finish.selected.type).toBe("gain_credit");
      expect(finish.after.corp).toMatchObject({ clicks: 0, credits: 11 });
      verifyReplay(start, finish.after);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

const cases = [8, 9, 10].flatMap((credits) =>
  [false, true].map((reverse) => ({ credits, reverse })),
);

it.each(cases)(
  "checks the free remainder with both proposals and keeps only funded time gains %j",
  ({ credits, reverse }) => {
    const start = meisterOpening(45, credits);
    const wall = remote(start);
    releaseAiMatchRuntime(start.matchId);
    const compare = vi.spyOn(choices, "compareCorpStrategies");
    try {
      const first = decide(start, reverse, wall.actionId);
      expect(first.selected.id).toBe(wall.actionId);
      expect(first.summary.owner).toBe("corp.defend_servers");
      const goal = first.summary.currentCommitment!.corpForecastTie!;
      expect(goal.goal).toMatchObject({
        source: wall.source,
        site: "new_remote",
      });
      expect(goal.alternatives).toContainEqual(
        expect.objectContaining({ source: wall.source, site: "hq" }),
      );
      expect(JSON.stringify(goal)).not.toContain("actionId");
      const gain = credits > 8 ? 4 / 45 : 0;
      expect(first.price(first.c.selected).fort).toMatchObject({
        status: "protected",
        site: "r1",
        ice: [wall.source],
        earlier: gain,
        previous: 0,
        jointRez: 6,
        funds: credits - 4,
      });
      if (gain)
        expect(goal.expected.fort).toMatchObject({
          site: "r1",
          ice: [wall.source],
          earlier: gain,
          earlierScores: 4,
          deadlines: [
            { definitionId: 405, prepared: 2 },
            { definitionId: 424, prepared: 2 },
            { definitionId: 427, prepared: 2 },
          ],
        });
      else expect(goal.expected.fort).toBeUndefined();

      const next = decide(first.after, reverse);
      const money = next.slot("gain_credit");
      const hq = next.slot("install_card", 451, "hq");
      expect(next.summary.previousCommitment?.corpForecastTie).toEqual(goal);
      expect(next.review).toMatchObject({
        prediction: money,
        proposal: hq,
        outcome: "confirmed",
      });
      const paid = next.price(money);
      expect(paid.fort).toMatchObject({
        status: "protected",
        site: "r1",
        ice: [wall.source],
        earlier: gain,
        previous: 0,
        tempo: 3 * gain,
      });
      expect(paid.total).toBeCloseTo(-6 + 3 * gain);
      expect(next.price(hq).total).toBe(-6);
      expect(next.c.selected).toBe(gain ? money : hq);
      expect(next.selected.type).toBe(gain ? "gain_credit" : "install_card");
      if (credits === 10) {
        // Multiple best ends retain the same scoring dates. Compare actual
        // reserves at the same fort, without an extra vote for investing.
        expect(next.c.competition).toMatchObject({
          tieBreak: {
            method: "funded_turn",
            selected: money,
            comparisons: expect.arrayContaining([
              expect.objectContaining({ criterion: "fort_funds", delta: 1 }),
            ]),
          },
        });
      }
      if (credits === 9) {
        expect(next.top).toEqual([money]);
        const [, source, , line] = compare.mock.calls.at(-1)!;
        expect(next.summary.owner).not.toBe(first.summary.owner);
        const input = source.input;
        const action = read(first.after, "corp", "gain_credit");
        expect(revalidateForecast(input, goal)).toBe(action.actionId);
        expect(
          revalidateForecast(
            { ...input, legalActions: [...input.legalActions, action] },
            goal,
          ),
        ).toBeUndefined();
        expect(
          revalidateForecast(
            {
              ...input,
              playerView: {
                ...input.playerView,
                own: { ...input.playerView.own, credits: credits - 1 },
              },
            },
            goal,
          ),
        ).toBeUndefined();
        expect(
          revalidateForecast(input, { ...goal, head: "other" }),
        ).toBeUndefined();
        expect(compatibleCampaign(goal, { ...line, valueClaims: [] })).toBe(
          true,
        );
        // This separate defense head carries no campaign weights. Its
        // physical wall and the quoted dates still survive the owner change.
        expect(goal.claims).toEqual([]);
        // Re-run the current tie rules at the original flat prices, then
        // vary only the proposed continuation. No unpriced draw enters.
        const fixed = next.rows.map((r) => {
          const { fort, ...components } = r.components;
          return { ...r, components, total: r.total - (fort ?? 0) };
        });
        const predicted = {
          index: money,
          expected: goal.expected,
          compatible: true,
        };
        const review = reviewContinuations(
          fixed,
          next.c.options,
          hq,
          predicted,
        );
        expect(review.review).toMatchObject({
          prediction: money,
          proposal: hq,
          outcome: "confirmed",
        });
        expect(review.retained).toBeUndefined();
        expect(
          rankCorpPlans(
            fixed,
            hq,
            7,
            undefined,
            undefined,
            true,
            false,
            review.retained,
            true,
          ),
        ).toMatchObject({ reason: "tie" });
        expect(
          reviewContinuations(fixed, next.c.options, undefined, predicted)
            .retained,
        ).toBe(money);
        expect(
          reviewContinuations(fixed, next.c.options, hq, {
            ...predicted,
            compatible: false,
          }).review?.outcome,
        ).toBe("campaign_changed");
        const changed = {
          ...goal.expected,
          fort: { ...goal.expected.fort!, ice: ["other"] },
        };
        expect(
          reviewContinuations(fixed, next.c.options, hq, {
            ...predicted,
            expected: changed,
          }).review?.outcome,
        ).toBe("effect_changed");
        expect(
          reviewContinuations(
            fixed.filter((r) => r.index !== money),
            next.c.options,
            hq,
            predicted,
          ).review?.outcome,
        ).toBe("unmeasured");
      }
      const last = decide(next.after, reverse);
      if (gain) {
        expect(last.selected.type).toBe("gain_credit");
        expect(last.price(last.c.selected).fort).toMatchObject({
          site: "r1",
          earlier: gain,
          previous: credits === 10 ? gain : 0,
          tempo: credits === 10 ? 0 : 3 * gain,
        });
        expect(last.after.corp.credits).toBe(credits + 2);
        expect(
          last.after.corp.servers.find((s) => s.id === "r1"),
        ).toMatchObject({ root: [], ice: [wall.source] });
        if (credits === 10)
          expect(
            last.price(last.slot("install_card", 451, "hq")).fort,
          ).toMatchObject({ earlier: 0, previous: gain, tempo: -3 * gain });
      } else {
        expect(next.review).not.toHaveProperty("retained");
        expect(last.selected).toMatchObject({ definition: 529, target: "r1" });
      }
      verifyReplay(start, last.after);

      // Independent construction by the Engine. No originating proposal or
      // prior plan survives, and no card from a simulated draw is consulted.
      releaseAiMatchRuntime(start.matchId);
      const fresh = decide(play(start, wall), reverse);
      expect(fresh.summary.previousCommitment).toBeUndefined();
      expect(fresh.review).toBeUndefined();
      expect(fresh.price(fresh.slot("gain_credit")).fort).toEqual(paid.fort);
      expect(fresh.selected.id).toBe(next.selected.id);
    } finally {
      compare.mockRestore();
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it.each(cases)(
  "keeps all starts in the ordinary opening without a blanket forecast preference %j",
  ({ credits, reverse }) => {
    const start = meisterOpening(45, credits);
    releaseAiMatchRuntime(start.matchId);
    try {
      const first = decide(start, reverse);
      expect(first.summary.observation!.searchLimit).toBe(64);
      expect(first.summary.legal).toHaveLength(17);
      expect(first.rows).toHaveLength(15);
      expect(first.selected).toMatchObject({
        definition: 450,
        target: credits === 8 ? "rd" : "hq",
      });
      expect(
        first
          .price(first.slot("install_card", 450, "new_remote"))
          .endings!.every((e) => e.path[1] !== "gain_credit"),
      ).toBe(true);
      const next = decide(first.after, reverse);
      expect(next.review).toMatchObject({
        prediction: next.slot("install_card", 477, "hq"),
        proposal: next.c.reference,
      });
      expect(next.review).not.toHaveProperty("retained");
      expect(next.selected).toMatchObject(
        credits === 8
          ? { definition: 451, target: "hq" }
          : { definition: 529, target: "new_remote" },
      );
      expect(next.c.selected).toBe(next.c.reference);
      if (credits === 9) {
        const corridor = next.price(
          next.slot("install_card", 451, "new_remote"),
        );
        expect(corridor.endings).toHaveLength(2);
        const paid = corridor.endings!.find(
          (e) => e.path[1] === "gain_credit",
        )!;
        const other = corridor.endings!.find(
          (e) => e.path[1] === "install_card",
        )!;
        expect(paid.fort).toMatchObject({
          status: "protected",
          earlier: 0,
          tempo: 0,
          jointRez: 10,
          funds: 0,
        });
        expect(other.fort).toMatchObject({
          status: "unavailable",
          reason: "joint_defense_and_score_budget_unfunded",
        });
        expect(other.fort).not.toHaveProperty("earlier");
      }
      const last = decide(next.after, reverse);
      if (credits > 8) {
        expect(last.selected).toMatchObject({
          type: "rez_card",
          definition: 529,
        });
        const ice = decide(last.after, reverse);
        expect(ice.selected).toMatchObject({
          type: "install_card",
          target: "r1",
          definition: 451,
        });
        expect(ice.after.corp.credits).toBe(credits - 1);
        verifyReplay(start, ice.after);
      } else verifyReplay(start, last.after);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it("uses the HQ campaign objective and exclusions but never its local amount", () => {
  const start = meisterOpening(45);
  releaseAiMatchRuntime(start.matchId);
  const compare = vi.spyOn(choices, "compareCorpStrategies");
  try {
    const first = decide(start, false);
    const old = first.summary.currentCommitment!.corpForecastTie!;
    const original = compare.mock.calls.find((args) => args[5])![3];
    expect(first.c.bindings[first.c.selected]!.line).toBe(original.lineId);
    expect(old.claims).toHaveLength(1);
    const claim = original.valueClaims[0]!;
    expect(claim.conflictKeys.length).toBeGreaterThan(0);
    const compatible = (change: Partial<typeof claim>) =>
      compatibleCampaign(old, {
        ...original,
        valueClaims: [{ ...claim, ...change }],
      });
    expect(compatible({ amount: 0 })).toBe(true);
    expect(compatible({ dependencyKeys: ["different"] })).toBe(false);
    expect(
      compatible({ objectiveKey: "other", aggregationMode: "exclusive" }),
    ).toBe(false);
    expect(
      compatible({
        objectiveKey: "other",
        aggregationMode: "exclusive",
        conflictKeys: [],
      }),
    ).toBe(true);
  } finally {
    compare.mockRestore();
    releaseAiMatchRuntime(start.matchId);
  }
});

it("checks early draw only against an actual three-credit ending and hides the next card", () => {
  const start = meisterOpening(45);
  function trial(state: State) {
    releaseAiMatchRuntime(state.matchId);
    try {
      const decision = decide(
        state,
        false,
        read(state, "corp", "gain_credit").actionId,
      );
      const credit = decision.slot("gain_credit");
      expect(decision.price(credit).endings).toEqual([
        expect.objectContaining({
          path: ["gain_credit", "gain_credit", "gain_credit"],
          free: 8,
          total: -9,
        }),
      ]);
      const receipt = decision.c.competition!;
      if (!("drawReview" in receipt) || !receipt.drawReview)
        throw Error("missing draw review");
      const draw = receipt.drawReview.draws[0]!;
      expect(draw.best).toMatchObject({
        anchor: credit,
        terms: {
          credits: 3,
          cash: 12,
          stock: 45,
          agendas: 7,
          startingHand: 4,
          limit: 5,
          plays: 0,
        },
        estimate: { hand: 5, discards: 0, incomeCopies: 0, benefit: 0 },
      });
      expect(draw.best!.estimate.value).toBeCloseTo(-14.08444444);
      expect(draw.index).not.toBe(decision.c.selected);
      return { draw, choice: decision.selected.id, rows: decision.rows };
    } finally {
      releaseAiMatchRuntime(state.matchId);
    }
  }
  const changed = structuredClone(start);
  const i = changed.corp.rd.findIndex(
    (id) =>
      changed.cardInstances[id]!.definitionId !==
      start.cardInstances[start.corp.rd[0]!]!.definitionId,
  );
  expect(i).toBeGreaterThan(0);
  [changed.corp.rd[0], changed.corp.rd[i]] = [
    changed.corp.rd[i]!,
    changed.corp.rd[0]!,
  ];
  expect(trial(changed)).toEqual(trial(start));
});
