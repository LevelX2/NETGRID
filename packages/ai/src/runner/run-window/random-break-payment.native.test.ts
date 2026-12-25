import { createGameAfterSetup, getLegalActions } from "@netgrid/engine";
import { expect, it } from "vitest";
import { nativeInput, offered, apply } from "../../../../../tests/maintenance-window/final-support/fixture";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";
import { native577Step, replay577 } from "../../test-fixtures/meta-577.native.test-support";

it.each([[0, false], [11, false], [0, true]] as const)("compares the last toll with a random breaker at %i credits (restricted source %s)", (credits, withCloak) => {
  const matchId = "random-break-toll-" + credits + (withCloak ? "-cloak" : "");
  const opening = createGameAfterSetup({
    matchId,
    seed: matchId,
    runnerDeck: {
      id: matchId,
      name: "Random breaker",
      side: "runner",
      identity: 587,
      cards: [{ id: 219, quantity: 1 }, { id: 306, quantity: 12 }, ...(withCloak ? [{ id: 223, quantity: 1 }] : [])],
    },
    corpDeck: {
      id: matchId + "-corp",
      name: "Single toll",
      side: "corp",
      identity: 3,
      cards: [{ id: 96, quantity: 1 }, { id: 1, quantity: 12 }],
    },
  });
  let state = apply(opening, offered(opening, "corp", (a) => a.type === "mandatory_draw"));
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withRezzedCorpIceOnServer("hq", 96)
    .withRunnerGripSize(0)
    .withRunnerProgramInstalled(219)
    .withRunnerCredits(credits);
  for (const id of state.runner.stack.splice(0, 4)) {
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  // Declared pre-run board: printed Cloak's 3 hosted credits are limited
  // to non-noisy icebreakers, not to the unrelated Snowbank toll.
  let cloakId: string | undefined;
  if (withCloak) {
    RealEngineFixtureBuilder.forState(state).withRunnerProgramInstalled(223);
    cloakId = state.runner.rig.programs.find((id) => state.cardInstances[id]!.definitionId === 223)!;
    state.cardInstances[cloakId]!.counters = { bit: 3 };
  }
  state.runner.memoryUsed = withCloak ? 2 : 1;
  state.corp.clicks = 0;
  state = apply(state, offered(state, "corp", (a) => a.type === "end_turn"));
  const before = structuredClone(state);
  state = native577Step(state, offered(state, "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  ));
  for (let i = 0; i < 6 && state.run?.phase !== "encounter_ice"; i++) {
    const next = [...getLegalActions(state, "runner"), ...getLegalActions(state, "corp")]
      .find((a) => a.type === "decline_rez" || a.type === "continue_run")!;
    state = native577Step(state, next);
  }
  const input = nativeInput(state, "runner");
  const random = input.legalActions.find((a) => a.type === "break_subroutine")!;
  const payment = input.legalActions.find((a) => a.payload?.payOrEndRunSubroutinePayment === 1);
  expect(random).toBeDefined();
  expect(state.cardInstances[random.source]!.definitionId).toBe(219);
  expect(random.payload?.subroutineIndex).toBe(0);
  expect(!!payment).toBe(credits > 0);
  if (cloakId) expect(state.cardInstances[cloakId]!.counters?.bit).toBe(3);
  const decision = chooseAiAction(input);
  releaseAiMatchRuntime(matchId);
  expect(decision.fallbackUsed).toBe(false);
  const chosen = payment ?? random;
  expect(decision.actionId).toBe(chosen.actionId);
  const after = native577Step(state, chosen, decision.selectedChoices);
  const newDraws = after.randomDrawRecords.slice(state.randomDrawRecords.length);
  const blinkDraws = newDraws.filter((r) => r.purpose[0] === 20);
  if (payment) {
    expect(after.runner.grip).toEqual(state.runner.grip);
    expect(after.runner.credits).toBe(credits - 1);
    expect(blinkDraws).toHaveLength(0);
  } else {
    expect(after.runner.credits).toBe(0);
    expect(blinkDraws).toHaveLength(1);
    const draw = blinkDraws[0]!;
    expect(draw.purpose).toEqual([20, 219, state.run!.runId, state.run!.encounteredIceId, random.source, 0]);
    const roll = Math.floor(draw.value * 6) + 1;
    if (roll >= 4) {
      expect(after.run!.brokenSubroutineIndexes).toContain(0);
      expect(after.runner.grip).toEqual(state.runner.grip);
    } else {
      expect(after.run!.brokenSubroutineIndexes).not.toContain(0);
      expect(after.runner.grip).toHaveLength(state.runner.grip.length - roll);
      for (const id of state.runner.grip.filter((id) => !after.runner.grip.includes(id)))
        expect(after.runner.heap).toContain(id);
    }
    expect(getLegalActions(after, "runner").some((a) =>
      a.type === "break_subroutine" && a.source === random.source && a.payload?.subroutineIndex === 0,
    )).toBe(false);
  }
  if (cloakId) expect(after.cardInstances[cloakId]!.counters?.bit).toBe(3);
  replay577(before, after);
});
