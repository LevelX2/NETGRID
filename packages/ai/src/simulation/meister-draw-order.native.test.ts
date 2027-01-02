import { validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it, vi } from "vitest";
import * as positions from "../plans/corp-position-search";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  campaignOpening,
  diagnose,
} from "./meister-money-clicks.test-support";

function drawOrderOpening(top: number) {
  const state = campaignOpening();
  state.matchId = "meister-draw-order";
  const board = RealEngineFixtureBuilder.forState(state).withCorpHqSize(0);
  for (const id of [502, 424, 449, 521, 529, 405]) board.withCorpCardInHq(id);
  const next = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === top,
  )!;
  expect(next).toBeDefined();
  state.corp.rd.splice(state.corp.rd.indexOf(next), 1);
  state.corp.rd.unshift(next);
  expect(state.corp.rd).toHaveLength(46);
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

it.each([
  { top: 578, site: "rd", reverse: false },
  { top: 578, site: "rd", reverse: true },
  { top: 451, site: "hq", reverse: false },
  { top: 477, site: "rd", reverse: false },
  { top: 432, site: "hq", reverse: false },
])(
  "compares the opening draw order without seeing $top (reverse $reverse)",
  ({ top, site, reverse }) => {
    const start = drawOrderOpening(top);
    releaseAiMatchRuntime(start.matchId);
    try {
      const click = (state: GameState) => {
        const { summary, state: after } = diagnose(
          state,
          "Maestro",
          corp,
          true,
          true,
          reverse,
        );
        const comparison = summary.probe.search!.strategicChoice!;
        validateCompetitionPriceReceipt(comparison);
        const action = summary.legal.find((a) => a.id === summary.choice)!;
        return { after, action, comparison, resolution: summary.resolution };
      };
      const live = click(start);
      expect(live.action).toMatchObject({ definition: 449, target: "rd" });
      const winner = live.comparison.competition!.rows!.find(
        (r) => r.index === live.comparison.selected,
      )!;
      expect(winner.total).toBe(-50);
      expect(winner.endings).toContainEqual(
        expect.objectContaining({
          path: ["install_card", "gain_credit", "gain_credit"],
          total: -50,
        }),
      );
      expect(live.comparison.competition).not.toHaveProperty("drawOrder");
      verifyReplay(start, live.after);
      // Isolate the draw versus payout comparison on its measured path.
      // The unrestricted search above also considers saving both clicks.
      releaseAiMatchRuntime(start.matchId);
      const siblings = positions.completedSiblings;
      const probe = vi
        .spyOn(positions, "completedSiblings")
        .mockImplementation((roots, collection) =>
          siblings(roots, collection).filter(
            ({ outlook }) =>
              collection !== "competition" ||
              outlook.steps.map((s) => s.type).join(",") !==
                "install_card,gain_credit,gain_credit",
          ),
        );
      const first = (() => {
        try {
          return click(start);
        } finally {
          probe.mockRestore();
        }
      })();
      expect(first.action.type).toBe("draw_card");
      const receipt = first.comparison.competition!;
      if (!("drawOrder" in receipt) || !receipt.drawOrder)
        throw Error("missing draw order");
      const order = receipt.drawOrder;
      expect(receipt.reason).toBe("conditional_draw");
      expect(order.terms).toMatchObject({
        stock: 46,
        paired: 9,
        agendas: 5,
        pointsInStock: 17,
        heldPoints: 5,
        handAfter: 5,
      });
      expect(order.estimate.early).toBeCloseTo(-61.969082, 5);
      expect(order.estimate.delayed).toBeCloseTo(-79.713043, 5);
      expect(receipt.rows!.find((r) => r.index === order.rd)!.total).toBe(-63);
      expect(
        first.comparison.actionReviews!.find(
          (r) => r.action === first.action.id,
        ),
      ).toMatchObject({
        reason: "conditional_value",
        conditionalValue: order.estimate.early,
      });
      expect(
        first.comparison.options[first.comparison.selected]!.outlook!.stop,
      ).toBe("information_boundary");
      const corrupt = structuredClone(first.comparison);
      const copy = corrupt.competition!;
      if ("drawOrder" in copy) copy.drawOrder!.terms.paired++;
      expect(() => validateCompetitionPriceReceipt(corrupt)).toThrow(
        "corp_explanation:draw_order",
      );
      const second = click(first.after);
      expect(second.resolution).toMatchObject({
        continuation: false,
        replan: "scheduled_information_boundary",
      });
      expect(second.action).toMatchObject({ definition: 449, target: site });
      const outlook =
        second.comparison.options[second.comparison.selected]!.outlook!;
      expect(outlook.steps.map((step) => step.type)).toEqual([
        "install_card",
        top === 451 ? "install_card" : "play_operation",
      ]);
      const third = click(second.after);
      if (top === 451) {
        expect(third.action).toMatchObject({ definition: 451, target: "rd" });
        expect(
          third.comparison.options[third.comparison.selected]!.outlook!.after
            .attack,
        ).toMatchObject({ hq: 0, rd: 0, rez: 5 });
      } else if (top === 432) {
        expect(third.action).toMatchObject({
          definition: 502,
          type: "play_operation",
        });
        expect(third.resolution).toMatchObject({
          kind: "plan",
          continuation: true,
        });
      } else {
        // The extra exposed site is measured at the actual last click.
        // Its lower HQ exposure beats the earlier payout projection.
        expect(third.action).toMatchObject({
          definition: 405,
          target: "new_remote",
        });
        expect(third.resolution).toMatchObject({
          kind: "plan",
          continuation: false,
          replan: "scheduled_information_boundary",
        });
        const c = third.comparison;
        const rows = c.competition!.rows!;
        const selected = rows.find((row) => row.index === c.selected)!;
        const payout = rows.find(
          (row) =>
            c.options[row.index]!.outlook!.steps[0]!.type === "play_operation",
        )!;
        expect(payout.demand).toMatchObject({ target: 5, free: 7, price: 0 });
        expect(selected.attack.exposure).toBeLessThan(payout.attack.exposure);
        expect(selected.total).toBeGreaterThan(payout.total);
        expect(selected.schedule?.kind).toBe("second");
        if (top === 477) {
          const previous = rows.find((row) => row.index === c.reference)!;
          expect(previous.demand).toMatchObject({
            target: 5,
            free: 4,
            price: 3,
          });
          expect(payout.total - previous.total).toBe(3);
        }
      }
      expect(third.after.corp.clicks).toBe(0);
      expect(third.after.corp.credits).toBe(top === 432 ? 8 : 5);
      verifyReplay(start, third.after);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it("does not price an opening draw order without money to activate a second ICE", () => {
  const start = drawOrderOpening(451);
  start.corp.credits = 1;
  const { summary } = diagnose(start, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  expect(c.competition).toBeDefined();
  expect(c.competition).not.toHaveProperty("drawOrder");
  expect(summary.legal.find((a) => a.id === summary.choice)!.type).not.toBe(
    "draw_card",
  );
});
