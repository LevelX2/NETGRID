import { afterEach, describe, expect, it, vi } from "vitest";
import { varyCardRule } from "../../../engine/src/test-fixtures/card-rule-variant";
afterEach(() => vi.restoreAllMocks());
import {
  RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import {
  runnerDrawTaxLiabilityProjection,
  runnerDrawTaxLiabilityScoreComponent,
} from "./runner-draw-tax-liability-score";

describe("runnerDrawTaxLiabilityScoreComponent", () => {
  it("prices a projected draw-tax tag as a material follow-up liability", () => {
    const current = input(0);
    const draw = action({
      drawTaxDecision: "take_tags",
      drawTaxProjectedCreditsPaid: 0,
      drawTaxProjectedTagsAdded: 1,
    });
    expect(runnerDrawTaxLiabilityScoreComponent(current, draw)).toMatchObject({
      key: "runner_draw_tax_tag_liability",
      value: -900,
    });
    expect(runnerDrawTaxLiabilityProjection(current, draw)).toMatchObject({
      knowledge: "known",
      projectedTagsAdded: 1,
      projectedCreditsPaid: 0,
    });
  });

  it("does not double-charge the credit-paying alternative", () => {
    expect(
      runnerDrawTaxLiabilityScoreComponent(
        input(0),
        action({
          drawTaxDecision: "pay_credits",
          drawTaxProjectedCreditsPaid: 1,
          drawTaxProjectedTagsAdded: 0,
        }),
      ),
    ).toBeUndefined();
  });

  it("projects a visible per-card draw tax when the initiating action has no tax payload", () => {
    const multiDraw = action({ drawCardsAmount: 5 });
    multiDraw.type = "play_event";
    multiDraw.source = "runner-multi-draw";
    multiDraw.costs = [{ clicks: 1, credits: 2 }];

    const current = input(0, {
      credits: 2,
      visibleTagSourceDefinitionId: 525,
    });
    expect(
      runnerDrawTaxLiabilityScoreComponent(current, multiDraw),
    ).toMatchObject({
      key: "runner_draw_tax_tag_liability",
      value: -4500,
    });
    expect(runnerDrawTaxLiabilityProjection(current, multiDraw)).toMatchObject({
      knowledge: "known",
      projectedTagsAdded: 5,
      projectedCreditsPaid: 0,
    });
  });

  it("does not treat a different visible tag source as a per-card draw tax", () => {
    const multiDraw = action({ drawCardsAmount: 5 });
    multiDraw.type = "play_event";
    multiDraw.source = "runner-multi-draw";
    multiDraw.costs = [{ clicks: 1, credits: 2 }];

    expect(
      runnerDrawTaxLiabilityScoreComponent(
        input(0, {
          credits: 2,
          visibleTagSourceDefinitionId: 545,
        }),
        multiDraw,
      ),
    ).toBeUndefined();
  });

  it("keeps a five-card draw when every visible draw tax is affordable", () => {
    const multiDraw = action({ drawCardsAmount: 5 });
    multiDraw.type = "play_event";
    multiDraw.source = "runner-multi-draw";
    multiDraw.costs = [{ clicks: 1, credits: 2 }];

    expect(
      runnerDrawTaxLiabilityScoreComponent(
        input(0, {
          credits: 7,
          visibleTagSourceDefinitionId: 525,
        }),
        multiDraw,
      ),
    ).toBeUndefined();
  });

  it("prices every projected Crash Everett draw without inflating net hand growth", () => {
    const current = input(0, {
      credits: 0,
      visibleTagSourceDefinitionId: 525,
    });
    const draw = action({
      runnerDrawProjectionSchemaVersion: RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
      projectedGrossDrawCount: 2,
      projectedPostDrawDispositionCount: 1,
      projectedNetHandDelta: 1,
      visibleDrawTaxSourceCount: 1,
    });
    expect(runnerDrawTaxLiabilityScoreComponent(current, draw)).toMatchObject({
      key: "runner_draw_tax_tag_liability",
      value: -1800,
    });
    expect(runnerDrawTaxLiabilityProjection(current, draw)).toMatchObject({
      knowledge: "known",
      projectedTagsAdded: 2,
      projectedCreditsPaid: 0,
    });
  });
});

function input(
  tags: number,
  options: {
    credits?: number;
    visibleTagSourceDefinitionId?: number;
  } = {},
): AiDecisionInput {
  return {
    side: "runner",
    playerView: {
      own: { tags, credits: options.credits ?? 0, gripOrHq: [] },
      servers: options.visibleTagSourceDefinitionId
        ? [
            {
              id: "r1",
              ice: [],
              root: [
                {
                  instanceId: "visible-tag-source",
                  definitionId: options.visibleTagSourceDefinitionId,
                  known: true,
                  rezzed: true,
                },
              ],
            },
          ]
        : [],
    },
  } as unknown as AiDecisionInput;
}

function action(
  payload: Record<string, string | number | boolean>,
): LegalAction {
  return {
    actionId: "runner.draw-tax",
    side: "runner",
    type: "draw_card",
    label: "Karte ziehen",
    source: "basic_action",
    timingPoint: "runner_action.main",
    costs: [{ clicks: 1 }],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 1,
    payload,
  };
}

it.each([0, 1, 2])(
  "uses printed source price %s rather than the number of sources",
  (price) => {
    varyCardRule(525, "remainingReplacementLongtail", { avoidTagCost: price });
    const current = input(0, { credits: 1, visibleTagSourceDefinitionId: 525 });
    expect(
      runnerDrawTaxLiabilityProjection(current, action({ drawCardsAmount: 2 })),
    ).toMatchObject({
      knowledge: "known",
      projectedCreditsPaid: price === 1 ? 1 : 0,
      projectedTagsAdded: price === 0 ? 0 : price === 1 ? 1 : 2,
    });
  },
);
