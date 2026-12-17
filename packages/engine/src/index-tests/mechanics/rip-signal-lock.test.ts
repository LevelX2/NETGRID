import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { bindMatchActionOffer } from "../../game/player-offer";
import {
  apply,
  cardCounterAmount,
  setCardCounterForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { signalLockEncounter } from "../../../../../tests/cards/signal-lock/fixture";
import { runJackOutAdditionalCost } from "../../game/run/run-duration-payment";

it.each([0, 2])(
  "assesses the actual numbered jack-out at the post-encounter count (%i initial)",
  (amount) => {
    const fee = amount + 1;
    const { before, encounter, outerIce, breaker } = signalLockEncounter({
      amount,
      credits: 2 + fee,
      inner: true,
    });
    expect(encounter.run?.encounteredIceId).toBe(outerIce);
    for (const side of ["corp", "runner"] as const) {
      const quote = getPlayerView(encounter, side).run?.encounteredIce
        ?.effectiveRunQuote;
      expect(quote?.subroutines[0]).toMatchObject({
        type: "set_run_jack_out_additional_cost",
        amount,
      });
    }
    const broken = apply(
      encounter,
      "runner",
      (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 1,
    );
    expect(cardCounterAmount(broken, breaker, "rip")).toBe(
      amount ? amount - 1 : 0,
    );
    const passed = apply(broken, "runner", (a) => a.type === "continue_run");
    expect(passed.run?.jackOutRipMultiplierForRun).toBe(1);
    expect(passed.run?.jackOutAdditionalCostForRun ?? 0).toBe(0);
    expect(cardCounterAmount(passed, breaker, "rip")).toBe(amount || 1);
    expect(passed.runner.credits).toBe(fee);
    expect(runJackOutAdditionalCost(passed.run!, passed)).toBe(fee);
    const view = getPlayerView(passed, "runner");
    const numbered = buildMatchPlayerOffer(view).legalActions.find(
      (a) => a.type === "jack_out",
    )!;
    expect(numbered?.costs).toEqual([{ credits: fee }]);
    const binding = bindMatchActionOffer(passed, {
      matchId: passed.matchId,
      side: "runner",
      actionId: numbered.actionId,
      clientKnownStateVersion: passed.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: "signal-lock-numbered-jackout",
    });
    if (!("action" in binding)) throw Error(binding.errorCode);
    const changed = structuredClone(passed);
    setCardCounterForTest(changed, breaker, "rip", (amount || 1) + 1);
    expect(
      getPlayerView(changed, "runner").legalActions.some(
        (a) => a.type === "jack_out",
      ),
    ).toBe(false);
    expect(applyAction(changed, binding.action).ok).toBe(false);
    const stopped = applyAction(passed, binding.action);
    if (!stopped.ok) throw Error(stopped.error.message);
    expect(stopped.state.runner.credits).toBe(0);
    expect(stopped.state.run).toBeUndefined();
    expect(
      replayEvents(before, stopped.state.eventLog.slice(before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(stopped.state));
  },
);

it.each([false, true])(
  "keeps the independent Runende and cleans up the dynamic cost (Dreff %s)",
  (temporary) => {
    const { before, encounter, ice } = signalLockEncounter({
      amount: 2,
      temporary,
      credits: 0,
    });
    expect(encounter.corp.credits).toBe(0);
    const ended = apply(encounter, "runner", (a) => a.type === "continue_run");
    expect(ended.run).toBeUndefined();
    expect(ended.runner.credits).toBe(0);
    if (temporary) expect(ended.corp.archives).toContain(ice);
    const replay = replayEvents(
      before,
      ended.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(ended));
  },
);
