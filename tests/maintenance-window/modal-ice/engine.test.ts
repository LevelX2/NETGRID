import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import {
  encounter,
  openModes,
  choose,
  chooseValue,
  apply,
  offer,
} from "./fixture";

it("resolves Argus' genuine basic mode without trace or maintenance", () => {
  const { state: before, source } = encounter(658, 5);
  const modes = openModes(before);
  expect(modes.pendingChoice?.side).toBe("corp");
  expect(
    modes.pendingChoice?.options.map((option) => option.id).sort(),
  ).toEqual(["maintenance", "normal"]);
  const after = choose(modes, "normal");
  expect(after.runner.credits).toBe(Math.max(0, before.runner.credits - 1));
  expect(after.runner.tags).toBe(0);
  expect(after.trace).toBeUndefined();
  expect(after.cardInstances[source]!.maintenance).toBeUndefined();
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
});

it.each([0, 1, 2, 5])(
  "Argus' normal loss is mandatory and bounded at %s credits",
  (credits) => {
    const { state: before, source } = encounter(658, credits);
    const after = choose(openModes(before), "normal");
    expect(after.runner.credits).toBe(Math.max(0, credits - 1));
    expect(after.runner.tags).toBe(0);
    expect(after.trace).toBeUndefined();
    expect(after.cardInstances[source]!.maintenance).toBeUndefined();
  },
);
it.each([0, 1, 2, 5])(
  "Argus' trace success loses exactly min(2, %s) and no basic credit",
  (credits) => {
    const { state: before, source } = encounter(658, credits);
    let after = choose(openModes(before), "maintenance");
    after = chooseValue(after, 1);
    after = chooseValue(after, 0);
    expect(after.runner.credits).toBe(Math.max(0, credits - 2));
    expect(after.runner.tags).toBe(1);
    expect(after.cardInstances[source]!.maintenance).toBe(true);
  },
);
it("an unsuccessful Argus trace leaves maintenance but no tag or basic/extra loss", () => {
  const { state: before, source } = encounter(658, 5, {
    traceRulesProfile: "modern_open",
  });
  let after = choose(openModes(before), "maintenance");
  after = chooseValue(after, 0);
  after = chooseValue(after, 4);
  expect(after.runner.credits).toBe(before.runner.credits - 4);
  expect(after.runner.tags).toBe(0);
  expect(after.cardInstances[source]!.maintenance).toBe(true);
});
it("Argus calculates the mandatory loss from the credits remaining after real Runner trace payments", () => {
  const { state } = encounter(658, 5, { traceRulesProfile: "modern_open" });
  let after = choose(openModes(state), "maintenance");
  after = chooseValue(after, 0);
  after = chooseValue(after, 3);
  expect(after.runner.tags).toBe(1);
  expect(after.runner.credits).toBe(Math.max(0, state.runner.credits - 3 - 2));
});
it("ordinary tag avoidance cancels the tag but not Argus' already committed credit loss", () => {
  const fixture = encounter(658, 5, {
    support: 373,
    traceRulesProfile: "modern_open",
  });
  const before = fixture.state;
  let state = choose(openModes(before), "maintenance");
  state = chooseValue(state, 0);
  state = chooseValue(state, 0);
  const option = state.pendingChoice?.options.find(
    (option) => option.metadata?.optionKind === "prevent_tag",
  );
  expect(option).toBeDefined();
  state = choose(state, option!.id);
  expect(state.runner.tags).toBe(0);
  expect(state.runner.credits).toBe(Math.max(0, before.runner.credits - 2));
  expect(state.runner.heap).toContain(fixture.installed["373"]);
  expect(state.pendingAddTagContinuation).toBeUndefined();
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});
it("restricted installed breaker credits cannot pay Iris' selected fee", () => {
  const fixture = encounter(659, 1, { support: 223 });
  const before = fixture.state;
  const state = choose(openModes(before), "maintenance");
  expect(
    state.pendingChoice!.options.find((o) => o.id === "pay")!.selectable,
  ).toBe(false);
  const cloak = state.cardInstances[fixture.installed["223"]!]!;
  expect(cloak.counters?.bit).toBe(3);
  const after = choose(state, "end_run");
  expect(after.runner.credits).toBe(before.runner.credits);
  expect(after.cardInstances[cloak.instanceId]!.counters).toEqual(
    cloak.counters,
  );
});
it("Iris' full selected fee uses the existing real payment-support window once",()=>{
  const fixture=encounter(659,2,{support:210});
  const before=fixture.state;
  let state=choose(openModes(before),"maintenance");
  state=choose(state,"pay");
  expect(state.runnerCostPenaltySupportWindow?.amountDue).toBe(4);
  expect(state.runner.credits).toBe(2);
  expect(state.eventLog.at(-1)!.publicPayload.runCreditPayments).toBeUndefined();
  state=apply(state,offer(state,"runner","activated_card_ability",action=>action.source===fixture.installed["210"]));
  expect(state.runner.credits).toBe(4);expect(state.runner.heap).toContain(fixture.installed["210"]);
  expect(state.eventLog.at(-1)!.publicPayload.runCreditPayments).toBeUndefined();
  state=choose(state,"pay");
  expect(state.runner.credits).toBe(0);expect(state.run).toBeDefined();expect(state.pendingChoice).toBeUndefined();expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
  const replay=replayEvents(before,state.eventLog.slice(before.eventLog.length));expect(replay.ok).toBe(true);expect(hashState(replay.state)).toBe(hashState(state));
  const receipt={purpose:"subroutine",runId:before.run!.runId,sourceDefinitionId:659,subroutineIndexes:[0],amount:4,
    poolCredits:4,temporaryCredits:0,badPublicityCredits:0,hiddenHostedCredits:0,reserves:[]};
  expect(state.eventLog.at(-1)!.publicPayload).toMatchObject({subroutinePaymentRunId:before.run!.runId,runCreditPayments:[receipt]});
  expect(replay.state.eventLog.at(-1)!.publicPayload.runCreditPayments).toEqual([receipt]);
  expect(state.eventLog.slice(before.eventLog.length).flatMap(e=>e.publicPayload.runCreditPayments??[])).toEqual([receipt]);
});
it.each([0, 1, 3, 4, 5])(
  "Iris permits the maintenance mode at %s credits and offers only a fully funded payment",
  (credits) => {
    const { state: before, source } = encounter(659, credits);
    const payment = choose(openModes(before), "maintenance");
    expect(payment.cardInstances[source]!.maintenance).toBe(true);
    expect(
      payment.pendingChoice!.options.find((option) => option.id === "pay")!
        .selectable,
    ).toBe(credits >= 4);
    const after = choose(payment, credits >= 4 ? "pay" : "end_run");
    expect(after.runner.credits).toBe(credits >= 4 ? credits - 4 : credits);
    expect(!!after.run).toBe(credits >= 4);
  },
);
it.each([0, 1, 5])(
  "Iris' ordinary mode requires exactly one credit at %s",
  (credits) => {
    const { state: before, source } = encounter(659, credits);
    const payment = choose(openModes(before), "normal");
    expect(payment.cardInstances[source]!.maintenance).toBeUndefined();
    const after = choose(payment, credits ? "pay" : "end_run");
    expect(after.runner.credits).toBe(Math.max(0, credits - 1));
    expect(!!after.run).toBe(credits > 0);
  },
);
it("the Runner can refuse an affordable Iris payment and keeps all credits", () => {
  const { state } = encounter(659, 5);
  const after = choose(choose(openModes(state), "maintenance"), "end_run");
  expect(after.run).toBeUndefined();
  expect(after.runner.credits).toBe(state.runner.credits);
  expect(after.eventLog.at(-1)!.publicPayload.runCreditPayments).toBeUndefined();
  expect(after.eventLog.at(-1)!.publicPayload.subroutinePaymentRunId).toBeUndefined();
  const replay=replayEvents(state,after.eventLog.slice(state.eventLog.length));expect(replay.ok).toBe(true);expect(hashState(replay.state)).toBe(hashState(after));
});
it("mode choices revalidate side, version, missing selection and source-state drift before any cost", () => {
  const { state: before, source } = encounter(658);
  const state = openModes(before),
    action = offer(state, "corp", "resolve_choice");
  const base = {
    matchId: state.matchId,
    side: "corp" as const,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: ["maintenance"],
    },
  };
  const hash = hashState(state);
  for (const player of [
    { ...base, side: "runner" as const },
    { ...base, clientKnownStateVersion: state.stateVersion - 1 },
    {
      ...base,
      selectedChoices: {
        choiceId: base.selectedChoices.choiceId,
        selectedOptionIds: [],
      },
    },
    {
      ...base,
      selectedChoices: {
        choiceId: base.selectedChoices.choiceId,
        selectedOptionIds: ["unknown"],
      },
    },
  ]) {
    expect(applyAction(state, player).ok).toBe(false);
    expect(hashState(state)).toBe(hash);
  }
  for (const drift of ["derez", "maintenance", "broken"] as const) {
    const changed = structuredClone(state);
    if (drift === "derez") changed.cardInstances[source]!.rezzed = false;
    if (drift === "maintenance")
      changed.cardInstances[source]!.maintenance = true;
    if (drift === "broken") changed.run!.brokenSubroutineIndexes = [0];
    const unchanged = hashState(changed);
    expect(applyAction(changed, base).ok).toBe(false);
    expect(hashState(changed)).toBe(unchanged);
  }
});
it("the committed Iris payment revalidates the current pool without a partial payment", () => {
  const { state } = encounter(659, 4);
  const payment = choose(openModes(state), "maintenance");
  payment.runner.credits = 3;
  const action = offer(payment, "runner", "resolve_choice"),
    hash = hashState(payment);
  expect(
    applyAction(payment, {
      matchId: payment.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: payment.stateVersion,
      selectedChoices: {
        choiceId: payment.pendingChoice!.choiceId,
        selectedOptionIds: ["pay"],
      },
    }).ok,
  ).toBe(false);
  expect(hashState(payment)).toBe(hash);
});
it.each([false, true])(
  "Phantom Transmitter cancels the paid Argus trace before either bid, Crash Space %s",
  (crash) => {
    const {
      state: before,
      source,
      installed,
    } = encounter(658, 10, {
      transmitter: true,
      crash,
      traceRulesProfile: "modern_open",
    });
    const reaction = choose(openModes(before), "maintenance");
    expect(reaction.trace?.status).toBe("start_reaction");
    const option = reaction.pendingChoice!.options.find(
      (option) => option.value === installed["644"],
    )!;
    const after = choose(reaction, option.id);
    expect(after.trace).toBeUndefined();
    expect(after.runner.credits).toBe(before.runner.credits);
    expect(after.runner.tags).toBe(0);
    expect(after.cardInstances[source]!.maintenance).toBe(true);
    expect(after.runner.heap).toContain(installed["644"]);
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  },
);
it("mode facts expose only the known ICE choice and do not share mutable objects with GameState", () => {
  const { state } = encounter(658);
  const modes = openModes(state),
    hash = hashState(modes);
  const view = getPlayerView(modes, "corp"),
    opposing = getPlayerView(modes, "runner");
  expect(opposing.pendingChoice).toBeUndefined();
  expect(
    Object.hasOwn(view.pendingChoice!, "printedSubroutineResolution"),
  ).toBe(false);
  const fact = view.pendingChoice!.options.find(
    (o) => o.id === "normal",
  )!.subroutineModeQuote!;
  expect(fact.sourceDefinitionId).toBe(658);
  expect(fact.subroutine.type).toBe("runner_lose_credits");
  fact.subroutine.amount = 99;
  expect(hashState(modes)).toBe(hash);
});
it.each([
  [658, 266],
  [658, 230],
  [659, 629],
] as const)(
  "a genuinely broken modal subroutine on %s offers no mode or maintenance",
  (id, breaker) => {
    const fixture = encounter(id, 20, { breaker });
    let state = fixture.state;
    for (
      let n = 0;
      n < 4 &&
      !getLegalActions(state, "runner").some(
        (action) =>
          action.type === "break_subroutine" &&
          action.source === fixture.installed[String(breaker)],
      );
      n++
    )
      state = apply(
        state,
        offer(
          state,
          "runner",
          "pump_breaker",
          (action) => action.source === fixture.installed[String(breaker)],
        ),
      );
    state = apply(
      state,
      offer(
        state,
        "runner",
        "break_subroutine",
        (action) =>
          action.source === fixture.installed[String(breaker)] &&
          action.payload?.subroutineIndex === 0,
      ),
    );
    expect(state.run!.brokenSubroutineIndexes).toContain(0);
    const after = openModes(state);
    expect(after.pendingChoice).toBeUndefined();
    expect(after.trace).toBeUndefined();
    expect(after.cardInstances[fixture.source]!.maintenance).toBeUndefined();
  },
);
it("a second real run passes the maintained Iris without a new mode", () => {
  const fixture = encounter(659, 5);
  let state = choose(
    choose(openModes(fixture.state), "maintenance"),
    "end_run",
  );
  state = apply(
    state,
    offer(
      state,
      "runner",
      "start_run",
      (action) => action.payload?.serverId === "rd",
    ),
  );
  state = apply(state, offer(state, "runner", "continue_run"));
  expect(state.pendingChoice).toBeUndefined();
  expect(state.cardInstances[fixture.source]!.maintenance).toBe(true);
});
it.each([false, true])(
  "normal Corp repair pays one action and two credits and preserves derez %s",
  (derez) => {
    const fixture = encounter(659, 5);
    let state = choose(
      choose(openModes(fixture.state), "maintenance"),
      "end_run",
    );
    if (derez) state.cardInstances[fixture.source]!.rezzed = false;
    state = apply(state, offer(state, "runner", "end_turn"));
    state = apply(state, offer(state, "corp", "mandatory_draw"));
    const before = structuredClone(state),
      action = offer(
        state,
        "corp",
        "repair_card",
        (action) => action.source === fixture.source,
      );
    expect(action.costs).toEqual([{ clicks: 1, credits: 2 }]);
    expect(action.maintenanceIncomeRepairQuote).toBeUndefined();
    const after = apply(state, action);
    expect(after.cardInstances[fixture.source]!.maintenance).toBeUndefined();
    expect(after.cardInstances[fixture.source]!.rezzed).toBe(!derez);
    expect(after.corp.clicks).toBe(before.corp.clicks - 1);
    expect(after.corp.credits).toBe(before.corp.credits - 2);
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  },
);
it("keeps Iris' paid four-credit effect after the source enters maintenance", () => {
  const { state: before, source } = encounter(659, 5);
  const modes = openModes(before);
  const payment = choose(modes, "maintenance");
  expect(payment.cardInstances[source]!.maintenance).toBe(true);
  expect(payment.pendingChoice?.side).toBe("runner");
  expect(
    payment.pendingChoice?.options.find((option) => option.id === "pay")
      ?.metadata?.creditCost,
  ).toBe(4);
  const after = choose(payment, "pay");
  expect(after.runner.credits).toBe(before.runner.credits - 4);
  expect(after.run).toBeDefined();
  expect(after.pendingChoice).toBeUndefined();
  expect(after.corp.servers.find(server => server.id === "rd")!.ice).toContain(source);
  expect(
    getPlayerView(after, "runner")
      .servers.find((server) => server.id === "rd")!
      .ice.find((ice) => ice.instanceId === publicInstallationOf(after, source))!.effectiveRunQuote
      ?.subroutines,
  ).toEqual([]);
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
});
it("executes Argus' paid trace with tag and mandatory bounded loss instead of the basic loss", () => {
  const { state: before, source } = encounter(658, 5);
  let state = choose(openModes(before), "maintenance");
  expect(state.cardInstances[source]!.maintenance).toBe(true);
  expect(state.trace?.traceLimit).toBe(4);
  state = chooseValue(state, 1);
  state = chooseValue(state, 0);
  expect(state.runner.tags).toBe(1);
  expect(state.runner.credits).toBe(Math.max(0, before.runner.credits - 2));
  expect(state.trace).toBeUndefined();
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});
