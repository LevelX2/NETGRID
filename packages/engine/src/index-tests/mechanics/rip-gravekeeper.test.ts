import { publicInstallationOf } from "../../game/state/public-installation";
import { expect, it } from "vitest";
import { getPlayerView, hashState, replayEvents } from "../../index";
import {
  apply,
  applyChoice,
  cardCounterAmount,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  gravekeeper,
  gravekeeperFixture,
} from "../../../../../tests/cards/gravekeeper/fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";

it.each([false, true])(
  "uses only the selected same-name copy, including advancement before and after rez (%s)",
  (rez) => {
    const f = gravekeeperFixture({ rez });
    expect(f.state.cardInstances[f.source]).toMatchObject({
      advancementCounters: 3,
      rezzed: rez,
    });
    const access = f.access();
    const choice = access.pendingChoice!;
    expect(choice).toMatchObject({
      sourceCardInstanceId: f.source,
      sourceCardDefinitionId: gravekeeper,
      visibility: "public",
      minSelections: 1,
      maxSelections: 1,
    });
    expect(new Set(choice.options.map((o) => o.label)).size).toBe(1);
    for (const [index, target] of f.targets.entries()) {
      const next = applyChoice(access, "corp", `card_${target}`);
      expect(f.targets.map((id) => cardCounterAmount(next, id, "rip"))).toEqual(
        index === 0 ? [4, 0] : [1, 3],
      );
      for (const side of ["corp", "runner"] as const) {
        expect(
          getPlayerView(next, side).publicEvents.at(-1)?.publicPayload
            .resolvedEffects,
        ).toContainEqual(
          expect.objectContaining({
            sourceDefinitionId: gravekeeper,
            counterMutation: expect.objectContaining({
              scope: expect.objectContaining({
                kind: "public_card",
                side: "runner",
                cardInstanceId:
                  side === "runner" ? target : publicInstallationOf(next, target),
              }),
            }),
            addedCounterAmount: 3,
            counterType: "rip",
          }),
        );
      }
      expect(
        replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(next));
      const done = apply(next, "runner", (a) => a.type === "decline_trash");
      const removed = apply(
        done,
        "runner",
        (a) =>
          a.payload?.runnerAbility === "remove_icebreaker_rip_counter" &&
          a.source === target,
      );
      expect(cardCounterAmount(removed, target, "rip")).toBe(
        index === 0 ? 3 : 2,
      );
    }
  },
);

it("has no pending target with no advancement or no installed breaker", () => {
  expect(
    gravekeeperFixture({ counters: 0 }).access().pendingChoice,
  ).toBeUndefined();
  expect(
    gravekeeperFixture({ copies: 0 }).access().pendingChoice,
  ).toBeUndefined();
});

it("rejects a stale bound count and a removed target without mutating its peer", () => {
  const f = gravekeeperFixture();
  const changed = f.access();
  changed.cardInstances[f.source]!.advancementCounters--;
  expect(() => applyChoice(changed, "corp", `card_${f.targets[1]}`)).toThrow();
  expect(cardCounterAmount(changed, f.targets[0]!, "rip")).toBe(1);
  const staleTarget = f.access();
  const id = f.targets[1]!;
  removeFromAllZones(staleTarget, id);
  staleTarget.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  staleTarget.runner.heap.push(id);
  expect(() => applyChoice(staleTarget, "corp", `card_${id}`)).toThrow();
  expect(cardCounterAmount(staleTarget, f.targets[0]!, "rip")).toBe(1);
});
