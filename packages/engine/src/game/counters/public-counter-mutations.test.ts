import { describe, expect, it } from "vitest";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  publicCounterMutationsForEvent,
} from "../../mechanics/public-counter-event-mutations";
import {
  appendPublicCounterMutation,
  mergePublicCounterMutations,
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";

describe("public counter mutations", () => {
  const state = {
    cardInstances: {},
    corp: { servers: [] },
  } as unknown as GameState;
  it("derives the changed amount and rejects impossible directions", () => {
    expect(
      publicCounterMutation({
        operation: "remove",
        counterType: "spy",
        scope: { kind: "server", serverId: "r1" },
        before: 2,
        after: 1,
      }),
    ).toMatchObject({
      operation: "remove", counterType: "spy", scope: { kind: "server", serverId: "r1" },
      before: 2, amount: 1, after: 1,
    });

    expect(() =>
      publicCounterMutation({
        operation: "remove",
        counterType: "spy",
        scope: { kind: "server", serverId: "r1" },
        before: 1,
        after: 2,
      }),
    ).toThrow("darf den Counterwert nicht erhöhen");
  });

  it("sorts aggregate mutations independently of producer order", () => {
    const remote = publicCounterMutation({
      operation: "purge",
      counterType: "virus",
      scope: { kind: "server", serverId: "r2" },
      before: 3,
      after: 0,
    });
    const runner = publicCounterMutation({
      operation: "purge",
      counterType: "virus",
      scope: { kind: "side", side: "runner" },
      before: 2,
      after: 0,
    });

    expect(mergePublicCounterMutations([runner, remote])).toEqual([
      remote,
      runner,
    ]);
  });

  it("keeps every step of one counter in order and drops second reports", () => {
    const step = (before: number, after: number) =>
      publicCounterMutation({
        operation: after > before ? "add" : "remove",
        counterType: "virus",
        scope: { kind: "server", serverId: "r1" },
        before,
        after,
      });
    expect(mergePublicCounterMutations([step(9, 10), step(10, 11)])).toEqual([
      step(9, 10),
      step(10, 11),
    ]);
    const steps = [step(1, 2), step(2, 1), step(1, 2)];
    expect(mergePublicCounterMutations(steps, [step(2, 1)])).toEqual(steps);
    expect(mergePublicCounterMutations([step(1, 2), step(1, 2)])).toEqual([
      step(1, 2),
    ]);
  });

  it("collects direct and resolved-effect mutations into one event list", () => {
    const action = {
      actionId: "corp.trigger.counter",
      side: "corp",
      type: "trigger_ability",
      label: "Counter ändern",
      source: "game_rule",
      timingPoint: "corp_action.main",
      costs: [],
      targetRequirements: [],
      visibility: "public",
      expiresAtStateVersion: 1,
      resolvedEffects: [],
    } satisfies LegalAction;
    const mutation = publicCounterMutation({
      operation: "remove",
      counterType: "spy",
      scope: { kind: "server", serverId: "r1" },
      before: 1,
      after: 0,
    });
    appendPublicCounterMutation(action, mutation);

    expect(publicCounterMutationsForEvent(state, state, action)).toEqual([
      mutation,
    ]);
  });

  it("derives the mutation from public removal amounts and keeps private actions closed", () => {
    const publicAction = {
      actionId: "corp.trigger.counter",
      side: "corp",
      type: "trigger_ability",
      label: "Counter ändern",
      source: "game_rule",
      timingPoint: "corp_action.main",
      costs: [],
      targetRequirements: [],
      visibility: "public",
      expiresAtStateVersion: 1,
      payload: {
        serverId: "r1",
        counterType: "spy",
        removedCounterAmount: 1,
        remainingCounters: 1,
      },
    } satisfies LegalAction;

    expect(publicCounterMutationsForEvent(state, state, publicAction)).toEqual([
      expect.objectContaining({
        scope: { kind: "server", serverId: "r1" },
        before: 2,
        amount: 1,
        after: 1,
      }),
    ]);
    expect(
      publicCounterMutationsForEvent(state, state, {
        ...publicAction,
        visibility: "private_to_actor",
      }),
    ).toEqual([]);
  });

  it.each(["purge_virus_counters", "purge_runner_virus_counters"] as const)(
    "%s publishes purged pools by type and public location",
    (type) => {
      const before = {
        cardInstances: {},
        corp: { servers: [] },
        purgeableRunnerVirusCounters: {
          servers: { r1: { garbage: 2 } },
          effects: {
            first: { counterType: "garbage", amount: 1, serverId: "r1" },
            second: {
              counterType: "garbage",
              amount: 2,
              serverId: "r1",
            },
            global: { counterType: "thought", amount: 1 },
          },
        },
      } as unknown as GameState;
      const after = {
        ...before,
        purgeableRunnerVirusCounters: undefined,
      } as unknown as GameState;
      const action = {
        actionId: "corp.purge.runner-virus",
        side: "corp",
        type,
        label: "Virus-Counter purgen",
        source: "game_rule",
        timingPoint: "corp_action.main",
        costs: [],
        targetRequirements: [],
        visibility: "public",
        expiresAtStateVersion: 1,
      } satisfies LegalAction;

      expect(publicCounterMutationsForEvent(before, after, action)).toEqual([
        expect.objectContaining({
          counterType: "thought",
          scope: { kind: "game" },
          before: 1,
          amount: 1,
          after: 0,
        }),
        expect.objectContaining({
          counterType: "garbage",
          scope: { kind: "server", serverId: "r1" },
          before: 5,
          amount: 5,
          after: 0,
        }),
      ]);
    },
  );

  it("publishes purged Corp ICE counters by position without exposing hidden card identities", () => {
    const before = {
      cardInstances: {
        "concealed-ice-instance": {
          controller: "corp",
          counters: { virus: 2 },
        },
        "hidden-hq-instance": { controller: "corp", counters: { virus: 3 } },
      },
      corp: {
        servers: [{ id: "rd", root: [], ice: ["concealed-ice-instance"] }],
      },
    } as unknown as GameState;
    const after = structuredClone(before);
    for (const card of Object.values(after.cardInstances)) card.counters = {};
    const mutations = publicCounterMutationsForEvent(before, after, {
      actionId: "standard-purge",
      side: "corp",
      type: "purge_virus_counters",
      label: "Virus-Counter purgen",
      source: "game_rule",
      timingPoint: "corp_action.main",
      costs: [],
      targetRequirements: [],
      visibility: "public",
      expiresAtStateVersion: 1,
    });
    expect(mutations).toEqual([
      expect.objectContaining({
        operation: "purge",
        counterType: "virus",
        scope: {
          kind: "installed_corp_card",
          serverId: "rd",
          area: "ice",
          positionKey: "ice:0",
        },
        before: 2,
        amount: 2,
        after: 0,
      }),
    ]);
    expect(JSON.stringify(mutations)).not.toContain("concealed-ice-instance");
    expect(JSON.stringify(mutations)).not.toContain("hidden-hq-instance");
  });
});
