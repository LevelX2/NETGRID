import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type PlayerAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { roberto, robertoFixture } from "../../../../../tests/cards/roberto-obvious-hacker/fixture";
import { insideInformation, preventSubroutine } from "../../../../../tests/cards/inside-information/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { canVisibleBreakerBreakQuotedSubroutines } from "../../run-analysis/visible-run-breaker-path";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it("keeps the effective copied Trace unbreakable in the native input and chooses real prevention", () => {
  const f = robertoFixture(), state = f.copied;
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "runner", deckSnapshotId: "roberto-native",
      cards: [...DEMO_DECKS.demo_runner_001.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
        { cardId: insideInformation, quantity: 1 }, { cardId: roberto, quantity: 1 }],
    },
  });
  const ice = input.playerView.run!.encounteredIce!;
  const breaker = input.playerView.own.rig!.find((c) => c.instanceId === f.raptor)!;
  expect(ice.effectiveRunQuote?.subroutines[0]).toMatchObject({ type: "initiate_trace", runnerBreakProhibited: true });
  expect(canVisibleBreakerBreakQuotedSubroutines({ breaker, ice, subroutines: ice.effectiveRunQuote!.subroutines })).toBe(false);
  const actions = getLegalActions(state, "runner");
  expect(actions.some((a) => a.type === "break_subroutine")).toBe(false);
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  const offer = actions.find((a) => a.actionId === decision.actionId)!;
  expect(offer.payload?.runnerAbility).toBe(preventSubroutine);
  const execute = (actionId: string, selectedChoices?: PlayerAction["selectedChoices"]) => {
    const result = applyAction(state, { matchId: state.matchId, side: "runner", actionId,
      clientKnownStateVersion: state.stateVersion, ...(selectedChoices ? { selectedChoices } : {}) });
    if (!result.ok) throw Error(result.error.message);
    expect(replayEvents(state, result.state.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(result.state));
    return result.state;
  };
  const prevented = execute(offer.actionId, decision.selectedChoices);
  expect(prevented.run?.ignoredSubroutineIndexes).toEqual([0]);
  expect(prevented.run?.brokenSubroutineIndexes).toEqual([]);
  const alternative = actions.find((a) => a.type === "continue_run" && a.payload?.encounterContinue === true)!;
  expect(execute(alternative.actionId).trace).toBeDefined();
});
