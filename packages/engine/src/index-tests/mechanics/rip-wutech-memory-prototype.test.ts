import { addInstalledRunnerProgramForTest } from "../../test-fixtures/index-test-helpers";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  wutech,
  wutechEncounter,
  wutechInstallFixture,
  wutechDeckReplacementFixture,
} from "../../../../../tests/cards/wutech-memory-prototype/fixture";
import { icepick } from "../../../../../tests/cards/icepick-prototype/fixture";
function breakWith(f: ReturnType<typeof wutechEncounter>, source: string) {
  return apply(
    f.encounter,
    "runner",
    (a) =>
      a.type === "break_subroutine" &&
      a.source === source &&
      a.payload?.subroutineIndex === 1,
  );
}
it("installs for zero, gains one credit and adds two effective MU without changing the base memory", () => {
  const f = wutechInstallFixture();
  const next = f.install();
  const offer = getLegalActions(f.state, "runner").find((a) => a.type === "install_card" && a.source === f.prototype)!;
  expect(offer.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(0);
  expect(next.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(next.runner.credits).toBe(f.state.runner.credits + 1);
  expect(next.runner.memoryLimit).toBe(f.state.runner.memoryLimit);
  expect(runnerMemoryLimit(next)).toBe(runnerMemoryLimit(f.state) + 2);
  expect(next.runner.rig.hardware).toContain(f.prototype);
  expect(
    replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
});
it("trashes each active same-title copy when Icepick returns to hand, but not when an ordinary breaker stays installed", () => {
  const f = wutechEncounter({ copies: 2 });
  const current = breakWith(f, f.breaker);
  expect(current.runner.grip).toContain(f.breaker);
  expect(current.runner.heap).toEqual(expect.arrayContaining(f.prototypes));
  expect(runnerMemoryLimit(current)).toBe(runnerMemoryLimit(f.encounter) - 4);
  const other = breakWith(f, f.secondBreaker!);
  expect(other.runner.rig.hardware).toEqual(
    expect.arrayContaining(f.prototypes),
  );
  for (const side of ["corp", "runner"] as const) {
    const payload = getPlayerView(current, side).publicEvents.at(
      -1,
    )!.publicPayload;
    expect(
      payload.resolvedEffects?.filter(
        (e) => e.reason === "another_runner_installation_left_play",
      ),
    ).toEqual(
      f.prototypes.map(() => {
        return expect.objectContaining({
          kind: "trash_card",
          sourceDefinitionId: icepick,
          cardDefinitionId: wutech,
        });
      }),
    );
  }
  expect(
    replayEvents(
      f.encounter,
      current.eventLog.slice(f.encounter.eventLog.length),
    ).actualFinalStateHash,
  ).toBe(hashState(current));
});
it("uses ordinary trash prevention on the reaction, rather than cancelling the original return", () => {
  const f = wutechEncounter({ protect: true });
  const offered = breakWith(f, f.breaker);
  expect(offered.runner.grip).toContain(f.breaker);
  expect(offered.runner.rig.hardware).toContain(f.prototypes[0]);
  const choice = offered.pendingChoice!;
  const opt = choice.options.find(
    (o) => o.id !== "pass" && o.selectable !== false,
  );
  expect(opt).toBeDefined();
  const action = getLegalActions(offered, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  const choices = { choiceId: choice.choiceId, selectedOptionIds: [opt!.id] };
  const r = applyAction(offered, {
    matchId: offered.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: offered.stateVersion,
    idempotencyKey: "wutech-prevent",
    selectedChoices: choices,
  });
  if (!r.ok) throw Error(r.error.message);
  let final = r.state;
  if (final.pendingChoice) {
    const targetChoice = final.pendingChoice;
    const target = targetChoice.options.find(
      (o) =>
        o.value === f.prototypes[0] ||
        o.metadata?.targetCardInstanceId === f.prototypes[0],
    );
    if (!target) throw Error(JSON.stringify(targetChoice.options));
    const a = getLegalActions(final, "runner").find(
      (x) => x.type === "resolve_choice",
    )!;
    const outcome = applyAction(final, {
      matchId: final.matchId,
      side: "runner",
      actionId: a.actionId,
      clientKnownStateVersion: final.stateVersion,
      idempotencyKey: "wutech-prevent-target",
      selectedChoices: {
        choiceId: targetChoice.choiceId,
        selectedOptionIds: [target.id],
      },
    });
    if (!outcome.ok) throw Error(outcome.error.message);
    final = outcome.state;
  }
  expect(final.runner.grip).toContain(f.breaker);
  expect(final.runner.rig.hardware).toContain(f.prototypes[0]);
  expect(final.runner.heap).toContain(f.shield);
  expect(
    replayEvents(f.encounter, final.eventLog.slice(f.encounter.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(final));
});
it("reacts to the old installed deck actually leaving, not to the deck card leaving the grip", () => {
  const f = wutechDeckReplacementFixture();
  const install = (state: typeof f.state, id: string) =>
    apply(state, "runner", (a) => a.source === id && a.type === "install_card");
  const old = install(f.state, f.oldDeck);
  const awake = install(old, f.prototype);
  expect(awake.runner.rig.hardware).toContain(f.prototype);
  const replaced = install(awake, f.newDeck);
  expect(replaced.runner.rig.hardware).toContain(f.newDeck);
  expect(replaced.runner.heap).toEqual(
    expect.arrayContaining([f.oldDeck, f.prototype]),
  );
});

it("returns to the ordinary memory checkpoint if leaving hardware removes used memory", () => {
  const f = wutechEncounter({ copies: 2 });
  for (let i = 0; i < 4; i++)
    addInstalledRunnerProgramForTest(
      f.encounter,
      276,
      `post-departure-memory-${i}`,
    );
  f.encounter.runner.memoryUsed = 6;
  const state = breakWith(f, f.breaker);
  expect(state.runner.memoryUsed).toBe(5);
  expect(runnerMemoryLimit(state)).toBe(4);
  expect(state.pendingChoice?.source).toMatch(
    /^runner\.checkpoint_memory_cleanup:1:/,
  );
});
