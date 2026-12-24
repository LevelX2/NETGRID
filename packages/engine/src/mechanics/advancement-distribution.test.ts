import type { ChoiceRequest } from "@netgrid/shared";
type GameStateChoiceMetadata = NonNullable<
  ChoiceRequest["options"][number]["metadata"]
>;
import { beginCorpDevelopmentTurn } from "./corp-development";
import { expect, it, vi } from "vitest";
import {
  fixture,
  installNew,
} from "../../../../tests/maintenance-window/prototype-works/fixture";
import {
  quoteAdvancementDistribution,
  validateAdvancementPlacements,
} from "./advancement-distribution";
import type {
  DistributeAdvancementCountersEffectImplementation,
  OnPlayCardAbilityImplementation,
} from "../ability-engine/definition-types";
import {
  canResolveOnPlayCardImplementationAbility,
  canResolveActivatedCardImplementationAbility,
} from "../ability-engine/card-implementation-runtime-legality";
import type { CardImplementationRuntimeDependencies } from "../ability-engine/card-implementation-runtime-dependency-types";
import { executeCardImplementationEffects } from "../ability-engine/effect-interpreter";
import { removeFromAllZones } from "../game/state/zone-mutation";
import { placeAdvancementCounters } from "../game/counters/place-advancement-counters";
import {
  hashGameState,
  getLegalActions,
  getPlayerView,
  applyAction,
} from "../index";
import {
  advance,
  openNextCorpTurn,
} from "../../../../tests/maintenance-window/prototype-works/fixture";

const effect = (
  amount = 2,
  installedSinceTurnStart?: true,
): DistributeAdvancementCountersEffectImplementation => ({
  kind: "distribute_advancement_counters",
  amount,
  target: "installed_advanceable_cards",
  distribution: "single_target",
  visibility: "public",
  ...(installedSinceTurnStart ? { installedSinceTurnStart } : {}),
});

it.each([2, 4])(
  "forwards the full %i-counter descriptor through the interpreter and applies the same age restriction to on-play offers",
  (amount) => {
    const f = fixture();
    const { state, id: fresh } = installNew(f.state, 432);
    const unrestricted = effect(amount);
    const restricted = effect(amount, true);
    const start = vi.fn(() => ({}));
    executeCardImplementationEffects(
      state,
      {
        sourceCardId: f.source,
        sourceDefinitionId: 721,
        controller: "corp",
        startDistributeAdvancementCounters: start,
      },
      [restricted],
    );
    expect(start).toHaveBeenCalledExactlyOnceWith(restricted);
    expect(
      quoteAdvancementDistribution(state, unrestricted).targetIds,
    ).toContain(fresh);
    const quote = quoteAdvancementDistribution(state, restricted);
    expect(quote.targetIds).not.toContain(fresh);
    expect(quote.placements.every((p) => p[0]![1] === amount)).toBe(true);
    const ability: OnPlayCardAbilityImplementation = {
      kind: "on_play",
      costs: "printed",
      effects: [restricted],
    };
    const deps = {} as CardImplementationRuntimeDependencies;
    const activated = {
      kind: "activated" as const,
      timing: "corp_main" as const,
      costs: [],
      effects: [restricted],
    };
    expect(
      canResolveOnPlayCardImplementationAbility(deps, state, ability),
    ).toBe(true);
    expect(
      canResolveActivatedCardImplementationAbility(
        deps,
        state,
        activated,
        f.source,
      ),
    ).toBe(true);
    for (const id of quote.targetIds) removeFromAllZones(state, id);
    expect(
      canResolveOnPlayCardImplementationAbility(deps, state, ability),
    ).toBe(false);
    expect(
      canResolveActivatedCardImplementationAbility(
        deps,
        state,
        activated,
        f.source,
      ),
    ).toBe(false);
    expect(
      canResolveOnPlayCardImplementationAbility(deps, state, {
        ...ability,
        effects: [unrestricted],
      }),
    ).toBe(true);
  },
);

it("uses distinct full allocations for every mode and rejects incomplete or duplicate placements atomically", () => {
  const f = fixture();
  for (const distribution of [
    "single_target",
    "exactly_two_targets",
    "any_combination",
    "up_to_distinct_targets_one_each",
  ] as const) {
    const e = { ...effect(3, true), distribution };
    const quote = quoteAdvancementDistribution(f.state, e);
    expect(quote.placements.length).toBeGreaterThan(0);
    for (const placement of quote.placements)
      expect(() =>
        validateAdvancementPlacements(f.state, e, placement),
      ).not.toThrow();
  }
  const action = advance(f.state, f.agenda),
    before = hashGameState(f.state);
  expect(() =>
    placeAdvancementCounters(
      f.state,
      action,
      { sourceCardId: f.source, sourceDefinitionId: 721 },
      effect(),
      [
        [f.agenda, 1],
        [f.agenda, 1],
      ],
    ),
  ).toThrow();
  expect(hashGameState(f.state)).toBe(before);
  const two = { ...effect(3), distribution: "exactly_two_targets" as const };
  removeFromAllZones(f.state, f.bank);
  expect(quoteAdvancementDistribution(f.state, two).placements).toEqual([]);
  expect(
    canResolveOnPlayCardImplementationAbility(
      {} as CardImplementationRuntimeDependencies,
      f.state,
      { kind: "on_play", costs: "printed", effects: [two] },
    ),
  ).toBe(false);
});

