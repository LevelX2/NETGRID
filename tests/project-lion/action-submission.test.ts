import { expect, it } from "vitest";
import {
  applyAction,
  applyMatchActionOffer,
  createGame,
  hashState,
  replayEvents,
  validateGameState,
} from "../../packages/engine/src/index";
import { schlaghundHit } from "../../packages/engine/src/test-fixtures/schlaghund-damage";
import { paidStressTestFixture } from "../../packages/engine/src/test-fixtures/paid-stress-test";
import {
  hiddenTwin,
  playerOutput,
} from "../../packages/engine/src/test-fixtures/hidden-information-twin";
import type { GameState } from "../../packages/shared/src/index";
import { nativeInput } from "../maintenance-window/final-support/fixture";
import { reserveFixture } from "../cards/rez-reserves/fixture";
import { apply } from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

function twins() {
  const { initial } = schlaghundHit({
    response: true,
    extraRunnerCards: [198],
  });
  const concealed = initial.runner.rig.resources.find(
    (id) => initial.cardInstances[id]!.definitionId === 199,
  )!;
  const spare = [...initial.runner.stack, ...initial.runner.grip].find(
    (id) => initial.cardInstances[id]!.definitionId === 198,
  )!;
  const other = hiddenTwin(initial, concealed, spare);
  expect(playerOutput(initial, "corp")).toEqual(playerOutput(other, "corp"));
  expect(nativeInput(initial, "corp")).toEqual(nativeInput(other, "corp"));
  return { initial, other, concealed };
}

function credit(state: GameState) {
  const { view, offer } = playerOutput(state, "corp");
  const base = {
    matchId: state.matchId,
    side: "corp" as const,
    clientKnownStateVersion: state.stateVersion,
  };
  return {
    native: {
      ...base,
      actionId: view.legalActions.find((a) => a.type === "gain_credit")!
        .actionId,
    },
    numbered: {
      ...base,
      actionId: offer.legalActions.find((a) => a.type === "gain_credit")!
        .actionId,
      clientKnownMatchVersion: 1,
      idempotencyKey: "take-credit",
    },
  };
}

it.each(["native", "numbered"] as const)(
  "rejects an unoffered target before taking a credit (%s)",
  (path) => {
    const { initial, other, concealed } = twins();
    for (const state of [initial, other]) {
      const { native, numbered } = credit(state);
      const selectedTargets = { card: concealed };
      const before = structuredClone(state);
      const result =
        path === "native"
          ? applyAction(state, { ...native, selectedTargets })
          : applyMatchActionOffer(state, { ...numbered, selectedTargets });
      expect(result).toMatchObject({
        ok: false,
        error: { code: "ERR_INVALID_TARGET" },
      });
      expect(state).toEqual(before);
      expect(hashState(state)).toBe(hashState(before));
    }
  },
);

it("rejects unoffered selections on both credit paths without committing anything", () => {
  const { initial: state } = twins();
  const { native, numbered } = credit(state);
  const before = structuredClone(state);
  for (const result of [
    applyAction(state, {
      ...native,
      selectedChoices: { choiceId: "extra", selectedOptionIds: ["extra"] },
    }),
    applyMatchActionOffer(state, {
      ...numbered,
      selectedChoices: { choiceId: 1, selectedOptionIds: [1] },
    }),
  ]) {
    expect(result).toMatchObject({
      ok: false,
      error: { code: "ERR_INVALID_CHOICE" },
    });
    expect(state).toEqual(before);
  }
});

it("keeps legitimate credit observations identical in both positions and both submission paths", () => {
  const { initial, other } = twins();
  function take(state: GameState) {
    expect(validateGameState(state).errors).toEqual([]);
    const { native, numbered } = credit(state);
    const a = applyAction(state, native);
    const b = applyMatchActionOffer(state, numbered);
    if (!a.ok || !b.ok) throw Error("credit_rejected");
    expect(a.state.corp.credits).toBe(state.corp.credits + 1);
    expect(hashState(a.state)).toBe(hashState(b.state));
    expect(replayEvents(state, [a.event]).actualFinalStateHash).toBe(
      hashState(a.state),
    );
    expect(nativeInput(a.state, "corp")).toEqual(nativeInput(b.state, "corp"));
    return nativeInput(a.state, "corp");
  }
  expect(take(initial)).toEqual(take(other));
});

