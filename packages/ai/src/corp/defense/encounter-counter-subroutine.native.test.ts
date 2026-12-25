import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  fixture,
  corpDeck,
  choose,
  apply,
  offer,
} from "../../../../../tests/maintenance-window/mule/fixture";
import { addInstalledRunnerProgramForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

import { encounterFixture } from "../../../../../tests/maintenance-window/running-on-borrowed-time/fixture";
import { encounterIce } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { validateCurrentEncounterStrengthQuote } from "./current-encounter-strength-quote";

afterEach(resetResidentPlanPortfolioMemory);
it.each([false, true])(
  "preserves current denial instead of making a fixed-strength breaker eligible (breaker: %s)",
  (breaker) => {
    const f = fixture([]);
    addInstalledRunnerProgramForTest(
      f.state,
      breaker ? 227 : 215,
      "augmentation_target",
    );
    f.state.runner.credits = 3;
    const input = buildAiDecisionInput(f.state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([
      breaker ? "decline" : "use",
    ]);
    const quote =
      input.playerView.run!.encounteredIce!.currentEncounterDefenseQuotes?.[0];
    expect(quote).toMatchObject({
      complete: true,
      before: { encounterStrength: 4 },
      after: { encounterStrength: 3 },
    });
    expect(
      buildAiDecisionInputDto(input).playerView.run!.encounteredIce!
        .currentEncounterDefenseQuotes,
    ).toEqual(
      input.playerView.run!.encounteredIce!.currentEncounterDefenseQuotes,
    );
    for (const view of [
      getPlayerView(f.state, "runner"),
      buildMatchPlayerOffer(getPlayerView(f.state, "corp")),
    ])
      expect(JSON.stringify(view)).not.toContain(
        "currentEncounterDefenseQuotes",
      );
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: decision.actionId!,
      clientKnownStateVersion: f.state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(result.state.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(
      breaker ? 0 : 1,
    );
    expect(result.state.runner.credits).toBe(3);
    expect(
      replayEvents(
        f.state,
        result.state.eventLog.slice(f.state.eventLog.length),
      ),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(result.state),
    });
    if (breaker) {
      const declined = result.state;
      expect(offer(declined, "runner", "continue_run")).toBeDefined();
      expect(
        getLegalActions(declined, "runner").some(
          (a) => a.type === "break_subroutine",
        ),
      ).toBe(false);
      // Counterfactual executes the real rejected option: the extra routine can
      // now be broken along with both originals for exactly three credits.
      let used = choose(f.state, "use");
      for (let n = 0; n < 3; n++)
        used = apply(used, offer(used, "runner", "break_subroutine"));
      expect(used.runner.credits).toBe(0);
      expect(used.run!.brokenSubroutineIndexes).toHaveLength(3);
      expect(
        replayEvents(f.state, used.eventLog.slice(f.state.eventLog.length)),
      ).toMatchObject({ ok: true, actualFinalStateHash: hashState(used) });
    }
  },
);

it("keeps unknown hidden-Rig consequences explicit instead of assuming free counter costs", () => {
  const f = fixture([266, 224]);
  const hidden = f.state.runner.rig.programs.find(
    (id) => f.state.cardInstances[id]!.definitionId === 224,
  )!;
  f.state.cardInstances[hidden]!.faceup = false;
  const input = buildAiDecisionInput(f.state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  expect(
    input.playerView.run!.encounteredIce!.currentEncounterDefenseQuotes?.[0],
  ).toMatchObject({
    complete: false,
    reason: "installed_runner_visibility_unproven",
  });
  const decision = chooseAiAction(input);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["decline"]);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
});

it.each([1, 2])(
  "prices the actual additional stops from %i scored conditional sources",
  (copies) => {
    const f = encounterFixture(copies);
    const state = encounterIce(f.state, "rd", 691);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: [...corpDeck.cards, { id: 702, quantity: copies }].map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const q = validateCurrentEncounterStrengthQuote(
      input.playerView.run!.encounteredIce!.currentEncounterDefenseQuotes![0]!,
    );
    expect(q).toMatchObject({
      complete: true,
      remainingEndTheRunCount: 1,
      beforeExchange: { hardEndTheRunSubroutineCount: 1 },
      afterExchange: { hardEndTheRunSubroutineCount: 1 + copies },
    });
    expect(
      buildAiDecisionInputDto(input).playerView.run!.encounteredIce!
        .currentEncounterDefenseQuotes,
    ).toEqual([q]);
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(
      decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    expect(decision.selectedChoices?.selectedOptionIds).toEqual(["use"]);
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId!,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    if (!applied.ok) throw Error(JSON.stringify(applied.error));
    const actual = getPlayerView(applied.state, "runner").run!.encounteredIce!
      .effectiveRunQuote!;
    if (!q.complete) throw Error("Missing complete native quote");
    const iceRef = applied.state.cardInstances[f.ice]!.publicInstallation;
    expect(iceRef).toBeDefined();
    expect(iceRef).not.toBe(f.ice);
    expect(applied.state.run?.encounteredIceId).toBe(f.ice);
    expect(actual.iceInstanceId).toBe(iceRef);
    expect(q.after.iceInstanceId).toBe(f.ice);
    expect(actual).toMatchObject({
      iceDefinitionId: q.after.iceDefinitionId,
      effectiveStrength: q.after.effectiveStrength,
      encounterStrength: q.after.encounterStrength,
    });
    const stoppingFacts = (runQuote: typeof actual) =>
      runQuote.subroutines.map(
        ({
          id, type, amount, sourceDefinitionId, dynamicSourceKind,
          additionalBreakCost, runnerBreakProhibited,
        }) => ({
          id, type, amount, sourceDefinitionId, dynamicSourceKind,
          additionalBreakCost, runnerBreakProhibited,
        }),
      );
    expect(stoppingFacts(actual)).toEqual(stoppingFacts(q.after));
    expect(
      actual.subroutines.filter((s) => s.type === "end_the_run"),
    ).toHaveLength(1 + copies);
    expect(applied.state.cardInstances[f.ice]!.counters?.strain).toBe(1);
    expect(
      replayEvents(state, applied.state.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(applied.state),
    });
    const wrongCount = structuredClone(q);
    if (!wrongCount.afterExchange?.complete)
      throw Error("Missing native break exchange");
    wrongCount.afterExchange.hardEndTheRunSubroutineCount = 1;
    expect(() => validateCurrentEncounterStrengthQuote(wrongCount)).toThrow(
      "invalid_current_encounter_strength_quote",
    );
  },
);
