import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import type { LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  costProfileForAction,
  timingProfileForAction,
} from "./action-cost-timing";

it("takes a free action and split formal costs directly from the Engine offer", () => {
  const freeRun = {
    ...action("start_run", { bonusRunNoClick: true }),
    costs: [],
  };
  expect(actionClickCost(freeRun)).toBe(0);
  const splitCost = {
    ...freeRun,
    costs: [{ clicks: 0, credits: 1 }, { credits: 2 }],
  };
  expect(actionCreditCost(splitCost)).toBe(3);
  expect(actionClickCost(splitCost)).toBe(0);
  expect(() =>
    actionCreditCost({ ...freeRun, costs: [{ credits: -1 }] }),
  ).toThrow(/invalid_legal_action_cost/);
});

describe("action cost and timing profiles", () => {
  it.each([0, 1, 4])(
    "normalizes a selected alternate-subtype surcharge of %i credits",
    (additional) => {
      const profile = costProfileForAction({
        ...action("rez_ice", {
          variableRezKind: "alternate_subtype",
          baseRezCost: 6,
          variableRezAdditionalCost: additional,
          variableRezValue: additional === 0 ? 0 : 1,
          selectedSubtypesAfterRez: additional === 0 ? "sentry" : "wall",
          rezCostPaid: 6 + additional,
        }),
        side: "corp",
        costs: [{ credits: 6 + additional }],
      });
      expect(profile.creditCost).toBe(6 + additional);
      expect(profile.additionalCosts).toEqual([]);
    },
  );

  it.each([
    { baseRezCost: undefined },
    { baseRezCost: -1 },
    { baseRezCost: 6.5 },
    { variableRezAdditionalCost: undefined },
    { variableRezAdditionalCost: -1 },
    { variableRezValue: undefined },
    { variableRezValue: "choice" },
    { variableRezValue: 2 },
    { variableRezValue: 0 },
    { selectedSubtypesAfterRez: undefined },
    { selectedSubtypesAfterRez: "" },
    { rezCostPaid: undefined },
    { rezCostPaid: 6 },
    { variableRezKind: "unresolved" },
  ])("keeps conflicting alternate-subtype costs explicit: %j", (override) => {
    const payload: NonNullable<LegalAction["payload"]> = {
      variableRezKind: "alternate_subtype",
      baseRezCost: 6,
      variableRezAdditionalCost: 1,
      variableRezValue: 1,
      selectedSubtypesAfterRez: "wall",
      rezCostPaid: 7,
    };
    for (const [key, value] of Object.entries(override)) {
      if (value === undefined) delete payload[key];
      else payload[key] = value;
    }
    const profile = costProfileForAction({
      ...action("rez_ice", payload),
      side: "corp",
      costs: [{ credits: 7 }],
    });
    expect(profile.additionalCosts).toContain("variableRezKind");
  });

  it("does not accept a conflicting Engine price or discard separate costs", () => {
    const bound = {
      ...action("rez_ice", {
        variableRezKind: "alternate_subtype",
        baseRezCost: 6,
        variableRezAdditionalCost: 1,
        variableRezValue: 1,
        selectedSubtypesAfterRez: "wall",
        rezCostPaid: 7,
      }),
      side: "corp" as const,
      costs: [{ credits: 7 }],
    };
    expect(
      costProfileForAction({ ...bound, costs: [{ credits: 6 }] })
        .additionalCosts,
    ).toContain("variableRezKind");
    expect(
      costProfileForAction({ ...bound, costs: [] }).additionalCosts,
    ).toContain("variableRezKind");
    expect(
      costProfileForAction({
        ...bound,
        payload: { ...bound.payload, cardImplementationTapSourceCost: true },
      }).additionalCosts,
    ).toEqual(["cardImplementationTapSourceCost"]);
    expect(
      costProfileForAction({
        ...bound,
        payload: { ...bound.payload, variableRezCap: 3 },
      }).additionalCosts,
    ).toEqual(["variableRezCap"]);
  });
  it.each(
    (["clicks", "credits"] as const).flatMap((dimension) =>
      [
        Number.NaN,
        Number.POSITIVE_INFINITY,
        -1,
        0.5,
        Number.MAX_SAFE_INTEGER + 1,
      ].map((value) => ({ dimension, value })),
    ),
  )(
    "rejects malformed $dimension cost $value before planning",
    ({ dimension, value }) => {
      expect(() =>
        costProfileForAction({
          ...action("advance_card", {}),
          costs: [{ [dimension]: value }],
        }),
      ).toThrow(
        expect.objectContaining({
          code: "invalid_legal_action_cost",
          owner: "action_semantics",
          actionId: "cost-timing-advance_card",
          invalidDimensions: [dimension],
        }),
      );
    },
  );

  it("rejects overflow when individually valid cost components are combined", () => {
    expect(() =>
      costProfileForAction({
        ...action("advance_card", {}),
        costs: [{ credits: Number.MAX_SAFE_INTEGER }, { credits: 1 }],
      }),
    ).toThrow(expect.objectContaining({ code: "invalid_legal_action_cost" }));
  });

  it.each([0, 3])(
    "does not classify an exactly normalized %i-credit payment twice",
    (credits) => {
      const profile = costProfileForAction({
        ...action("trigger_ability", { paymentAmount: credits }),
        costs: [{ credits }],
      });
      expect(profile).toMatchObject({
        creditCost: credits,
        costKnownStatus: "known",
        additionalCosts: [],
      });
    },
  );

  it("retains conflicting cash evidence and noncash requirements for explicit resolution", () => {
    const profile = costProfileForAction({
      ...action("trigger_ability", {
        paymentAmount: 1,
        cardImplementationTapSourceCost: true,
      }),
      costs: [{ credits: 3 }],
    });
    expect(new Set(profile.additionalCosts)).toEqual(new Set([
      "paymentAmount",
      "cardImplementationTapSourceCost",
    ]));
  });
  it.each([
    { runnerInstallPaymentSourceAmounts: undefined },
    { runnerInstallPaymentSourceAmounts: "1" },
    {
      runnerInstallPaymentSourceIds: "installer,installer",
      runnerInstallPaymentSourceAmounts: "1,1",
    },
    { runnerInstallPaymentSourceAmounts: "-2" },
    {
      runnerInstallPaymentSourceAmounts: "6",
      runnerInstallPaymentHostedCredits: 6,
    },
  ])(
    "rejects an incomplete or inconsistent program-install pool payment: %j",
    (override) => {
      expect(() =>
        costProfileForAction({
          ...action("install_card", {
            runnerInstallPaymentSourceIds: "installer",
            runnerInstallPaymentHostedCredits: 2,
            ...override,
          } as never),
          side: "runner",
          costs: [{ clicks: 1, credits: 5 }],
        }),
      ).toThrow(
        expect.objectContaining({
          code: "invalid_runner_install_payment",
          owner: "action_semantics",
        }),
      );
    },
  );

  it("separates an exact program-install pool payment from liquid credits", () => {
    const profile = costProfileForAction({
      ...action("install_card", {
        runnerInstallPaymentSourceIds: "installer",
        runnerInstallPaymentSourceAmounts: "2",
        runnerInstallPaymentHostedCredits: 2,
      }),
      side: "runner",
      costs: [{ clicks: 1, credits: 5 }],
    });
    expect(profile).toMatchObject({
      creditCost: 3,
      hostedCreditCost: 2,
      costKnownStatus: "known",
    });
  });

  it("binds X bounds, selected value and explicit reserve from LegalAction payload", () => {
    const profile = costProfileForAction(
      action("play_operation", {
        xValue: 3,
        xMinValue: 1,
        xMaxValue: 6,
        creditsRemainingAfterCost: 4,
      }),
    );

    expect(profile).toMatchObject({
      xValue: 3,
      variableCost: {
        kind: "x",
        min: 1,
        max: 6,
        chosen: 3,
        postActionReserve: 4,
        source: "legal_action_payload",
      },
    });
  });

  it("keeps pending X choices unknown instead of inventing a value", () => {
    const profile = costProfileForAction(
      action("activated_card_ability", { xValue: "choice" }),
    );
    expect(profile).toMatchObject({
      xValue: "choice",
      variableCost: {
        kind: "x",
        source: "legal_action_payload",
      },
    });
    expect(profile.variableCost?.chosen).toBeUndefined();
  });

  it("projects the standardized printed X play-cost contract without treating it as free", () => {
    const profile = costProfileForAction({
      ...action("play_operation", {
        xValue: 2,
        xMinimum: 1,
        xMaximum: 4,
        xUpperBound: 4,
        xCreditsPerUnit: 1,
        variableCostKind: "printed_play_cost",
      }),
      costs: [{ clicks: 1, credits: 2 }],
    });

    expect(profile).toMatchObject({
      clickCost: 1,
      creditCost: 2,
      costKnownStatus: "known",
      xValue: 2,
      variableCost: {
        kind: "x",
        min: 1,
        max: 4,
        chosen: 2,
        source: "legal_action_payload",
      },
    });
    expect(profile.additionalCosts).toEqual([]);
  });

  it.each([
    { xValue: "choice" },
    { xValue: 5 },
    { xValue: -1 },
    { xMaximum: 3 },
    { xCreditsPerUnit: 2 },
    { xMinimum: 3 },
    { variableCostKind: "unresolved" },
  ])(
    "keeps an unbound or conflicting printed X contract explicit: %j",
    (override) => {
      const profile = costProfileForAction({
        ...action("play_operation", {
          xValue: 2,
          xMinimum: 1,
          xMaximum: 4,
          xUpperBound: 4,
          xCreditsPerUnit: 1,
          variableCostKind: "printed_play_cost",
          ...override,
        }),
        costs: [{ clicks: 1, credits: 2 }],
      });
      expect(profile.additionalCosts).toContain("xValue");
    },
  );

  it.each([
    { base: 1, extra: 2, total: 3, exact: true },
    { base: 0, extra: 2, total: 3, exact: false },
    { base: 1, extra: 2, total: 1, exact: false },
    { base: 1, extra: undefined, total: 1, exact: false },
    { base: undefined, extra: 2, total: 3, exact: false },
  ])(
    "separates the printed X from an exact Corp surcharge: %j",
    ({ base, extra, total, exact }) => {
      const cost = costProfileForAction({
        ...action("play_operation", {
          xValue: 1,
          xMinimum: 0,
          xMaximum: 1,
          xUpperBound: 1,
          xCreditsPerUnit: 1,
          variableCostKind: "printed_play_cost",
          ...(base !== undefined ? { corpOperationSurchargeBase: base } : {}),
          ...(extra !== undefined
            ? { corpOperationSurchargeAmount: extra }
            : {}),
        }),
        side: "corp",
        costs: [{ clicks: 1, credits: total }],
      });
      expect(cost.creditCost).toBe(total);
      expect(cost.additionalCosts.includes("xValue")).toBe(!exact);
    },
  );

  it("retains noncash costs beside an exactly bound X payment", () => {
    const profile = costProfileForAction({
      ...action("play_operation", {
        xValue: 2,
        xMinimum: 1,
        xMaximum: 4,
        xUpperBound: 4,
        xCreditsPerUnit: 1,
        variableCostKind: "printed_play_cost",
        cardImplementationTapSourceCost: true,
      }),
      costs: [{ clicks: 1, credits: 2 }],
    });
    expect(profile.additionalCosts).toEqual([
      "cardImplementationTapSourceCost",
    ]);
  });

  it("treats an omitted dimension in the complete Engine cost list as exact zero", () => {
    expect(
      costProfileForAction({
        ...action("install_card", {}),
        costs: [{ clicks: 1 }],
      }),
    ).toMatchObject({
      clickCost: 1,
      creditCost: 0,
      costKnownStatus: "known",
    });
    expect(
      costProfileForAction({
        ...action("play_operation", {}),
        costs: [{ credits: 3 }],
      }),
    ).toMatchObject({
      clickCost: 0,
      creditCost: 3,
      costKnownStatus: "known",
    });
  });

  it("keeps an Engine payload payment authoritative when the cost list only spends clicks", () => {
    expect(
      costProfileForAction({
        ...action("activated_card_ability", { paymentAmount: 10 }),
        costs: [{ clicks: 1 }],
      }),
    ).toMatchObject({
      clickCost: 1,
      creditCost: 10,
      costKnownStatus: "known",
    });
  });

  it("normalizes structured run duration and action debt", () => {
    expect(
      timingProfileForAction(
        action("activated_card_ability", {
          modifierDuration: "current_run",
          expiresAt: "run_end",
        }),
      ).duration,
    ).toMatchObject({
      kind: "current_run",
      source: "legal_action_payload",
      expiresAt: "run_end",
    });
    expect(
      timingProfileForAction(action("forgo_action", { forgoActionsPending: 3 }))
        .duration,
    ).toMatchObject({ kind: "action_debt", source: "action_type", actions: 3 });
  });
});

function action(
  type: LegalAction["type"],
  payload: NonNullable<LegalAction["payload"]>,
): LegalAction {
  return {
    actionId: `cost-timing-${type}`,
    side: "corp",
    type,
    label: type,
    source: "game_rule",
    timingPoint:
      type === "forgo_action" ? "corp_action.main" : "run.encounter_ice",
    costs: [],
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: 1,
    payload,
  };
}
