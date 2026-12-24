import { afterEach, expect, it, vi } from "vitest";
import { canonicalCapabilityId, capabilityKey } from "@netgrid/cards/engine";
import {
  activatedAbilityPayload,
  hostedCreditAddAmountForActivatedAbility,
} from "./card-implementation-runtime-activated-targets";
import { executeCardImplementationEffects } from "./effect-interpreter";
import type { ActivatedCardAbilityImplementation } from "./definition-types";
import * as bindingOwner from "./card-capability-binding";
import * as registry from "../card-implementations/registry";
import { spendCredits } from "../game/state/economy-mutation";
import { buildMatchPlayerOffer } from "../game/player-offer";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "../index";
import { executeCreditLoss } from "./credit-loss";
import { hostedCreditAdditionAmount } from "./hosted-credit-amount";
import { addHostedCreditsForEffect } from "./card-implementation-effect-adapters";
import { addCardCounter, cardCounter } from "../game/state/turn-flags-counters";
import {
  fixture,
  installSecondReserve,
  load,
  apply,
  offered,
  startNextCorpTurn,
  withdraw,
  priorityWreck,
  assertReplay,
  publicEvents,
  CARD,
} from "../../../../tests/chrysalid-matrix/lady-butterfield/fixture";
afterEach(() => vi.restoreAllMocks());

