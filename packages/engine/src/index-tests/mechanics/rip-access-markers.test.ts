import { expect, it } from "vitest";
import { getPlayerView, hashState, replayEvents } from "../../index";
import {
  apply,
  applyChoice,
  cardCounterAmount,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  patternDevelopmentSetup,
  simonGravesSetup,
  startRdAccess,
} from "../../../../../tests/cards/rip-access/fixture";

it.each([false, true])(
  "Pattern Development marks each installed breaker for each accessed copy (breakers %s)",
  (withBreakers) => {
    const { state, breakers, nonBreaker } =
      patternDevelopmentSetup(withBreakers);
    expect(
      getPlayerView(state, "runner")
        .publicEvents.flatMap((e) => e.publicPayload.resolvedEffects ?? [])
        .some((e) => e.sourceDefinitionId === 1107),
    ).toBe(false);
    let next = startRdAccess(state);
    const amount = (id: string) => cardCounterAmount(next, id, "rip");
    for (let n = 1; n <= 2; n++) {
      for (const side of ["corp", "runner"] as const) {
        const effects =
          getPlayerView(next, side).publicEvents.at(-1)?.publicPayload
            .resolvedEffects ?? [];
        expect(
          effects.filter((effect) => effect.sourceDefinitionId === 1107),
        ).toMatchObject(
          withBreakers
            ? [
                {
                  cardDefinitionId: 226,
                  counterType: "rip",
                  addedCounterAmount: 1,
                  remainingCounters: n + 1,
                },
                {
                  cardDefinitionId: 248,
                  counterType: "rip",
                  addedCounterAmount: 1,
                  remainingCounters: n,
                },
              ]
            : [
                {
                  counterType: "rip",
                  addedCounterAmount: 0,
                  reason: "rip_access_no_targets",
                },
              ],
        );
      }
      expect(breakers.map(amount)).toEqual(withBreakers ? [n + 1, n] : []);
      expect(amount(nonBreaker)).toBe(0);
      if (n === 1) {
        next = apply(next, "runner", (a) => a.type === "steal_agenda");
        next = startRdAccess(next);
      }
    }
    expect(
      replayEvents(state, next.eventLog.slice(state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  },
);

it.each([false, true])(
  "Simon Graves marks only if actually rezzed before access (%s)",
  (rezzed) => {
    const { state, breaker, source } = simonGravesSetup(rezzed);
    expect(state.corp.credits).toBe(rezzed ? 2 : 7);
    const before = getPlayerView(state, "runner")
      .servers.find((s) => s.id === "r1")
      ?.root.find((c) => c.instanceId === source);
    expect(before?.definitionId).toBe(rezzed ? 1177 : undefined);
    const next = startRdAccess(state, "r1");
    expect(cardCounterAmount(next, breaker, "rip")).toBe(rezzed ? 1 : 0);
    for (const side of ["corp", "runner"] as const) {
      const effects =
        getPlayerView(next, side).publicEvents.at(-1)?.publicPayload
          .resolvedEffects ?? [];
      expect(
        effects.filter((effect) => effect.sourceDefinitionId === 1177),
      ).toMatchObject(
        rezzed
          ? [
              {
                cardDefinitionId: 226,
                counterType: "rip",
                addedCounterAmount: 1,
                remainingCounters: 1,
              },
            ]
          : [],
      );
    }
    expect(
      replayEvents(state, next.eventLog.slice(state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  },
);

it.each([false, true])(
  "RIP Database applies a global strength bonus and opens one public target only when rezzed (%s)",
  (rezzed) => {
    const { state, breaker, second, ripIce, regularIce } = simonGravesSetup(
      rezzed,
      1169,
    );
    const currentStrength = (id: string) => {
      const started = apply(
        state,
        "runner",
        (a) =>
          a.type === "start_run" &&
          a.payload?.serverId === (id === ripIce ? "rd" : "hq"),
      );
      const next = apply(
        started,
        "corp",
        (a) => a.type === "rez_ice" && a.source === id,
      );
      return getPlayerView(next, "runner")
        .servers.flatMap((server) => server.ice)
        .find((card) => card.instanceId === id)?.effectiveRunQuote
        ?.encounterStrength;
    };
    expect(currentStrength(ripIce)).toBe(rezzed ? 1 : 0);
    expect(currentStrength(regularIce)).toBe(6);
    let next = startRdAccess(state, "r1");
    if (rezzed) {
      const choice = next.pendingChoice!;
      expect(choice).toMatchObject({
        side: "corp",
        visibility: "public",
        minSelections: 1,
        maxSelections: 1,
      });
      expect(choice.options.map((o) => o.value).sort()).toEqual(
        [breaker, second].sort(),
      );
      expect(cardCounterAmount(next, second!, "rip")).toBe(0);
      next = applyChoice(next, "corp", `card_${second}`);
      expect(cardCounterAmount(next, second!, "rip")).toBe(1);
      expect(next.pendingChoice).toBeUndefined();
    } else {
      expect(next.pendingChoice).toBeUndefined();
      expect(cardCounterAmount(next, second!, "rip")).toBe(0);
    }
    expect(cardCounterAmount(next, breaker, "rip")).toBe(0);
    expect(
      replayEvents(state, next.eventLog.slice(state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  },
);
