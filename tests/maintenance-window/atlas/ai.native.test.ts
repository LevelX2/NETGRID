import { afterEach, expect, it } from "vitest";
import { applyAction } from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { corpDeck, main, start, assertReplay, strength } from "./fixture";
afterEach(() => resetResidentPlanPortfolioMemory());

it.each([1, 3])(
  "resolves the native %s-target overload window through the bound Defense plan and applies its choice",
  (count) => {
    const f = start(main({ targets: count }));
    const input = buildAiDecisionInput(f.state, "corp", {
      difficulty: "hard",
      decisionId: "atlas-run-start-" + count,
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    expect(buildAiDecisionInputDto(input).playerView.pendingChoice).toEqual(
      input.playerView.pendingChoice,
    );
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    const ids = decision.selectedChoices?.selectedOptionIds;
    if (!Array.isArray(ids) || !decision.actionId)
      throw Error("Missing bound AI invocation");
    const selected = ids[0] as string;
    expect(selected).toMatch(count === 3 ? /^ice_strength_/ : /^pass$/);
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: decision.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(
      result.state.cardInstances[f.sources[0]!]!.maintenance === true,
    ).toBe(count === 3);
    expect(strength(result.state, f.targets[0]!)).toBe(count === 3 ? 5 : 2);
    assertReplay(f.initial, result.state);
    const invalid = structuredClone(input);
    invalid.playerView.pendingChoice!.options.find((o) =>
      o.id.startsWith("ice_strength_"),
    )!.metadata!.strengthBonus = 4;
    expect(() => buildAiDecisionInputDto(invalid)).toThrow(
      "invalid_run_start_ice_strength_metadata",
    );
  },
);
