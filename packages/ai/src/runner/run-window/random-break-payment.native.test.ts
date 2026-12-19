import { createGameAfterSetup, getLegalActions } from "@netgrid/engine";
import { expect, it } from "vitest";
import { nativeInput, offered, apply } from "../../../../../tests/maintenance-window/final-support/fixture";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";
import { native577Step, replay577 } from "../../test-fixtures/meta-577.native.test-support";

it.each([0, 11])("compares the last toll with a random breaker at %i credits", (credits) => {
  const matchId = "random-break-toll-" + credits;
  const opening = createGameAfterSetup({
    matchId,
    seed: matchId,
    runnerDeck: {
      id: matchId,
      name: "Random breaker",
      side: "runner",
      identity: 587,
      cards: [{ id: 219, quantity: 1 }, { id: 306, quantity: 12 }],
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
  state.runner.memoryUsed = 1;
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
  expect(!!payment).toBe(credits > 0);
  const decision = chooseAiAction(input);
  releaseAiMatchRuntime(matchId);
  expect(decision.fallbackUsed).toBe(false);
  const chosen = payment ?? random;
  expect(decision.actionId).toBe(chosen.actionId);
  const after = native577Step(state, chosen, decision.selectedChoices);
  if (payment) {
    expect(after.runner.grip).toEqual(state.runner.grip);
    expect(after.runner.credits).toBe(credits - 1);
  }
  replay577(before, after);
});