it.each([
  [4, 0],
  [5, 1],
  [9, 1],
  [10, 2],
  [15, 3],
  [20, 4],
])("loads from a %i-credit pool without spending it", (pool, amount) => {
  const f = fixture(pool),
    action = load(f.state, f.source);
  expect(action.payload).toMatchObject({
    hostedCreditAddAmount: amount,
    hostedCreditPoolGroupSize: 5,
  });
  const state = apply(f.state, action);
  expect(state.corp.credits).toBe(pool);
  expect(state.corp.clicks).toBe(2);
  expect(state.cardInstances[f.source]!.counters?.bit ?? 0).toBe(amount);
  expect(validateGameState(state).ok).toBe(true);
  assertReplay(f.state, state);
  const stale = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  expect(stale.ok).toBe(false);
  for (const side of ["corp", "runner"] as const)
    expect(
      publicEvents(state, f.state.stateVersion, side).flatMap(
        (e) => e.publicPayload.resolvedEffects ?? [],
      ),
    ).toContainEqual(
      expect.objectContaining({
        kind: "add_hosted_credits",
        sourceDefinitionId: CARD,
        amount,
        remainingCounters: amount,
      }),
    );
});
it("restricts native installs to HQ, preserves hidden identity, and quotes full preparatory payment", () => {
  const f = fixture(22, false),
    actions = getLegalActions(f.state, "corp").filter(
      (a) => a.type === "install_card" && a.source === f.source,
    );
  expect(actions.map((a) => a.payload?.serverId)).toEqual(["hq"]);
  expect(actions[0]!.payload).toMatchObject({
    reserveQuoteComplete: true,
    reserveQuoteSetupCredits: 2,
    reserveQuotePoolAfterSetup: 20,
    reserveQuoteLoadAmount: 4,
  });
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, "corp"))),
  ).not.toContain("reserveQuote");
  let state = apply(f.state, actions[0]!);
  const hidden = JSON.stringify(getPlayerView(state, "runner"));
  expect(hidden).not.toContain("lady@butterfield");
  expect(hidden).not.toContain("reserveQuote");
  expect(hidden).not.toMatch(/"[^"]*[Dd]efinitionId":1016/);
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.type === "activated_card_ability" && a.source === f.source,
    ),
  ).toBe(false);
  const rez = offered(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === f.source,
  );
  state = apply(state, rez);
  expect(state.corp.credits).toBe(20);
  expect(state.cardInstances[f.source]!.counters?.bit ?? 0).toBe(0);
  assertReplay(f.state, state);
});
it.each([0, 1, 2])(
  "natively offers and resolves withdrawal %i, retaining an empty source",
  (amount) => {
    const f = fixture(10);
    let state = apply(f.state, load(f.state, f.source));
    state = startNextCorpTurn(state);
    const before = structuredClone(state);
    expect(state.pendingChoice?.options.map((o) => o.value)).toEqual([0, 1, 2]);
    state = withdraw(state, amount);
    expect(state.corp.credits).toBe(10 + amount);
    expect(state.cardInstances[f.source]!.counters?.bit ?? 0).toBe(2 - amount);
    expect(state.cardInstances[f.source]!.zone.zone).toBe("serverRoot");
    expect(state.pendingChoice?.source).not.toBe(
      "corp_start.hosted_credit_withdrawal",
    );
    assertReplay(before, state);
  },
);
it("rejects foreign, stale and invalid amount choices without a mutation", () => {
  const f = fixture(10);
  const pending = startNextCorpTurn(apply(f.state, load(f.state, f.source))),
    action = offered(pending, "corp", (a) => a.type === "resolve_choice");
  const original = hashState(pending);
  for (const wrong of [
    { side: "runner" as const },
    { clientKnownStateVersion: pending.stateVersion - 1 },
    {
      selectedChoices: {
        choiceId: pending.pendingChoice!.choiceId,
        selectedOptionIds: ["take_3"],
      },
    },
  ]) {
    expect(
      applyAction(pending, {
        matchId: pending.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: pending.stateVersion,
        selectedChoices: {
          choiceId: pending.pendingChoice!.choiceId,
          selectedOptionIds: ["take_1"],
        },
        ...wrong,
      }).ok,
    ).toBe(false);
    expect(hashState(pending)).toBe(original);
  }
});
it("does not offer an empty reserve and bounds a one-credit reserve", () => {
  const empty = fixture();
  expect(startNextCorpTurn(empty.state).pendingChoice?.source).not.toBe(
    "corp_start.hosted_credit_withdrawal",
  );
  const f = fixture(5);
  const state = startNextCorpTurn(apply(f.state, load(f.state, f.source)));
  expect(state.pendingChoice?.options.map((o) => o.value)).toEqual([0, 1]);
});
it("recovers only actual Runner-caused loss through a native paid run continuation", () => {
  const f = fixture(2),
    r = priorityWreck(f.state, 7);
  expect(r.state.corp.credits).toBe(0);
  expect(r.state.runner.credits).toBe(0);
  expect(r.state.cardInstances[f.source]!.counters?.bit).toBe(2);
  assertReplay(r.before, r.state);
  for (const side of ["corp", "runner"] as const)
    expect(
      publicEvents(r.state, r.before.stateVersion, side).flatMap(
        (e) => e.publicPayload.resolvedEffects ?? [],
      ),
    ).toContainEqual(
      expect.objectContaining({
        kind: "add_hosted_credits",
        amount: 2,
        sourceDefinitionId: CARD,
      }),
    );
});
it("distinguishes loss cause and inactivity at the common loss owner", () => {
  const f = fixture(10);
  const add = (id: string, n: number) =>
    addHostedCreditsForEffect({ addCardCounter, cardCounter }, f.state, id, n);
  executeCreditLoss(
    f.state,
    "corp",
    2,
    { kind: "card_effect", controller: "corp", sourceDefinitionId: CARD },
    add,
  );
  expect(f.state.cardInstances[f.source]!.counters?.bit ?? 0).toBe(0);
  spendCredits(f.state, "corp", 1);
  expect(f.state.cardInstances[f.source]!.counters?.bit ?? 0).toBe(0);
  f.state.cardInstances[f.source]!.maintenance = true;
  executeCreditLoss(
    f.state,
    "corp",
    2,
    { kind: "card_effect", controller: "runner", sourceDefinitionId: 317 },
    add,
  );
  expect(f.state.cardInstances[f.source]!.counters?.bit ?? 0).toBe(0);
  delete f.state.cardInstances[f.source]!.maintenance;
  f.state.cardInstances[f.source]!.rezzed = false;
  executeCreditLoss(
    f.state,
    "corp",
    2,
    { kind: "card_effect", controller: "runner", sourceDefinitionId: 317 },
    add,
  );
  expect(f.state.cardInstances[f.source]!.counters?.bit ?? 0).toBe(0);
});
it("keeps group size and amount independent, including fixed-addition mode", () => {
  const base = {
    kind: "add_hosted_credits" as const,
    target: "source" as const,
    amount: 3,
    visibility: "public" as const,
  };
  expect(hostedCreditAdditionAmount(base, 0)).toBe(3);
  expect(
    hostedCreditAdditionAmount({ ...base, perControllerCredits: 4 }, 11),
  ).toBe(6);
  expect(
    hostedCreditAdditionAmount({ ...base, perControllerCredits: 4 }, 3),
  ).toBe(0);
  expect(() =>
    hostedCreditAdditionAmount({ ...base, perControllerCredits: 0 }, 11),
  ).toThrow();
  const ability: ActivatedCardAbilityImplementation = {
    kind: "activated",
    timing: "corp_main",
    costs: [],
    effects: [base, { ...base, perControllerCredits: 4 }],
  };
  expect(hostedCreditAddAmountForActivatedAbility(ability, 11)).toBe(9);
  expect(() =>
    hostedCreditAddAmountForActivatedAbility(
      {
        ...ability,
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 1,
            visibility: "public",
          },
          ...ability.effects,
        ],
      },
      11,
    ),
  ).toThrow("hosted_credit_pool_quote_requires_direct_additions");
});