it("invalidates an old installation after removal and rejects unsupported descriptor fields", () => {
  const f = fixture();
  const card = f.state.cardInstances[f.agenda]!;
  const zone = card.zone;
  removeFromAllZones(f.state, f.agenda);
  f.state.corp.servers.find((s) => s.id === "r2")!.root.push(f.agenda);
  card.zone = zone;
  expect(
    quoteAdvancementDistribution(f.state, effect(2, true)).targetIds,
  ).not.toContain(f.agenda);
  expect(quoteAdvancementDistribution(f.state, effect()).targetIds).toContain(
    f.agenda,
  );
  expect(() =>
    quoteAdvancementDistribution(f.state, {
      ...effect(),
      unsupportedCondition: true,
    } as DistributeAdvancementCountersEffectImplementation),
  ).toThrow("unsupported");
});

it("keeps the start offer private and rejects tampered placement cost, amount and location before payment", () => {
  const f = fixture();
  const opened = openNextCorpTurn(f.state);
  expect(opened.cardInstances[f.source]!.maintenance).not.toBe(true);
  expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
  for (const mutate of [
    (metadata: GameStateChoiceMetadata) => {
      metadata.amount!++;
    },
    (metadata: GameStateChoiceMetadata) => {
      metadata.creditCost!++;
    },
    (metadata: GameStateChoiceMetadata) => {
      metadata.targetServerId = "archives";
    },
  ]) {
    const bad = structuredClone(opened);
    mutate(
      bad.pendingChoice!.options.find((o) => o.id === f.agenda)!.metadata!,
    );
    const before = hashGameState(bad);
    const action = getLegalActions(bad, "corp")[0]!;
    const result = applyAction(bad, {
      matchId: bad.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: bad.stateVersion,
      selectedChoices: {
        choiceId: bad.pendingChoice!.choiceId,
        selectedOptionIds: [f.agenda],
      },
    });
    expect(result.ok).toBe(false);
    expect(hashGameState(bad)).toBe(before);
  }
});

it("combines fort scope and installation age independently for every distribution and amount", () => {
  const f = fixture();
  for (const id of [f.agenda, f.bank]) {
    removeFromAllZones(f.state, id);
    f.state.corp.servers.find((s) => s.id === "r1")!.root.push(id);
    f.state.cardInstances[id]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "r1",
    };
  }
  const foreign = installNew(f.state, 432);
  f.state = foreign.state;
  beginCorpDevelopmentTurn(f.state);
  const fresh = installNew(f.state, 432);
  f.state = fresh.state;
  removeFromAllZones(f.state, fresh.id);
  f.state.corp.servers.find((s) => s.id === "r1")!.root.push(fresh.id);
  f.state.cardInstances[fresh.id]!.zone = {
    side: "corp",
    zone: "serverRoot",
    serverId: "r1",
  };
  for (const amount of [2, 4])
    for (const sameFort of [false, true])
      for (const oldOnly of [false, true])
        for (const distribution of [
          "single_target",
          "exactly_two_targets",
          "any_combination",
          "up_to_distinct_targets_one_each",
        ] as const) {
          const e = {
            ...effect(amount, oldOnly ? true : undefined),
            distribution,
            ...(sameFort ? { sameServerAsSource: true as const } : {}),
          };
          const context = { sourceServerId: "r1" as const };
          const quote = quoteAdvancementDistribution(f.state, e, context);
          expect(quote.targetIds.includes(foreign.id)).toBe(!sameFort);
          expect(quote.targetIds.includes(fresh.id)).toBe(!oldOnly);
          expect(quote.targetIds).toEqual(
            expect.arrayContaining([f.agenda, f.bank]),
          );
          for (const allocation of quote.placements)
            expect(() =>
              validateAdvancementPlacements(f.state, e, allocation, context),
            ).not.toThrow();
          const ability = {
            kind: "activated" as const,
            timing: "corp_main" as const,
            costs: [],
            effects: [e],
          };
          expect(
            canResolveActivatedCardImplementationAbility(
              {} as CardImplementationRuntimeDependencies,
              f.state,
              ability,
              f.source,
            ),
          ).toBe(true);
          const after = structuredClone(f.state);
          const action = advance(f.state, f.agenda);
          const chosen = quote.placements.find((p) => p.length > 0)!;
          placeAdvancementCounters(
            after,
            action,
            {
              sourceCardId: f.source,
              sourceDefinitionId: 721,
              sourceServerId: "r1",
            },
            e,
            chosen,
          );
          const total = chosen.reduce((sum, [, n]) => sum + n, 0);
          if (distribution === "up_to_distinct_targets_one_each") {
            expect(total).toBe(chosen.length);
            expect(total).toBeLessThanOrEqual(amount);
          } else expect(total).toBe(amount);
          for (const id of [f.agenda, f.bank, fresh.id, foreign.id]) {
            const added = chosen.find(([target]) => target === id)?.[1] ?? 0;
            expect(after.cardInstances[id]!.advancementCounters).toBe(
              f.state.cardInstances[id]!.advancementCounters + added,
            );
          }
          if (sameFort) {
            expect(() => quoteAdvancementDistribution(f.state, e)).toThrow(
              "source_fort_missing",
            );
            expect(() =>
              validateAdvancementPlacements(
                f.state,
                e,
                [[foreign.id, amount]],
                context,
              ),
            ).toThrow();
          }
        }
});
