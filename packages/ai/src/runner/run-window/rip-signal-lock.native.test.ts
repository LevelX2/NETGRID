import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  signalLockEncounter,
  signalLockRunnerDeck,
} from "../../../../../tests/cards/signal-lock/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each(
  [false, true].flatMap((temporary) =>
    [1, 2].map((credits) => ({ temporary, credits })),
  ),
)(
  "preserves the winning line rather than paying to break a jack-out fee ($credits credits, Dreff $temporary)",
  ({ temporary, credits }) => {
    const { before, encounter, agenda, breaker, ice } = signalLockEncounter({
      amount: 2,
      contest: true,
      temporary,
      credits,
    });
    const input = buildAiDecisionInput(encounter, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "signal-lock-terminal",
        side: "runner",
        cards: signalLockRunnerDeck,
      },
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const stop = input.legalActions.find((a) => a.type === "continue_run")!;
    const cuts = input.legalActions.filter(
      (a) => a.type === "break_subroutine",
    );
    const execute = (state: typeof encounter, id: string) => {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: id,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "signal-ai-" + id,
      });
      if (!result.ok) throw Error(result.error.message);
      return result.state;
    };
    if (credits < 2) {
      expect(cuts).toHaveLength(0);
      expect(decision.actionId).toBe(stop.actionId);
      const lost = execute(encounter, stop.actionId);
      expect(lost.run).toBeUndefined();
      expect(lost.runner.credits).toBe(1);
      return;
    }
    expect(encounter.run?.encounteredIceId).toBe(ice);
    const visibleIce = input.playerView.run?.encounteredIce;
    expect(visibleIce?.definitionId).toBe(1140);
    expect(visibleIce?.instanceId).not.toBe(ice);
    const nativeCuts = getLegalActions(encounter, "runner").filter(
      (a) => a.type === "break_subroutine" && a.source === breaker && a.payload?.iceId === ice,
    );
    expect(cuts.filter((a) => a.source === breaker && a.payload?.iceId === visibleIce?.instanceId).map((a) => a.actionId))
      .toEqual(nativeCuts.map((a) => a.actionId));
    const feeCut = cuts.find((a) =>
      a.source === breaker && a.payload?.iceId === visibleIce?.instanceId && a.payload?.subroutineIndex === 0,
    )!;
    const runEndCut = cuts.find((a) =>
      a.source === breaker && a.payload?.iceId === visibleIce?.instanceId && a.payload?.subroutineIndex === 1,
    )!;
    expect(decision.actionId).toBe(runEndCut.actionId);
    let won = execute(encounter, decision.actionId!);
    const brokenFee = execute(encounter, feeCut.actionId);
    const losingPass = getLegalActions(brokenFee, "runner").find(
      (a) => a.type === "continue_run",
    )!;
    const lost = execute(brokenFee, losingPass.actionId);
    expect(lost.run).toBeUndefined();
    expect(lost.runner.scoreArea).not.toContain(agenda);
    for (let i = 0; i < 10 && !won.winner && won.run; i++) {
      const options = getLegalActions(won, "runner");
      const action = [
        "steal_agenda",
        "access_card",
        "decline_trash",
        "continue_run",
      ]
        .map((type) => options.find((a) => a.type === type))
        .find((a) => a !== undefined);
      if (!action) throw Error("missing access continuation");
      won = execute(won, action.actionId);
    }
    expect(won.winner).toBe("runner");
    expect(won.runner.scoreArea).toContain(agenda);
    expect(won.runner.credits).toBe(0);
    for (const result of [won, lost]) {
      const replay = replayEvents(
        before,
        result.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(result));
    }
  },
);