it.each([
  { group: 4, gain: 3, cost: 2, expected: 6 },
  { group: 3, gain: 2, cost: 0, expected: 6 },
  { group: 5, gain: 1, cost: 1, expected: 1 },
])(
  "quotes and executes independent group/amount/credit-cost parameters: %j",
  ({ group, gain, cost, expected }) => {
    const f = fixture(10);
    const ability: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "corp_main",
      costs: [
        { kind: "action", amount: 1 },
        { kind: "credit", amount: cost },
      ],
      effects: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: gain,
          perControllerCredits: group,
          visibility: "public",
        },
      ],
    };
    const key = capabilityKey("load_credit_reserve");
    const payload = activatedAbilityPayload(
      f.source,
      ability,
      {
        kind: "card_spec_capability_key",
        capabilityKey: key,
        sourceAbilityId: canonicalCapabilityId(CARD, key),
        ability,
      },
      f.state,
    );
    expect(payload.hostedCreditAddAmount).toBe(expected);
    // The effect interpreter is shared by activation, on-play and lifecycle invocations.
    for (const reason of [
      "activated_ability",
      "on_play",
      "on_rez",
      "on_install",
    ]) {
      const state = structuredClone(f.state);
      spendCredits(state, "corp", cost);
      const result = executeCardImplementationEffects(
        state,
        {
          sourceCardId: f.source,
          sourceDefinitionId: CARD,
          controller: "corp",
          reason,
          addHostedCredits: (id, amount) =>
            addHostedCreditsForEffect(
              { addCardCounter, cardCounter },
              state,
              id,
              amount,
            ),
        },
        ability.effects,
      );
      expect(result.resolvedEffects[0]).toMatchObject({
        amount: expected,
        remainingCounters: expected,
      });
      expect(state.corp.credits).toBe(10 - cost);
    }
  },
);
it("continues a parameterized three-credit withdrawal without replaying the trigger", () => {
  const f = fixture(15);
  const original = bindingOwner.lifecycleForDefinition;
  vi.spyOn(bindingOwner, "lifecycleForDefinition").mockImplementation(
    (definition, sources) => {
      const lifecycle = original(definition, sources);
      return definition.id === CARD
        ? {
            ...lifecycle,
            start_of_corp_turn: [
              {
                condition: { kind: "source_has_hosted_credits" },
                chooseHostedCreditAmount: true,
                effects: [
                  {
                    kind: "take_hosted_credits",
                    source: "source",
                    recipient: "controller",
                    mode: "up_to_amount_if_available",
                    amount: 3,
                    visibility: "public",
                  },
                ],
              },
            ],
          }
        : lifecycle;
    },
  );
  const pending = startNextCorpTurn(apply(f.state, load(f.state, f.source)));
  expect(pending.pendingChoice!.options.map((o) => o.value)).toEqual([
    0, 1, 2, 3,
  ]);
  const after = withdraw(pending, 3);
  expect(after.corp.credits).toBe(18);
  expect(after.cardInstances[f.source]!.counters?.bit ?? 0).toBe(0);
  assertReplay(pending, after);
});
it("marks an unsupported preparatory lifecycle unknown without quoting a guessed amount", () => {
  const f = fixture(22, false),
    original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) =>
      id === CARD
        ? {
            ...original(id)!,
            lifecycle: {
              ...original(id)!.lifecycle,
              on_rez: [
                {
                  kind: "draw_cards",
                  recipient: "corp",
                  amount: 1,
                  visibility: "public",
                },
              ],
            },
          }
        : original(id),
  );
  const quote = offered(
    f.state,
    "corp",
    (a) => a.type === "install_card" && a.source === f.source,
  ).payload!;
  expect(quote.reserveQuoteComplete).toBe(false);
  expect(quote).not.toHaveProperty("reserveQuoteLoadAmount");
  expect(quote).not.toHaveProperty("reserveQuotePoolAfterSetup");
});