it("accepts only the already bound fort when a run names its target explicitly", () => {
  const { initial } = paidStressTestFixture(1, false);
  const { view, offer } = playerOutput(initial, "runner");
  const base = {
    matchId: initial.matchId,
    side: "runner" as const,
    clientKnownStateVersion: initial.stateVersion,
  };
  const native = {
    ...base,
    actionId: view.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    )!.actionId,
  };
  const numbered = {
    ...base,
    actionId: offer.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    )!.actionId,
    clientKnownMatchVersion: 1,
    idempotencyKey: "run-hq",
  };
  const bound = applyAction(initial, native);
  if (!bound.ok) throw Error(bound.error.message);
  const valid = { serverId: "hq" };
  const results = [
    applyAction(initial, { ...native, selectedTargets: valid }),
    applyMatchActionOffer(initial, { ...numbered, selectedTargets: valid }),
  ];
  valid.serverId = "rd";
  Object.assign(valid, { extra: "unconfirmed" });
  for (const result of results) {
    if (!result.ok) throw Error(result.error.message);
    expect(hashState(result.state)).toBe(hashState(bound.state));
    expect(
      nativeInput(result.state, "runner").observedTurnPlanAction
        ?.selectedTargets,
    ).toEqual({ serverId: "hq" });
    expect(replayEvents(initial, [result.event]).ok).toBe(true);
  }
  for (const selectedTargets of [
    { serverId: "rd" },
    { serverId: "hq", extra: "rd" },
  ]) {
    for (const result of [
      applyAction(initial, { ...native, selectedTargets }),
      applyMatchActionOffer(initial, { ...numbered, selectedTargets }),
    ])
      expect(result).toMatchObject({
        ok: false,
        error: { code: "ERR_INVALID_TARGET" },
      });
  }
});

it.each(["selectedOptionIds", "options", "optionIds", "selectedOptions"])(
  "owns the approved IDs and amounts of an ICE payment submitted through %s",
  (key) => {
    const f = reserveFixture({ agendas: 0, station: true, cash: 2 });
    const state = apply(f.state, "corp", (a) => a.type === "rez_ice");
    const { view } = playerOutput(state, "corp");
    const choice = view.pendingChoice!;
    const selected = choice.options.find(
      (o) =>
        o.metadata?.corpIceRezPaymentSource?.sourceCardInstanceId === f.station,
    )!;
    const ids = [selected.id];
    const amounts = [1];
    const command = {
      matchId: state.matchId,
      side: "corp" as const,
      actionId: view.legalActions.find((a) => a.type === "resolve_choice")!
        .actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: choice.choiceId,
        [key]: ids,
        selectedOptionAmounts: amounts,
      },
    };
    const result = applyAction(state, command);
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.corp.credits).toBe(0);
    expect(result.state.cardInstances[f.station!]!.counters?.bit).toBe(2);
    ids[0] = "changed";
    amounts[0] = 2;
    command.actionId = "changed";
    expect(result.event.privatePayload?.corp?.actorReferences).toMatchObject({
      selectedChoices: {
        selectedOptionIds: [selected.id],
        selectedOptionAmounts: [1],
      },
    });
    expect(replayEvents(state, [result.event]).ok).toBe(true);
    expect(
      nativeInput(result.state, "corp").observedTurnPlanAction,
    ).toBeDefined();
  },
);

it("rejects unbound data even when a real opening-hand answer is included", () => {
  const state = createGame({ seed: "lion-extra-data" });
  const { view, offer } = playerOutput(state, "runner");
  const choice = state.pendingChoice!;
  const base = {
    matchId: state.matchId,
    side: "runner" as const,
    clientKnownStateVersion: state.stateVersion,
  };
  const native = {
    ...base,
    actionId: view.legalActions.find((a) => a.type === "resolve_choice")!
      .actionId,
  };
  const answer = {
    choiceId: choice.choiceId,
    selectedOptionIds: [choice.options[0]!.id],
  };
  const numberedAnswer = {
    choiceId: offer.pendingChoice!.choiceId,
    selectedOptionIds: [offer.pendingChoice!.options[0]!.id],
    targetCard: "extra",
  };
  for (const result of [
    applyAction(state, {
      ...native,
      selectedChoices: { ...answer, options: ["extra"] },
    }),
    applyAction(state, {
      ...native,
      selectedChoices: { ...answer, targetCard: "extra" },
    }),
    applyMatchActionOffer(state, {
      ...base,
      clientKnownMatchVersion: 1,
      idempotencyKey: "answer",
      actionId: offer.legalActions.find((a) => a.type === "resolve_choice")!
        .actionId,
      selectedChoices: numberedAnswer,
    }),
  ])
    expect(result).toMatchObject({
      ok: false,
      error: { code: "ERR_INVALID_CHOICE" },
    });
  expect(applyAction(state, { ...native, selectedChoices: answer }).ok).toBe(
    true,
  );
});
