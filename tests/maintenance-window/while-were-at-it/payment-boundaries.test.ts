import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import {
  quoteMaintenanceRepairTargets,
  maintenanceRepairSelections,
} from "../../../packages/engine/src/mechanics/maintenance-repair";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c37_while-were-at-it.card-spec";
import {
  applyAction,
  getLegalActions,
  hashState,
} from "../../../packages/engine/src/index";
import { fixture, operations, apply } from "./fixture";
afterEach(() => vi.restoreAllMocks());

it("uses the full printed sum (including zero), never substitutes missing maintenance costs", () => {
  const f = fixture();
  const original = registry.cardImplementationForDefinitionId;
  let secondCredits: number | undefined = 3;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const value = original(id);
      if (id !== 671 || !value?.maintenance) return value;
      const { maintenance, ...rest } = value;
      if (secondCredits === undefined) return rest;
      return {
        ...rest,
        maintenance: {
          ...maintenance,
          repair: { ...maintenance.repair, credits: secondCredits },
        },
      };
    },
  );
  const effect = cardSpec.engine.abilities[0]!.effects[0]!;
  if (effect.kind !== "repair_maintained_cards") throw Error("missing effect");
  const quote = () =>
    quoteMaintenanceRepairTargets(f.state, "corp", f.source, effect, [
      f.first,
      f.second,
    ]);
  expect(quote()?.creditCost).toBe(5);
  f.state.corp.credits = 4;
  expect(
    operations(f).some((a) => a.payload?.maintenanceRepairSecondTargetId),
  ).toBe(false);
  secondCredits = 0;
  f.state.corp.credits = 0;
  const zero = operations(f).find((a) => a.payload?.targetCardId === f.second)!;
  expect(zero.costs).toEqual([{ clicks: 1, credits: 0 }]);
  expect(apply(f.state, zero).corp.hq).toHaveLength(f.state.corp.hq.length - 1);
  secondCredits = undefined;
  expect(quote()).toBeUndefined();
  expect(
    maintenanceRepairSelections(f.state, "corp", f.source, effect).every((q) =>
      q.targets.every((t) => t.cardInstanceId !== f.second),
    ),
  ).toBe(true);
});

it.each(["version", "credits", "owner", "uninstalled", "timing"])(
  "rejects %s drift without payment, marker changes or draw",
  (drift) => {
    const f = fixture();
    const action = operations(f).find(
      (a) => a.payload?.maintenanceRepairSecondTargetId,
    )!;
    if (drift === "version") f.state.stateVersion++;
    if (drift === "credits") f.state.corp.credits = 3;
    if (drift === "owner") f.state.cardInstances[f.second]!.owner = "runner";
    if (drift === "uninstalled") {
      const fort = f.state.corp.servers.find((s) => s.root.includes(f.second))!;
      fort.root = fort.root.filter((id) => id !== f.second);
      f.state.corp.hq.push(f.second);
      f.state.cardInstances[f.second]!.zone = { side: "corp", zone: "hq" };
    }
    if (drift === "timing") f.state.timingPoint = "corp_discard.select_cards";
    const before = hashState(f.state);
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: action.expiresAtStateVersion,
    });
    expect(result.ok).toBe(false);
    expect(hashState(f.state)).toBe(before);
  },
);
