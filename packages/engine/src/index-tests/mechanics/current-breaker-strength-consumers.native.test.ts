import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  installRunnerProgramForTest,
  putCorpRootInRemote,
  putCorpIceOnServer,
  toRunnerTurn,
  v199CardReleaseGame,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { markusFixture } from "../../../../../tests/chrysalid-matrix/markus-sysop/fixture";
import {
  trioFixture,
  enterTrioEncounter,
  useTrioAction,
} from "../../../../../tests/cards/breaker-trio/fixture";
import { runnerCurrentEncounterBreakerStrength } from "../../game/run/encounter-actions";
import { runnerEncounterActionHostForState } from "../../game/engine-runtime-internal/runtime-port-bindings";
import { visibleOwnCard } from "../../game/view/card-view";
import type { GameState } from "@netgrid/shared";

function sameReplay(initial: GameState, end: GameState) {
  const replay = replayEvents(
    initial,
    end.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(end));
  for (const side of ["runner", "corp"] as const) {
    const events = (state: GameState) =>
      getPlayerView(state, side).publicEvents.filter(
        (e) => e.stateVersionAfter > initial.stateVersion,
      );
    expect(events(replay.state)).toEqual(events(end));
  }
}

it.each([0, -1])(
  "keeps the native arrival sweep distinct at a visible strength of %i",
  (strength) => {
    const f = markusFixture({ install: false });
    f.state.cardInstances[f.breaker]!.strengthModifier +=
      strength - visibleOwnCard(f.state, f.breaker).strength!;
    const initial = structuredClone(f.state);
    expect(visibleOwnCard(initial, f.breaker).strength).toBe(strength);
    const end = apply(
      initial,
      "runner",
      (a) => a.type === "install_card" && a.source === f.markus,
    );
    expect(end.runner.rig.programs.includes(f.breaker)).toBe(strength === 0);
    expect(end.runner.heap.includes(f.breaker)).toBe(strength < 0);
    for (const side of ["runner", "corp"] as const) {
      const effects =
        getPlayerView(end, side).publicEvents.at(-1)?.publicPayload
          .resolvedEffects ?? [];
      expect(
        effects
          .filter((e) => e.reason === "negative_installed_breaker_trashed")
          .map((e) => e.amount),
      ).toEqual(strength < 0 ? [strength] : []);
    }
    sameReplay(initial, end);
  },
);

it("retains a zero-strength encounter breaker and trashes it only after the actual run stops", () => {
  const f = trioFixture([664, 1059, 664], "Wall of Static", 2);
  let state = useTrioAction(
    f.state,
    (a) => a.type === "pump_breaker" && a.source === f.ids[0],
  );
  state = useTrioAction(
    state,
    (a) => a.type === "break_subroutine" && a.source === f.ids[0],
  );
  state = useTrioAction(state, (a) => a.type === "continue_run");
  state = enterTrioEncounter(state);
  // Controlled synthetic starting position before the two native actions.
  state.cardInstances[f.ids[0]!]!.counters = { breaker_strength_penalty: 3 };
  const initial = structuredClone(state),
    target = f.ids[0]!;
  expect(visibleOwnCard(state, target).strength).toBe(-1);
  expect(
    runnerCurrentEncounterBreakerStrength(
      runnerEncounterActionHostForState(state),
      target,
      state.run!.encounteredIceId!,
    ),
  ).toBe(0);
  const credits = state.runner.credits;
  state = useTrioAction(
    state,
    (a) => a.type === "pump_breaker" && a.source === f.ids[2],
  );
  expect(state.runner.credits).toBe(credits - 2);
  expect(state.runner.rig.programs).toContain(target);
  expect(state.run?.phase).toBe("encounter_ice");
  state = useTrioAction(state, (a) => a.type === "continue_run");
  expect(state.runner.heap).toContain(target);
  expect(state.run).toBeUndefined();
  for (const side of ["runner", "corp"] as const) {
    const effect = getPlayerView(state, side)
      .publicEvents.at(-1)
      ?.publicPayload.resolvedEffects?.find(
        (e) => e.reason === "negative_installed_breaker_trashed",
      );
    expect(effect).toMatchObject({ amount: -1, cardDefinitionId: 664 });
  }
  sameReplay(initial, state);
});

it("publishes the actual strength after a paid Worm pump resumes from a declined reaction", () => {
  let state = toRunnerTurn(v199CardReleaseGame("strength-reader-paid-decline"));
  state.runner.credits = 20;
  state.corp.credits = 20;
  const worm = installRunnerProgramForTest(state, 286);
  const aardvark = putCorpRootInRemote(state, 561);
  const wall = putCorpIceOnServer(state, "r1", 491);
  state.cardInstances[wall]!.rezzed = true;
  state.cardInstances[wall]!.faceup = true;
  const initial = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  state = apply(
    state,
    "corp",
    (a) => a.type === "decline_rez" && a.payload?.runRootRezPass !== true,
  );
  expect(state.run?.phase).toBe("encounter_ice");
  state = apply(
    state,
    "runner",
    (a) => a.type === "pump_breaker" && a.payload?.breakerId === worm,
  );
  expect(state.runner.credits).toBe(17);
  expect(state.pendingChoice?.source).toContain("v199.aardvark");
  state = applyChoice(state, "corp", "decline");
  expect(state.cardInstances[aardvark]?.rezzed).toBe(false);
  expect(state.runner.credits).toBe(17);
  expect(visibleOwnCard(state, worm).strength).toBe(3);
  for (const side of ["runner", "corp"] as const) {
    const payload = getPlayerView(state, side).publicEvents.at(
      -1,
    )!.publicPayload;
    expect(payload.resumedBreaker).toEqual({
      kind: "strength",
      breakerDefinitionId: 286,
      amount: 1,
      duration: "current_encounter",
      strengthAfter: 3,
    });
    expect(payload.breakerCreditsPaid).toBeUndefined();
  }
  sameReplay(initial, state);
});
