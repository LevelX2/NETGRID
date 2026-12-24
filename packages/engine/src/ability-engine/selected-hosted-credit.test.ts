import { afterEach, expect, it, vi } from "vitest";
import type { ActivatedCardAbilityImplementation } from "./definition-types";
import * as bindings from "./card-capability-binding";
import { configureCardRuntimeBootstrap } from "../game/engine-runtime-internal/card-runtime-bootstrap";
import { payActivatedCardImplementationCosts } from "./card-implementation-runtime-activated-costs";
import { resumeActivatedCardImplementationAfterPaidCostCleanup } from "./card-implementation-runtime-activated-resolve";
import {
  validateActivatedCardImplementationAbility,
  activatedAbilityForLegalAction,
} from "./card-implementation-runtime-activated-validation";
import {
  workersFundFixture,
  workersFundDeck,
  reserve,
  maximum as printedMaximum,
  withdrawals,
  applyFundAction,
} from "../test-fixtures/workers-fund-fixture";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "../index";
import {
  apply,
  moveCorpCardToHq,
} from "../test-fixtures/mechanic-smoke-fixtures";

afterEach(() => vi.restoreAllMocks());
function variant(
  maximum: number,
  clicks: number,
  credits: number,
  selected = true,
  definitionId = 1222,
) {
  function replace(binding: bindings.ActivatedAbilityBinding) {
    const ability: ActivatedCardAbilityImplementation = {
      ...binding.ability,
      costs: [
        { kind: "action", amount: clicks },
        { kind: "credit", amount: credits },
      ],
      effects: [
        {
          kind: "take_hosted_credits",
          source: "source",
          recipient: "controller",
          amount: maximum,
          mode: selected ? "chosen_up_to_amount" : "up_to_amount_if_available",
          visibility: "public",
        },
        {
          kind: "trash_source_when_empty",
          source: "source",
          visibility: "public",
        },
      ],
    };
    return { ...binding, ability };
  }
  const offered = bindings.activatedAbilityBindingsForDefinition;
  const bound = bindings.activatedAbilityBindingForLegalAction;
  const persisted = bindings.activatedAbilityBindingForPersistedIdentity;
  vi.spyOn(
    bindings,
    "activatedAbilityBindingsForDefinition",
  ).mockImplementation((definition, ...args) => {
    const result = offered(definition, ...args);
    return definition.id === definitionId ? result.map(replace) : result;
  });
  vi.spyOn(
    bindings,
    "activatedAbilityBindingForLegalAction",
  ).mockImplementation((definition, ...args) => {
    const result = bound(definition, ...args);
    return definition.id === definitionId ? replace(result) : result;
  });
  vi.spyOn(
    bindings,
    "activatedAbilityBindingForPersistedIdentity",
  ).mockImplementation((definition, ...args) => {
    const result = persisted(definition, ...args);
    return definition.id === definitionId ? replace(result) : result;
  });
}
it.each(
  [0, 4].flatMap((max) =>
    [0, 2].flatMap((clicks) => [0, 2].map((credits) => [max, clicks, credits])),
  ),
)(
  "composes maximum %i, action cost %i and credit cost %i through native offer, validation and execution",
  (max, clicks, credits) => {
    const f = workersFundFixture();
    variant(max!, clicks!, credits!);
    const options = withdrawals(f.state, f.source);
    expect(options.map((a) => a.payload?.hostedCreditTakeAmount)).toEqual(
      Array.from({ length: max! + 1 }, (_, n) => n),
    );
    expect(new Set(options.map((a) => a.actionId)).size).toBe(max! + 1);
    for (const action of options)
      expect(action.executionParameters).toEqual({
        hostedCreditTakeAmount: action.payload?.hostedCreditTakeAmount,
      });
    const balance = f.state.runner.credits;
    const after = applyFundAction(f.state, options.at(-1)!);
    expect(after.runner.credits).toBe(balance - credits! + max!);
    expect(after.runner.clicks).toBe(f.state.runner.clicks - clicks!);
    expect(after.cardInstances[f.source]!.counters?.bit).toBe(reserve - max!);
    const replay = replayEvents(
      f.state,
      after.eventLog.filter((e) => e.stateVersionAfter > f.state.stateVersion),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
    if (credits) {
      f.state.runner.credits = credits - 1;
      expect(withdrawals(f.state, f.source)).toEqual([]);
      const before = hashState(f.state);
      expect(applyAction(f.state, {
        matchId: f.state.matchId, side: "runner", actionId: options.at(-1)!.actionId,
        clientKnownStateVersion: f.state.stateVersion,
      }).ok).toBe(false);
      expect(hashState(f.state)).toBe(before);
      f.state.runner.credits = balance;
    }
    if (clicks) {
      f.state.runner.clicks = clicks - 1;
      expect(withdrawals(f.state, f.source)).toEqual([]);
      const before = hashState(f.state);
      expect(applyAction(f.state, {
        matchId: f.state.matchId, side: "runner", actionId: options.at(-1)!.actionId,
        clientKnownStateVersion: f.state.stateVersion,
      }).ok).toBe(false);
      expect(hashState(f.state)).toBe(before);
    }
  },
);
it("rejects malformed or contradictory bound quantities before any cost", () => {
  const f = workersFundFixture(),
    action = withdrawals(f.state, f.source)[2]!;
  const deps = configureCardRuntimeBootstrap().cardImplementationRuntimeDeps;
  const before = hashState(f.state);
  for (const amount of [undefined, -1, 0.5, printedMaximum + 1, NaN]) {
    const bad = { ...action, payload: { ...action.payload } };
    if (amount === undefined) delete bad.payload.hostedCreditTakeAmount;
    else bad.payload.hostedCreditTakeAmount = amount;
    expect(() =>
      validateActivatedCardImplementationAbility(
        deps,
        f.state,
        bad,
        activatedAbilityForLegalAction(deps, f.state, bad)!,
      ),
    ).toThrow();
    expect(hashState(f.state)).toBe(before);
  }
  const bad = {
    ...action,
    payload: { ...action.payload, gainCreditsAmount: 3 },
  };
  expect(() =>
    validateActivatedCardImplementationAbility(
      deps,
      f.state,
      bad,
      activatedAbilityForLegalAction(deps, f.state, bad)!,
    ),
  ).toThrow();
});
it("resumes the original selected quantity after paid costs without paying or selecting again", () => {
  const f = workersFundFixture();
  variant(4, 2, 2);
  const action = withdrawals(f.state, f.source).find(
    (a) => a.payload?.hostedCreditTakeAmount === 1,
  )!;
  const deps = configureCardRuntimeBootstrap().cardImplementationRuntimeDeps;
  const match = activatedAbilityForLegalAction(deps, f.state, action)!;
  validateActivatedCardImplementationAbility(deps, f.state, action, match);
  const originalActionPayload = { ...action.payload };
  const balance = f.state.runner.credits;
  payActivatedCardImplementationCosts(
    deps,
    f.state,
    action,
    "runner",
    f.source,
    match.ability,
  );
  expect(f.state.runner.credits).toBe(balance - 2);
  expect(f.state.runner.clicks).toBe(1);
  resumeActivatedCardImplementationAfterPaidCostCleanup(
    deps,
    f.state,
    { ...action, payload: { ...action.payload, hostedCreditTakeAmount: 4 } },
    {
      kind: "card_effect_activated",
      sourceCardId: f.source,
      sourceDefinitionId: 1222,
      sourceAbilityId: match.binding.sourceAbilityId,
      nextEffectIndex: 0,
      creditGainOrdinal: 0,
      originalActionPayload,
    },
  );
  expect(f.state.runner.credits).toBe(balance - 2 + 1);
  expect(f.state.runner.clicks).toBe(1);
  expect(f.state.cardInstances[f.source]!.counters?.bit).toBe(reserve - 1);
});
it("preserves the existing automatic up-to mode instead of offering a new choice", () => {
  const f = workersFundFixture();
  variant(4, 1, 0, false);
  const options = withdrawals(f.state, f.source);
  expect(options).toHaveLength(1);
  expect(options[0]!.payload?.hostedCreditTakeAmount).toBe(4);
  expect(options[0]!.executionParameters).toBeUndefined();
  const after = applyFundAction(f.state, options[0]!);
  expect(after.runner.credits).toBe(f.state.runner.credits + 4);
  expect(after.cardInstances[f.source]!.counters?.bit).toBe(reserve - 4);
});

it.each([0, 4])(
  "uses the same selected-amount owner for a Corp ability with maximum %i",
  (maximum) => {
    let state = createGameAfterSetup({
      seed: "selected-corp",
      runnerDeck: workersFundDeck,
      corpDeck: {
        id: "selected-corp",
        name: "Selected Corp",
        side: "corp",
        identity: 3,
        cards: [
          { id: 521, quantity: 2 },
          { id: 588, quantity: 16 },
        ],
      },
    });
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    const source = moveCorpCardToHq(state, 521);
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === "new_remote",
    );
    state.corp.credits = 20;
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === source,
    );
    variant(maximum, 1, 2, true, 521);
    const options = getLegalActions(state, "corp").filter(
      (a) => a.type === "activated_card_ability" && a.source === source,
    );
    expect(options.map((a) => a.payload?.hostedCreditTakeAmount)).toEqual(
      Array.from({ length: maximum + 1 }, (_, n) => n),
    );
    for (const action of options)
      expect(action.executionParameters).toEqual({
        hostedCreditTakeAmount: action.payload?.hostedCreditTakeAmount,
      });
    const before = structuredClone(state);
    const after = applyFundAction(state, options.at(-1)!);
    expect(after.corp.credits).toBe(before.corp.credits - 2 + maximum);
    expect(after.corp.clicks).toBe(before.corp.clicks - 1);
    expect(after.cardInstances[source]!.counters?.bit).toBe(16 - maximum);
    const replay = replayEvents(
      before,
      after.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  },
);
