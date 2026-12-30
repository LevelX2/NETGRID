import { getPlayerView } from "../../index";
import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../card-implementations/registry";
import * as engineCards from "@netgrid/cards/engine";
vi.mock("@netgrid/cards/engine", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@netgrid/cards/engine")>();
  return {
    ...actual,
    engineCardByDefinitionId: vi.fn(actual.engineCardByDefinitionId),
  };
});
const originalEngineCard = vi
  .mocked(engineCards.engineCardByDefinitionId)
  .getMockImplementation()!;
const originalProjection = engineCards.cardSpecImplementationById;
import type { CardEffectImplementation } from "../../ability-engine/definition-types";
import { CHRONICLE_DYNAMIC_START_BASE, projectChronicleSequences, readStackInspectionReceipt } from "@netgrid/shared";
import {
  apply,
  applyChoices,
  installRunnerResourceForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  stackInspectionFixture,
  inspectedStack,
} from "../../test-fixtures/stack-inspection";
import { removeFromAllZones } from "../state/zone-mutation";

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation(
    originalEngineCard,
  );
});

const variants: {
  maxTaken?: number;
  shuffleRemainder: boolean;
  costPerTaken: number;
}[] = [
  { maxTaken: 1, shuffleRemainder: false, costPerTaken: 0 },
  { maxTaken: 1, shuffleRemainder: true, costPerTaken: 2 },
  { shuffleRemainder: false, costPerTaken: 2 },
  { maxTaken: 2, shuffleRemainder: true, costPerTaken: 0 },
];

it.each(["install", "activated", "on_play"] as const)(
  "carries independent caps, prices and remainder policies through %s",
  (path) => {
    const definitionId =
      path === "install" ? 1236 : path === "activated" ? 381 : 718;
    const original = registry.cardImplementationForDefinitionId;
    for (const variant of variants) {
      const effect = {
        kind: "look_top_stack_take_matching",
        count: 4,
        allowedTypes: ["hardware"],
        revealTakenToCorp: true,
        visibility: "hidden_info_barrier",
        ...variant,
      } satisfies CardEffectImplementation;
      const spy = vi
        .spyOn(registry, "cardImplementationForDefinitionId")
        .mockImplementation((id) => {
          const rule = original(id);
          if (id !== definitionId || path !== "install") return rule;
          return {
            ...rule!,
            lifecycle: { ...rule!.lifecycle, on_install: [effect] },
          };
        });
      vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation(
        (id) => {
          const card = originalEngineCard(id);
          if (id !== definitionId) return card;
          return {
            ...card!,
            engine: {
              ...card!.engine,
              ...(path === "install" ? { lifecycle: { ...card!.engine.lifecycle, on_install: [effect] } } : {
                abilities: card!.engine.abilities!.map((a) => ({ ...a, effects: [effect] })),
              }),
            },
          };
        },
      );
      // A synthetic CardSpec must agree in its canonical and projected views.
      const projectionSpy = vi.spyOn(engineCards,"cardSpecImplementationById").mockImplementation(id => {
        const projected=originalProjection(id);
        if(id!==definitionId || path!=="activated") return projected;
        return {...projected!, abilities:projected!.abilities!.map(ability => ({...ability,effects:[effect]}))};
      });
      let { state, sourceId } = stackInspectionFixture(
        "inspection-parameters",
        [718],
      );
      const top = inspectedStack(state, [602, 1236, 591, 381]);
      if (path === "activated")
        sourceId = installRunnerResourceForTest(state, 381);
      if (path === "on_play") {
        sourceId = state.runner.stack.find(
          (id) => state.cardInstances[id]!.definitionId === 718,
        )!;
        removeFromAllZones(state, sourceId);
        state.runner.grip.push(sourceId);
        state.cardInstances[sourceId]!.zone = { side: "runner", zone: "grip" };
      }
      const beforeStack = [...state.runner.stack];
      state = apply(
        state,
        "runner",
        (a) =>
          a.source === sourceId &&
          a.type ===
            (path === "install"
              ? "install_card"
              : path === "activated"
                ? "activated_card_ability"
                : "play_event"),
      );
      const maximum = variant.maxTaken ?? 2;
      expect(state.pendingChoice).toMatchObject({
        minSelections: 0,
        maxSelections: maximum,
        stackInspectionChronicle: { originStateVersion: state.stateVersion, startId: CHRONICLE_DYNAMIC_START_BASE, step: 0 },
      });
      expect(state.pendingChoice!.options.map((o) => o.value)).toEqual(
        beforeStack.slice(0, 4),
      );
      const credits = state.runner.credits;
      const beforeGrip = [...state.runner.grip];
      const random = state.randomCounter;
      const selected = top.slice(0, maximum);
      state = applyChoices(
        state,
        "runner",
        selected.map((id) => `card_${id}`),
      );
      expect(state.runner.credits).toBe(
        credits - maximum * variant.costPerTaken,
      );
      expect([...state.runner.grip].sort()).toEqual(
        [...beforeGrip, ...selected].sort(),
      );
      for (const id of selected)
        expect(state.cardInstances[id]!.zone).toEqual({
          side: "runner",
          zone: "grip",
        });
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        takenCardCount: maximum,
        paidCredits: maximum * variant.costPerTaken,
        shufflePerformed: variant.shuffleRemainder,
      });
      if (variant.shuffleRemainder) {
        expect(state.pendingChoice).toBeUndefined();
        expect(state.randomCounter).toBeGreaterThan(random);
        expect([...state.runner.stack].sort()).toEqual(
          beforeStack.filter((id) => !selected.includes(id)).sort(),
        );
      } else {
        const remaining = beforeStack
          .slice(0, 4)
          .filter((id) => !selected.includes(id))
          .reverse();
        state = applyChoices(
          state,
          "runner",
          remaining.map((id) => `card_${id}`),
        );
        expect(state.runner.stack).toEqual([
          ...beforeStack.slice(4),
          ...remaining,
        ]);
        expect(state.randomCounter).toBe(random);
      }
      const plan=projectChronicleSequences(getPlayerView(state,"corp").publicEvents);
      const sequence=plan.sequences.find(g=>g.steps[0]!.part.receipt.kind==="stackInspection")!;
      const facts=sequence.steps.map(step=>readStackInspectionReceipt(plan.history.eventAt(step.event)!,step.part));
      expect(facts[1]).toEqual({phase:"selected",lookedCount:4,
        foundDefinitionIds:selected.map(id=>state.cardInstances[id]!.definitionId),
        paidCredits:maximum*variant.costPerTaken,remainderCount:4-maximum,
        remainder:variant.shuffleRemainder?"shuffled":"ordering"});
      expect(plan.diagnostics).toEqual([]);
      spy.mockRestore();
      projectionSpy.mockRestore();
    }
  },
);
