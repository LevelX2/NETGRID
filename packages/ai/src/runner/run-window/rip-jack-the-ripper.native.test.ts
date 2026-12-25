import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  apply,
  cardCounterAmount,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  jackRunnerDeck,
  jackEncounter,
} from "../../../../../tests/cards/jack-the-ripper/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";

it.each(
  [false, true].flatMap((temporary) =>
    [0, 2].map((amount) => ({ temporary, amount })),
  ),
)(
  "chooses the terminal line rather than a damage break ($amount per packet, Dreff $temporary)",
  ({ temporary, amount }) => {
    const { before, encounter, ice, breaker, agenda, secondCopy } =
      jackEncounter({ contest: true, credits: 6, temporary, amount });
    let state = encounter;
    for (let pump = 0; pump < 4; pump++)
      state = apply(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === breaker,
      );
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "jack-the-ripper",
        side: "runner",
        cards: jackRunnerDeck,
      },
    });
    expect(JSON.stringify(input)).not.toContain(secondCopy);
    const quote = input.playerView.run?.encounteredIce?.effectiveRunQuote;
    expect(quote?.subroutines[0]).toMatchObject({
      amount,
      type: "do_damage",
    });
    expect(
      quote?.subroutines[0]?.unbrokenRunEffect?.causesDamageOrProgramTrash ??
        false,
    ).toBe(amount > 0);
    expect(quote?.subroutines[1]).toMatchObject({
      amount,
      type: "do_damage",
      damageType: "core",
    });
    expect(
      quote?.subroutines[1]?.unbrokenRunEffect?.causesDamageOrProgramTrash ??
        false,
    ).toBe(amount > 0);
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const actions = getLegalActions(state, "runner");
    const breakActions = actions.filter((a) => a.type === "break_subroutine");
    const coreBreak = breakActions.find((a) =>
      a.source === breaker && a.payload?.iceId === ice && a.payload?.subroutineIndex === 1,
    )!;
    const runEndBreak = breakActions.find((a) =>
      a.source === breaker && a.payload?.iceId === ice && a.payload?.subroutineIndex === 2,
    )!;
    const play = (actionId: string) => {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "jack-the-ripper-" + actionId,
      });
      if (!result.ok) throw Error(result.error.message);
      return result.state;
    };
    expect(decision.actionId).toBe(runEndBreak.actionId);
    const chosen = play(runEndBreak.actionId);
    const alternative = play(coreBreak.actionId);
    const stopped = apply(
      alternative,
      "runner",
      (a) => a.type === "continue_run",
    );
    expect(stopped.run).toBeUndefined();
    expect(stopped.winner).toBeNull();
    expect(stopped.runner.credits).toBe(0);
    expect(stopped.runner.grip).toHaveLength(
      encounter.runner.grip.length - amount,
    );
    expect(stopped.runner.coreDamage).toBe(encounter.runner.coreDamage);
    expect(cardCounterAmount(chosen, breaker, "rip")).toBe(
      Math.max(0, amount - 1),
    );
    let passed = apply(chosen, "runner", (a) => a.type === "continue_run");
    expect(cardCounterAmount(passed, breaker, "rip")).toBe(Math.max(1, amount));
    expect(passed.runner.coreDamage).toBe(encounter.runner.coreDamage + amount);
    expect(passed.runner.credits).toBe(0);
    if (temporary) expect(passed.corp.archives).toContain(ice);
    for (let i = 0; i < 10 && !passed.winner && passed.run; i++) {
      const legal = getLegalActions(passed, "runner");
      const action = [
        "steal_agenda",
        "access_card",
        "decline_trash",
        "continue_run",
      ]
        .map((type) => legal.find((a) => a.type === type))
        .find((a) => a !== undefined);
      if (!action) throw Error("missing access continuation");
      passed = apply(passed, "runner", (a) => a.actionId === action.actionId);
    }
    expect(passed.runner.scoreArea).toContain(agenda);
    expect(passed.winner).toBe("runner");
    for (const result of [stopped, passed]) {
      const replay = replayEvents(
        before,
        result.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(result));
    }
  },
);

it("publishes variable damage hints for both packets without pretending one damage is guaranteed", async () => {
  const hints = (
    await import("../../../../../data/ai/card-spec-ai-hints-generated.json")
  ).default;
  for (const [id, count] of [
    [1121, 1],
    [1124, 2],
  ] as const) {
    const damage = hints.cards
      .find((card) => card.cardId === id)
      ?.hint.effects?.filter((effect) => effect.kind === "damage");
    expect(damage).toHaveLength(count);
    for (const effect of damage ?? []) {
      expect(effect).toMatchObject({ amountKind: "dynamic" });
      expect(effect).not.toHaveProperty("amount");
    }
  }
});

it.each([
  { amount: 3, contest: true },
  { amount: 2, contest: false },
])(
  "keeps normal damage mitigation without a survivable terminal access ($amount, $contest)",
  ({ amount, contest }) => {
    const { encounter, breaker, ice } = jackEncounter({
      amount,
      contest,
      credits: 6,
    });
    let state = encounter;
    for (let pump = 0; pump < 4; pump++)
      state = apply(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === breaker,
      );
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "jack-the-ripper-no-terminal-pass",
        side: "runner",
        cards: jackRunnerDeck,
      },
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const visibleIce = publicInstallationOf(state, ice);
    expect(input.playerView.run?.encounteredIce?.instanceId).toBe(visibleIce);
    const breakActions = input.legalActions.filter(
      (a) => a.type === "break_subroutine" && a.source === breaker && a.payload?.iceId === visibleIce,
    );
    const nativeBreaks = getLegalActions(state, "runner").filter(
      (a) => a.type === "break_subroutine" && a.source === breaker && a.payload?.iceId === ice,
    );
    expect(breakActions.map((a) => a.actionId)).toEqual(nativeBreaks.map((a) => a.actionId));
    const net = breakActions.find((a) => a.payload?.subroutineIndex === 0);
    const core = breakActions.find((a) => a.payload?.subroutineIndex === 1);
    const end = breakActions.find((a) => a.payload?.subroutineIndex === 2);
    expect(net).toBeDefined();
    expect(decision.actionId).toBe(core?.actionId);
    const resolve = (id: string) => {
      const broken = apply(state, "runner", (a) => a.actionId === id);
      return apply(broken, "runner", (a) => a.type === "continue_run");
    };
    const chosen = resolve(core!.actionId);
    const alternative = resolve(end!.actionId);
    expect(chosen.runner.coreDamage).toBe(state.runner.coreDamage);
    expect(chosen.run).toBeUndefined();
    if (contest) expect(alternative.winner).toBe("corp");
    else
      expect(alternative.runner.coreDamage).toBe(
        state.runner.coreDamage + amount,
      );
  },
);
