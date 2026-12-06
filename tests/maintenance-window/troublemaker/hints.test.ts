import { expect, it } from "vitest";
import { assertCardSpecContract } from "../../../packages/cards/src/card-spec-validation";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r33_troublemaker.card-spec";
import { listPlanningCardsWithFacts } from "../../../packages/cards/src/planning";
import { deriveCardSpecAiHint } from "../../../packages/ai/src/card-spec-ai-hint-compiler";
import { runnerVirusCounterEffectThreshold } from "../../../packages/engine/src/index";
import artifact from "../../../data/ai/card-spec-ai-hints-generated.json";

it.each([
  { perCounters: 3, creditsPerGroup: 2 },
  { perCounters: 4, creditsPerGroup: 0 },
])(
  "accepts and compiles independent counter-group parameters %o",
  (parameters) => {
    const spec = structuredClone(cardSpec);
    Object.assign(spec.engine.virusCounter!.iceRezCost!, parameters);
    expect(() => assertCardSpecContract(spec)).not.toThrow();
    const entry = structuredClone(
      listPlanningCardsWithFacts().find((c) => c.facts.id === 687)!,
    );
    Object.assign(entry.planning.engine.virusCounter!.iceRezCost!, parameters);
    expect(deriveCardSpecAiHint(entry).functionSignals).toContain(
      "virus.ice_rez_cost_consumes_counter_groups",
    );
  },
);

it("rejects malformed passage and shared-pool rez contracts", () => {
  for (const mutate of [
    (s: any) => {
      s.engine.virusCounter.iceRezCost.perCounters = 0;
    },
    (s: any) => {
      s.engine.virusCounter.addOnSuccessfulRun.requiresPassedIce = false;
    },
    (s: any) => {
      s.engine.virusCounter.addOnSuccessfulRun.timing = "run_end";
    },
    (s: any) => {
      s.engine.virusCounter.addOnSuccessfulRun.counterScope.kind =
        "source_card";
    },
  ]) {
    const spec = structuredClone(cardSpec);
    mutate(spec);
    expect(() => assertCardSpecContract(spec)).toThrow();
  }
});

it("derives passage-gated counters and dynamic, consumed-pair rez pressure without promising income", () => {
  const entry = listPlanningCardsWithFacts().find(
    (card) => card.facts.id === 687,
  );
  if (!entry)
    throw Error("Troublemaker missing from normal planning discovery");
  const hint = deriveCardSpecAiHint(entry);
  expect(hint.conditions).toEqual(
    expect.arrayContaining([
      { kind: "requires_successful_run" },
      { kind: "requires_passed_ice" },
    ]),
  );
  expect(hint.effects).toContainEqual(
    expect.objectContaining({
      kind: "run_tax",
      scope: "corp",
      timing: "on_rez",
      resource: "credits",
      amountKind: "dynamic",
      target: "virus.ice_rez_cost_per_consumed_counter_group",
    }),
  );
  expect(hint.effects?.some((effect) => effect.kind === "economy")).toBe(false);
  expect(hint.costProfile).toMatchObject({ clicks: 1, credits: 2, memory: 1 });
  expect(runnerVirusCounterEffectThreshold("chaos")).toBe(2);
  expect(artifact.cards.find((card) => card.cardId === 687)?.hint).toEqual(
    hint,
  );
});
