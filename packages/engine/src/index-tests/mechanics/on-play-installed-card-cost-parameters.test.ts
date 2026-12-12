import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import type { OnPlayCardAbilityImplementation } from "../../ability-engine/definition-types";
import * as registry from "../../card-implementations/registry";
import * as capabilities from "../../ability-engine/card-capability-binding";
import * as playCost from "../../game/payment/play-cost";
import {
  stillWorthSomethingFixture,
  sellHardware,
} from "../../test-fixtures/still-worth-something";
import {
  apply,
  moveRunnerCardToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import * as playAbility from "../../ability-engine/card-implementation-runtime-shared";

afterEach(() => vi.restoreAllMocks());
function variant(
  extraClick: 0 | 1,
  damage: number,
  price: number,
  run: boolean,
) {
  const project = (
    a: OnPlayCardAbilityImplementation,
  ): OnPlayCardAbilityImplementation => ({
    ...a,
    costs: {
      kind: "printed",
      additionalClicks: extraClick,
      ...(damage ? { additionalUnpreventableNetDamage: damage } : {}),
      additionalInstalledCardTrash: { cardType: "hardware", amount: 1 },
    },
    ...(run
      ? {
          effects: [
            {
              kind: "make_run",
              target: { kind: "chosen_server", allowedServers: ["hq", "rd"] },
              visibility: "public",
            },
          ] as OnPlayCardAbilityImplementation["effects"],
        }
      : {}),
  });
  // The host retains its registry function; bind its click-price primitive to
  // the same variant as the live initial/continuation capability readers.
  const clicks = playAbility.onPlayCardImplementationClickCost;
  vi.spyOn(playAbility, "onPlayCardImplementationClickCost").mockImplementation(
    (a) =>
      a.costs !== "printed" && a.costs.additionalInstalledCardTrash
        ? 1 + extraClick
        : clicks(a),
  );
  const impl = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const original = impl(id);
      return id === 1224 && original
        ? {
            ...original,
            abilities: original.abilities!.map((a) =>
              a.kind === "on_play" ? project(a) : a,
            ),
          }
        : original;
    },
  );
  const binding = capabilities.onPlayAbilityBindingForDefinition;
  vi.spyOn(
    capabilities,
    "onPlayAbilityBindingForDefinition",
  ).mockImplementation((def, sources) => {
    const b = binding(def, sources);
    return def.id === 1224 && b ? { ...b, ability: project(b.ability) } : b;
  });
  const continued = capabilities.onPlayAbilityForCapabilityIdentity;
  vi.spyOn(
    capabilities,
    "onPlayAbilityForCapabilityIdentity",
  ).mockImplementation((def, identity, sources) => {
    const a = continued(def, identity, sources);
    return def.id === 1224 && a ? project(a) : a;
  });
  const printed = playCost.fixedPlayCostCredits;
  vi.spyOn(playCost, "fixedPlayCostCredits").mockImplementation((def) =>
    def.id === 1224 ? price : printed(def),
  );
}
const cases = ([0, 1] as const).flatMap((extra) =>
  [0, 1].flatMap((damage) =>
    [0, 2].flatMap((price) =>
      [false, true].map((run) => ({ extra, damage, price, run })),
    ),
  ),
);
describe("independent parameters of the installed-hardware play cost", () => {
  it.each(cases)(
    "composes extra click $extra, damage $damage, price $price and run=$run",
    ({ extra, damage, price, run }) => {
      variant(extra, damage, price, run);
      const f = stillWorthSomethingFixture();
      moveRunnerCardToGrip(f.state, 731);
      f.state.runner.credits = price;
      const offers = getLegalActions(f.state, "runner").filter(
        (a) => a.type === "play_event" && a.source === f.source,
      );
      expect(offers).toHaveLength(run ? 2 : 1);
      expect(
        offers.every(
          (a) =>
            a.costs[0]?.clicks === 1 + extra && a.costs[0]?.credits === price,
        ),
      ).toBe(true);
      for (const a of offers) {
        expect(a.payload?.onPlayTrashCardId).toBe(f.target);
        expect(a.runnerInstalledCardCostQuote?.complete).toBe(!damage);
        if (damage) {
          expect(a.runnerInstalledCardCostQuote).not.toHaveProperty("after");
          expect(a.runnerDrawTaxQuote?.complete).not.toBe(true);
        }
      }
      const before = structuredClone(f.state);
      const after = apply(
        f.state,
        "runner",
        (a) => a.actionId === offers[0]!.actionId,
      );
      expect(after.runner.rig.hardware).not.toContain(f.target);
      expect(after.runner.heap).toEqual(
        expect.arrayContaining([f.source, f.target]),
      );
      expect(after.runner.clicks).toBe(3 - extra);
      expect(after.runner.credits).toBe(run ? 0 : 4);
      expect(after.runner.grip).toHaveLength(2 - 1 - damage + (run ? 0 : 1));
      expect(Boolean(after.run)).toBe(run);
      expect(validateGameState(after).errors).toEqual([]);
      const replay = replayEvents(
        before,
        after.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(after));
      if (price) {
        const poor = structuredClone(before);
        poor.runner.credits = price - 1;
        expect(
          getLegalActions(poor, "runner").some(
            (a) => a.source === f.source && a.type === "play_event",
          ),
        ).toBe(false);
      }
      if (extra) {
        const short = structuredClone(before);
        short.runner.clicks = 1;
        expect(
          getLegalActions(short, "runner").some(
            (a) => a.source === f.source && a.type === "play_event",
          ),
        ).toBe(false);
      }
    },
  );
  it("retains the selected hardware across a real payment-support window and charges it once", () => {
    variant(1, 0, 2, false);
    const f = stillWorthSomethingFixture();
    const support = "hardware_sale_support";
    f.state.runner.rig.resources.push(support);
    f.state.cardInstances[support] = {
      ...f.state.cardInstances[f.target]!,
      instanceId: support,
      definitionId: 210,
      faceup: false,
      rezzed: false,
    };
    const initial = structuredClone(f.state);
    let s = sellHardware(f.state, f.source, f.target);
    expect(s.runnerCostPenaltySupportWindow).toBeDefined();
    expect(s.runner.grip).toContain(f.source);
    expect(s.runner.rig.hardware).toContain(f.target);
    expect(s.runner.clicks).toBe(4);
    s = apply(
      s,
      "runner",
      (a) =>
        a.payload?.cardId === support &&
        a.payload?.cardImplementationAbilityTiming ===
          "runner_cost_penalty_support",
    );
    s = sellHardware(s, f.source, f.target);
    expect(s.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(s.runner.credits).toBe(4);
    expect(s.runner.clicks).toBe(2);
    expect(s.runner.heap.filter((id) => id === f.target)).toHaveLength(1);
    expect(s.runner.stack).toHaveLength(initial.runner.stack.length - 1);
    expect(validateGameState(s).errors).toEqual([]);
    const replay = replayEvents(
      initial,
      s.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(s));
  });
});
