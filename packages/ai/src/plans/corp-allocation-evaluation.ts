import type { CorpAllocationOffers } from "../corp/defense/corp-allocation-offers";

type Immutable<T> = T extends object
  ? { readonly [K in keyof T]: Immutable<T[K]> }
  : T;

// A fixed pair of purposes, never action IDs or planner ranks. The caller
// keeps the binding and alone decides whether there is any discretion.
export type CorpAllocationInput = Immutable<{
  schema: "corp-allocation-v2";
  situation: {
    credits: number;
    installRezOnlyCredits: number;
    clicks: number;
    corpPoints: number;
    runnerPoints: number;
    runnerCredits: number;
    visibleBreakers: number;
    hqPressure: number;
    rdPressure: number;
    remotePressure: number;
    strategy: string;
    committedDecisions: number;
  };
  tools: {
    ice: { inDeck: number; inHand: number };
    agendas: { inDeck: number; inHand: number };
    income: { inDeck: number; inHand: number };
  };
  central: NonNullable<CorpAllocationOffers["centers"][number]["facts"]>;
  score: CorpAllocationOffers["scores"][number]["facts"];
}>;

export type CorpAllocationValues = Readonly<{ central: number; score: number }>;
export type CorpAllocationEvaluator = (
  input: CorpAllocationInput,
) => CorpAllocationValues;

// The evaluator may be supplied by an experiment. Reject accidental
// additions (notably labels, ranks and private bindings) at any depth.
function fields(value: object, keys: readonly string[]) {
  if (
    !value ||
    typeof value !== "object" ||
    Object.keys(value).length !== keys.length ||
    keys.some((k) => !Object.hasOwn(value, k))
  )
    throw Error("corp_allocation:input_fields");
}

export function validateCorpAllocationInput(input: CorpAllocationInput) {
  fields(input, ["schema", "situation", "tools", "central", "score"]);
  if (input.schema !== "corp-allocation-v2")
    throw Error("corp_allocation:input_version");
  const { situation, tools, central, score } = input;
  fields(situation, [
    "credits",
    "installRezOnlyCredits",
    "clicks",
    "corpPoints",
    "runnerPoints",
    "runnerCredits",
    "visibleBreakers",
    "hqPressure",
    "rdPressure",
    "remotePressure",
    "strategy",
    "committedDecisions",
  ]);
  fields(tools, ["ice", "agendas", "income"]);
  for (const t of Object.values(tools)) {
    fields(t, ["inDeck", "inHand"]);
    if (t.inHand > t.inDeck) throw Error("corp_allocation:tool_supply");
  }
  const costs = [
    "installCredits",
    "installClicks",
    "rezCredits",
    "creditsLeft",
    "clicksLeft",
    "accessAfter",
  ];
  fields(central, [
    ...costs,
    "fort",
    "threat",
    "depth",
    "multiaccess",
    "recentRunsOrAccesses",
    "successfulTurns",
    "expectedAgendaLoss",
    "effect",
  ]);
  fields(score, [
    ...costs,
    "newFort",
    "reserveCredits",
    "reserveClicks",
    "advanceClicks",
    "scoreCredits",
    "closeout",
    "timing",
  ]);
  if (score.timing !== null) {
    const t = score.timing;
    fields(t, [
      "agendaClicks",
      "agendaCredits",
      "advancesRequired",
      "maximumNow",
      "guaranteedNext",
    ]);
    if (
      !Object.values(t).every((v) => Number.isSafeInteger(v) && v >= 0) ||
      t.maximumNow > t.advancesRequired ||
      (score.advanceClicks !== null &&
        score.advanceClicks !== t.advancesRequired)
    )
      throw Error("corp_allocation:timing");
  }
  for (const q of [
    central.expectedAgendaLoss,
    central.accessAfter,
    score.accessAfter,
  ]) {
    fields(q, ["numerator", "denominator"]);
    if (
      !Number.isSafeInteger(q.denominator) ||
      q.denominator < 1 ||
      !Number.isSafeInteger(q.numerator) ||
      q.numerator < 0 ||
      (q !== central.expectedAgendaLoss && q.numerator > q.denominator)
    )
      throw Error("corp_allocation:fraction");
  }
  if (
    typeof situation.strategy !== "string" ||
    !situation.strategy ||
    situation.installRezOnlyCredits > situation.credits ||
    !["hq", "rd"].includes(central.fort) ||
    !["material", "acute", "terminal"].includes(central.threat) ||
    !["progress", "satisfied"].includes(central.effect) ||
    typeof central.multiaccess !== "boolean" ||
    typeof score.newFort !== "boolean" ||
    typeof score.closeout !== "boolean" ||
    ![
      situation.hqPressure,
      situation.rdPressure,
      situation.remotePressure,
    ].every((v) => Number.isFinite(v) && v >= 0 && v <= 1) ||
    ![situation.corpPoints, situation.runnerPoints].every(
      Number.isSafeInteger,
    ) ||
    ![
      situation.credits,
      situation.clicks,
      situation.installRezOnlyCredits,
      situation.runnerCredits,
      situation.visibleBreakers,
      situation.committedDecisions,
      ...Object.values(tools).flatMap((t) => [t.inDeck, t.inHand]),
      ...[central, score].flatMap((r) => [
        r.installCredits,
        r.installClicks,
        r.rezCredits,
        r.creditsLeft,
        r.clicksLeft,
      ]),
      central.depth,
      central.recentRunsOrAccesses,
      central.successfulTurns,
      score.reserveCredits,
      score.reserveClicks,
      ...[score.advanceClicks, score.scoreCredits].filter((v) => v !== null),
    ].every((v) => Number.isSafeInteger(v) && v >= 0)
  )
    throw Error("corp_allocation:input_values");
}

// Defense's existing ordinary (P4 score against P5/P6 protection) rule.
// Hard priorities, repeated access, opening and better HQ protection remain
// outside the evaluator. This constant ordering is the control, not a label.
export function ordinaryProtectionReference(): CorpAllocationValues {
  return { central: 0, score: 1 };
}

// Synchronous comparison. Ties remain ties. No assignment, fallback or
// evaluation of the same situation a second time in the turn search.
export function evaluateCorpAllocation(
  input: CorpAllocationInput,
  evaluate: CorpAllocationEvaluator,
): CorpAllocationValues {
  validateCorpAllocationInput(input);
  const values = evaluate(structuredClone(input));
  if (
    !values ||
    Object.keys(values).length !== 2 ||
    !Object.hasOwn(values, "central") ||
    !Object.hasOwn(values, "score") ||
    !Number.isFinite(values.central) ||
    !Number.isFinite(values.score)
  )
    throw Error("corp_allocation:invalid_values");
  return { central: values.central, score: values.score };
}