it("loads only the offered reserve instance when two copies are installed", () => {
  const f = fixture(10);
  const second = installSecondReserve(f.state);
  const pool = second.state.corp.credits;
  const beforeFirst = second.state.cardInstances[f.source]!.counters?.bit ?? 0;
  const beforeSecond = second.state.cardInstances[second.second]!.counters?.bit ?? 0;
  const state = apply(second.state, load(second.state, f.source));
  expect(state.corp.credits).toBe(pool);
  expect(state.cardInstances[f.source]!.counters?.bit ?? 0).toBe(beforeFirst + Math.floor(pool / 5));
  expect(state.cardInstances[second.second]!.counters?.bit ?? 0).toBe(beforeSecond);
  assertReplay(second.state, state);
});
it("recovers the actual loss independently on every active copy", () => {
  const f = fixture(10),
    second = installSecondReserve(f.state);
  const result = priorityWreck(second.state, 3);
  expect(result.state.corp.credits).toBe(5);
  for (const id of [f.source, second.second])
    expect(result.state.cardInstances[id]!.counters?.bit).toBe(3);
  assertReplay(result.before, result.state);
});
it("loses the stored reserve when the Runner trashes the accessed source", () => {
  const f = fixture(15);
  let state = apply(f.state, load(f.state, f.source));
  state.corp.clicks = 0;
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "end_turn"),
  );
  const before = structuredClone(state),
    runnerCredits = state.runner.credits;
  state = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "access_card"),
  );
  const trash = offered(
    state,
    "runner",
    (a) => a.type === "trash_accessed_card" && a.source === f.source,
  );
  expect(trash.costs).toEqual([{ credits: 3 }]);
  state = apply(state, trash);
  expect(state.cardInstances[f.source]!.zone.zone).toBe("archives");
  expect(state.cardInstances[f.source]!.counters?.bit ?? 0).toBe(0);
  expect(state.corp.credits).toBe(15);
  expect(state.runner.credits).toBe(runnerCredits - 3);
  assertReplay(before, state);
});
it("retains a virus's Runner cause through the next Corp start", () => {
  const f = fixture(1);
  f.state.purgeableRunnerVirusCounters = { corp: { tax: 5 } };
  const state = startNextCorpTurn(f.state);
  expect(state.corp.credits).toBe(0);
  expect(state.cardInstances[f.source]!.counters?.bit).toBe(1);
  expect(state.eventLog.at(-1)?.publicPayload.resolvedEffects).toContainEqual(
    expect.objectContaining({
      kind: "add_hosted_credits",
      sourceDefinitionId: CARD,
      amount: 1,
    }),
  );
});
it("routes interpreted Runner losses through the same actual-loss reaction", () => {
  const f = fixture(2);
  const result = executeCardImplementationEffects(
    f.state,
    {
      sourceCardId: Object.values(f.state.cardInstances).find(
        (c) => c.definitionId === 317,
      )!.instanceId,
      sourceDefinitionId: 317,
      controller: "runner",
      reason: "on_play",
      addHostedCredits: (id, amount) =>
        addHostedCreditsForEffect(
          { addCardCounter, cardCounter },
          f.state,
          id,
          amount,
        ),
    },
    [
      {
        kind: "lose_credits",
        recipient: "corp",
        amount: 5,
        visibility: "public",
      },
    ],
  );
  expect(f.state.corp.credits).toBe(0);
  expect(f.state.cardInstances[f.source]!.counters?.bit).toBe(2);
  expect(result.resolvedEffects).toContainEqual(
    expect.objectContaining({ kind: "lose_credits", amount: 2 }),
  );
  expect(result.resolvedEffects).toContainEqual(
    expect.objectContaining({ kind: "add_hosted_credits", amount: 2 }),
  );
});
