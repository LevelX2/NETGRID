import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { afterEach, expect, it } from "vitest";
import { expectedRunExecutor } from "../../test-fixtures/expected-plan-id.test-support";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { inputAfterRunnerRunAction } from "../../actions/runner-run-action-quote";
import {
  ONR_V1_RUNNER_DECK,
  setCardCounterForTest,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { gladiatorEncounter } from "../../../../../tests/cards/gladiator-2-0/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);
const cards = [
  ...ONR_V1_RUNNER_DECK.cards.map(({ id, quantity }) => ({
    cardId: id,
    quantity,
  })),
  ...[1184, 248, 276].map((cardId) => ({ cardId, quantity: 1 })),
];

it.each(
  [false, true].flatMap((temporary) =>
    [
      { amount: 1, credits: 2, other: false },
      { amount: 2, credits: 4, other: false },
      { amount: 1, credits: 1, other: false },
      { amount: 1, credits: 3, other: true },
      { amount: 0, credits: 2, other: false },
    ].map((s) => ({ ...s, temporary })),
  ),
)(
  "plans the actual Labyrinth packet after Icepick leaves (Dreff $temporary, $amount RIP, other $other, $credits credits)",
  ({ temporary, amount, credits, other }) => {
    const f = gladiatorEncounter({
      contest: true,
      definitionId: 1125,
      rezCost: 8,
      breakerDefinitionId: 1184,
      temporary,
      credits,
      caseId: "return-" + amount + "-" + other,
      configure(s, _, b) {
        if (amount) setCardCounterForTest(s, b, "rip", amount);
        if (other)
          setCardCounterForTest(
            s,
            s.runner.rig.programs.find(
              (i) => i !== b && s.cardInstances[i]!.definitionId === 248,
            )!,
            "rip",
            1,
          );
      },
    });
    const inputFor = (s: typeof f.encounter) =>
      buildAiDecisionInput(s, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: "labyrinth-icepick",
          side: "runner",
          cards,
        },
      });
    const play = (s: typeof f.encounter, id: string) => {
      const r = applyAction(s, {
        matchId: s.matchId,
        side: "runner",
        actionId: id,
        clientKnownStateVersion: s.stateVersion,
        idempotencyKey: "return-" + s.stateVersion + "-" + id,
      });
      if (!r.ok) throw Error(r.error.message);
      return r.state;
    };
    const verify = (s: typeof f.encounter) => {
      expect(validateGameState(s)).toMatchObject({ ok: true });
      const r = replayEvents(
        f.before,
        s.eventLog.slice(f.before.eventLog.length),
      );
      expect(r.ok).toBe(true);
      expect(r.actualFinalStateHash).toBe(hashState(s));
    };
    const input = inputFor(f.encounter);
    expect(JSON.stringify(input)).not.toContain(f.secondCopy);
    const price = 1 + amount + Number(other);
    const cuts = input.legalActions.filter(
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
    expect(cuts).toHaveLength(credits >= price ? 2 : 0);
    const needsCut = amount > 0 && !other && credits >= price;
    const wins = amount === 0 || needsCut;
    const pass = input.legalActions.find((a) => a.type === "continue_run")!;
    const first = chooseAiAction(input);
    const trace = first.decisionDebug?.planFirstDecision;
    expect(trace?.selectedStep?.stepId).toBeTruthy();
    expect(trace).toMatchObject({
      leafExecutorInstanceId: expectedRunExecutor(input),
      selectedPlan: { moduleId: "runner.convert_run_window" },
      route: {
        stepId: trace?.selectedStep?.stepId,
        actionId: first.actionId,
        stateVersion: f.encounter.stateVersion,
        actionType: needsCut ? "break_subroutine" : "continue_run",
      },
    });
    if (needsCut) expect(cuts.map((a) => a.actionId)).toContain(first.actionId);
    else expect(first.actionId).toBe(pass.actionId);
    let chosen = f.encounter;
    for (let i = 0; i < 12 && chosen.run && !chosen.winner; i++) {
      const d = i === 0 ? first : chooseAiAction(inputFor(chosen));
      expect(d).toMatchObject({ timeoutUsed: false, fallbackUsed: false });
      chosen = play(chosen, d.actionId!);
    }
    expect(chosen.winner).toBe(wins ? "runner" : null);
    expect(chosen.runner.scoreArea.includes(f.agenda!)).toBe(wins);
    expect(chosen.runner.credits).toBe(needsCut ? credits - price : credits);
    expect(chosen.runner.grip.includes(f.breaker)).toBe(needsCut);
    expect(chosen.run).toBeUndefined();
    verify(chosen);
    if (amount > 0) {
      const declined = play(f.encounter, pass.actionId);
      expect(declined.run).toBeUndefined();
      expect(declined.winner).toBeNull();
      verify(declined);
    }
    for (const cut of cuts) {
      const once = play(f.encounter, cut.actionId);
      expect(once.runner.grip).toContain(f.breaker);
      expect(once.runner.credits).toBe(credits - price);
      const actual = getPlayerView(once, "runner").run!.encounteredIce!
        .effectiveRunQuote!;
      expect(
        actual.subroutines.map((s) => s.runnerIcebreakerCounterConditionMet),
      ).toEqual([other, other]);
      const projected = inputAfterRunnerRunAction(input, cut);
      const projectedQuote = projected?.after?.playerView.run?.encounteredIce?.effectiveRunQuote;
      const quoteFacts = (quote: typeof actual) => ({
        iceInstanceId: quote.iceInstanceId,
        iceDefinitionId: quote.iceDefinitionId,
        effectiveStrength: quote.effectiveStrength,
        iceGeometry: quote.iceGeometry,
        breakSubroutineAdditionalCostPerSubroutine: quote.breakSubroutineAdditionalCostPerSubroutine,
        breakSubroutineCostSourceDefinitionIds: quote.breakSubroutineCostSourceDefinitionIds,
        subroutines: quote.subroutines.map((routine) => ({
          id: routine.id,
          type: routine.type,
          runnerIcebreakerCounterConditionMet: routine.runnerIcebreakerCounterConditionMet,
          additionalBreakCost: routine.additionalBreakCost,
        })),
      });
      expect(quoteFacts(projectedQuote!)).toEqual(
        quoteFacts(inputFor(once).playerView.run?.encounteredIce?.effectiveRunQuote!),
      );
      expect(
        projected?.after?.playerView.own.rig?.some(
          (c) => c.instanceId === f.breaker,
        ),
      ).toBe(false);
      if (temporary && needsCut) {
        const invalid = structuredClone(input);
        const offered = invalid.legalActions.find(
          (a) => a.actionId === cut.actionId,
        )!;
        const quote = offered.runnerRunActionQuote;
        if (!quote?.complete || !quote.encounterAfter?.temporaryIceRunQuote)
          throw Error("missing temporary encounter");
        quote.encounterAfter.temporaryIceRunQuote.iceInstanceId = f.secondCopy;
        expect(() => inputAfterRunnerRunAction(invalid, offered)).toThrow(
          "runner_run_action_quote_invalid",
        );
        delete offered.runnerRunActionQuote;
        expect(() => inputAfterRunnerRunAction(invalid, offered)).toThrow(
          "runner_breaker_source_quote_missing",
        );
      }
      const continued = play(
        once,
        inputFor(once).legalActions.find((a) => a.type === "continue_run")!
          .actionId,
      );
      expect(Boolean(continued.run)).toBe(!other);
      verify(continued);
    }
  },
);
