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
  applyChoice,
  cardCounterAmount,
  setCardCounterForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { vortexEncounter } from "../../../../../tests/cards/possibility-vortex/fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { publicInstallationOf } from "../../game/state/public-installation";

it.each(
  [false, true].flatMap((temporary) =>
    [0, 1, 3].map((amount) => ({ temporary, amount })),
  ),
)(
  "targets exactly one public breaker only with prior RIP ($amount, Dreff $temporary)",
  ({ temporary, amount }) => {
    const { before, encounter, ice, breaker, secondBreaker, secondCopy } =
      vortexEncounter({ temporary, amount });
    expect(encounter.corp.credits).toBe(0);
    for (const side of ["corp", "runner"] as const) {
      const shown = getPlayerView(encounter, side);
      if (side === "runner")
        expect(JSON.stringify(shown)).not.toContain(secondCopy);
      const quote = shown.run?.encounteredIce?.effectiveRunQuote;
      expect(quote?.encounterStrength ?? quote?.effectiveStrength).toBe(amount);
      expect(quote?.subroutines[0]?.runnerIcebreakerCounterConditionMet).toBe(
        amount > 0,
      );
    }
    const opening = apply(
      encounter,
      "runner",
      (a) => a.type === "continue_run",
    );
    if (amount === 0) {
      expect(opening.pendingChoice).toBeUndefined();
      expect(opening.run).toBeUndefined();
      expect(cardCounterAmount(opening, breaker, "rip")).toBe(0);
      expect(cardCounterAmount(opening, secondBreaker, "rip")).toBe(0);
      return;
    }
    const baseChoice = opening.pendingChoice!;
    expect(baseChoice.side).toBe("corp");
    expect(getPlayerView(opening, "runner").pendingChoice).toBeUndefined();
    const targets = [breaker, secondBreaker];
    expect(baseChoice.options.map((o) => o.value).sort()).toEqual([...targets].sort());
    const references = targets.map((id) => publicInstallationOf(opening, id));
    expect(new Set(references).size).toBe(targets.length);
    for (const reference of references) expect(targets).not.toContain(reference);
    const visible = getPlayerView(opening, "corp").pendingChoice;
    expect(visible?.options.map((o) => o.value).sort()).toEqual(
      [...references].sort(),
    );
    expect(new Set(visible?.options.map((o) => o.label)).size).toBe(1);
    const numbered = buildMatchPlayerOffer(getPlayerView(opening, "corp"));
    const offer = numbered.legalActions.find(
      (a) => a.type === "resolve_choice",
    )!;
    expect(offer).toBeDefined();
    for (const target of targets) {
      const reference = publicInstallationOf(opening, target);
      const option = numbered.pendingChoice!.options.find(
        (o) => o.value === reference,
      )!;
      expect(typeof option.id).toBe("number");
      const binding = bindMatchActionOffer(opening, {
        matchId: opening.matchId,
        side: "corp",
        actionId: offer.actionId,
        clientKnownStateVersion: opening.stateVersion,
        clientKnownMatchVersion: 1,
        idempotencyKey: "vortex-numbered-" + option.id,
        selectedChoices: {
          choiceId: numbered.pendingChoice!.choiceId,
          selectedOptionIds: [option.id],
        },
      });
      if (!("action" in binding)) throw Error(binding.errorCode);
      const unknownTarget = structuredClone(opening);
      removeFromAllZones(unknownTarget, target);
      expect(applyAction(unknownTarget, binding.action).ok).toBe(false);
      const noCounter = structuredClone(opening);
      setCardCounterForTest(noCounter, breaker, "rip", 0);
      setCardCounterForTest(noCounter, secondBreaker, "rip", 0);
      expect(applyAction(noCounter, binding.action).ok).toBe(false);
      const result = applyAction(opening, binding.action);
      if (!result.ok) throw Error(result.error.message);
      for (const id of [breaker, secondBreaker])
        expect(cardCounterAmount(result.state, id, "rip")).toBe(
          cardCounterAmount(opening, id, "rip") + Number(id === target),
        );
      expect(
        applyAction(result.state, {
          ...binding.action,
          idempotencyKey: "vortex-replay-choice",
        }).ok,
      ).toBe(false);
      const finished = apply(
        result.state,
        "runner",
        (a) => a.type === "continue_run",
      );
      expect(finished.run).toBeUndefined();
      if (temporary) expect(finished.corp.archives).toContain(ice);
      const replay = replayEvents(
        before,
        finished.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(finished));
    }
  },
);

it("awards the chosen subroutine marker before the independently earned encounter mark", () => {
  const { before, encounter, breaker, secondBreaker } = vortexEncounter({
    amount: 1,
    credits: 2,
  });
  const pumped = apply(
    encounter,
    "runner",
    (a) => a.type === "pump_breaker" && a.source === breaker,
  );
  const broken = apply(
    pumped,
    "runner",
    (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 1,
  );
  expect(broken.runner.credits).toBe(0);
  const choice = apply(broken, "runner", (a) => a.type === "continue_run");
  expect(cardCounterAmount(choice, breaker, "rip")).toBe(0);
  const resolved = applyChoice(choice, "corp", "card_" + breaker);
  expect(cardCounterAmount(resolved, breaker, "rip")).toBe(1);
  const passed = apply(resolved, "runner", (a) => a.type === "continue_run");
  expect(cardCounterAmount(passed, breaker, "rip")).toBe(2);
  expect(cardCounterAmount(passed, secondBreaker, "rip")).toBe(1);
  expect(passed.run).toBeDefined();
  expect(
    replayEvents(before, passed.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(passed));
});
