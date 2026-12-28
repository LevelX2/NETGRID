import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import type { CardIcebreakerStrengthModifierImplementation } from "../../../packages/cards/src/engine/definition-modifier-contracts";
import { assertCardSpecContract } from "../../../packages/cards/src/card-spec-validation";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r62_spindle-s-2.card-spec";
import {
  getPlayerView,
  validateGameState,
} from "../../../packages/engine/src/index";
import { icebreakerStrengthModifier } from "../../../packages/engine/src/ability-engine/icebreaker-strength-modifiers";
import { projectVisibleConditionalStrengthForRig } from "../../../packages/engine/src/ability-engine/conditional-icebreaker-strength-projection";
import {
  fixture,
  install,
  strength,
  encounter,
  nextSideTurn,
  apply,
  choose,
  offer,
  assertReplay,
  SPINDLE,
  HARDWARE,
} from "./fixture";
afterEach(() => vi.restoreAllMocks());
const targets = [
  "own_active_installed_icebreakers",
  "source_active_installed_icebreaker",
] as const;
function modifier(rule: CardIcebreakerStrengthModifierImplementation) {
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const card = original(id);
      return id === SPINDLE && card ? { ...card, modifiers: [rule] } : card;
    },
  );
}
it.each(
  targets.flatMap((target) =>
    [1, 3].flatMap((amount) =>
      (["hardware", "program", "resource"] as const).map((cardType) => ({
        target,
        amount,
        cardType,
      })),
    ),
  ),
)(
  "keeps independent $cardType condition, $target and amount $amount through normal installation",
  ({ target, amount, cardType }) => {
    const rule = {
      ...cardSpec.engine.modifiers[0]!,
      target,
      amount,
      condition: { kind: "installed_card_this_turn" as const, cardType },
    };
    expect(() =>
      assertCardSpecContract({
        ...cardSpec,
        engine: { ...cardSpec.engine, modifiers: [rule] },
      }),
    ).not.toThrow();
    modifier(rule);
    const f = fixture([SPINDLE, 228, HARDWARE, 366]);
    let s = install(install(f.state, f.cards[0]!), f.cards[1]!);
    expect(strength(s, f.cards[0]!)).toBe(
      cardType === "program" ? 2 + amount : 2,
    );
    if (cardType !== "program")
      s = install(s, f.cards[cardType === "hardware" ? 2 : 3]!);
    expect(strength(s, f.cards[0]!)).toBe(2 + amount);
    expect(strength(s, f.cards[1]!)).toBe(
      5 + (target === targets[0] ? amount : 0),
    );
    const inactive = structuredClone(s);
    inactive.cardInstances[f.cards[0]!]!.maintenance = true;
    expect(icebreakerStrengthModifier(inactive, f.cards[0]!)).toBe(0);
    expect(icebreakerStrengthModifier(inactive, f.cards[1]!)).toBe(0);
    s = nextSideTurn(s);
    expect(strength(s, f.cards[0]!)).toBe(2);
    expect(strength(s, f.cards[1]!)).toBe(5);
    assertReplay(f.before, s);
  },
);
it.each(
  targets.flatMap((target) => [1, 3].map((amount) => ({ target, amount }))),
)(
  "uses the same modifier after paid choice continuation: $target, $amount",
  ({ target, amount }) => {
    modifier({
      ...cardSpec.engine.modifiers[0]!,
      target,
      amount,
      condition: { kind: "installed_card_this_turn", cardType: "hardware" },
    });
    const f = fixture([SPINDLE, 228, HARDWARE, 719]);
    let s = install(install(f.state, f.cards[0]!), f.cards[1]!);
    s = apply(
      s,
      offer(s, "runner", "play_event", (a) => a.source === f.cards[3]),
    );
    const option = s.pendingChoice!.options.find(
      (o) => o.runnerInstallAction?.payload?.cardId === f.cards[2],
    )!;
    expect(strength(s, f.cards[0]!)).toBe(2);
    s = choose(s, option.id);
    expect(strength(s, f.cards[0]!)).toBe(2 + amount);
    expect(strength(s, f.cards[1]!)).toBe(
      5 + (target === targets[0] ? amount : 0),
    );
    assertReplay(f.before, s);
  },
);
it.each(targets)(
  "also supports the independent counter condition and target %s in live and visible projections",
  (target) => {
    modifier({
      ...cardSpec.engine.modifiers[0]!,
      target,
      amount: 3,
      condition: {
        kind: "encountered_ice_counter_at_least",
        counterType: "strain",
        minimum: 2,
      },
    });
    const f = fixture([SPINDLE, 228]);
    let s = install(install(f.state, f.cards[0]!), f.cards[1]!);
    expect(strength(s, f.cards[0]!)).toBe(2);
    s.cardInstances[f.ice]!.counters = { strain: 1 };
    s = encounter(s, f.ice);
    expect(strength(s, f.cards[0]!)).toBe(2);
    s.cardInstances[f.ice]!.counters = { strain: 2 };
    expect(strength(s, f.cards[0]!)).toBe(5);
    expect(strength(s, f.cards[1]!)).toBe(5 + (target === targets[0] ? 3 : 0));
    const view = getPlayerView(s, "runner");
    const ice = view.servers.find((x) => x.id === "rd")!.ice;
    const projected = projectVisibleConditionalStrengthForRig(
      view.own.rig!,
      view.own.rig!,
      ice,
      s.stateVersion,
    );
    expect(projected.status).toBe("complete");
    if (projected.status === "complete")
      expect(
        projected.ice[0]!.effectiveRunQuote?.conditionalIcebreakerStrength,
      ).toEqual(ice[0]!.effectiveRunQuote?.conditionalIcebreakerStrength);
  },
);
it("fails closed on malformed conditions and invalid historical receipts", () => {
  for (const condition of [
    { kind: "installed_card_this_turn", cardType: "ice" },
    { kind: "installed_card_this_turn", cardType: "hardware", minimum: 1 },
    {
      kind: "encountered_ice_counter_at_least",
      counterType: "strain",
      minimum: 0,
    },
  ])
    expect(() =>
      assertCardSpecContract({
        ...cardSpec,
        engine: {
          ...cardSpec.engine,
          modifiers: [
            {
              ...cardSpec.engine.modifiers[0]!,
              condition:
                condition as unknown as CardIcebreakerStrengthModifierImplementation["condition"],
            },
          ],
        },
      }),
    ).toThrow();
  const f = fixture();
  f.state.runnerInstalledCardTypesThisTurn = {
    turnSerial: f.state.turnSerial! + 1,
    cardTypes: ["hardware"],
  };
  expect(validateGameState(f.state).errors).toContain(
    "runner_installation_history_invalid",
  );
});

it.each(targets)(
  "projects the full paid installation and every receiver for %s",
  (target) => {
    modifier({
      ...cardSpec.engine.modifiers[0]!,
      target,
      amount: 3,
      condition: { kind: "installed_card_this_turn", cardType: "hardware" },
    });
    const f = fixture([SPINDLE, 228, HARDWARE]);
    const s = install(install(f.state, f.cards[0]!), f.cards[1]!);
    const a = offer(
      s,
      "runner",
      "install_card",
      (a) => a.source === f.cards[2],
    );
    const q = a.runnerInitialPoolInstallQuote!;
    expect(q).toMatchObject({
      complete: true,
      stateVersion: s.stateVersion,
      actionId: a.actionId,
      targetCardInstanceId: f.cards[2],
      targetDefinitionId: HARDWARE,
    });
    if (!q.complete) throw Error(q.reason);
    const after = apply(s, a),
      actual = getPlayerView(after, "runner");
    const receiverStrengths = (rig: typeof actual.own.rig) =>
      rig
        ?.map((c) => [c.instanceId, c.strength] as const)
        .sort(([left], [right]) => left.localeCompare(right));
    expect(receiverStrengths(q.after.own.rig)).toEqual(
      receiverStrengths(actual.own.rig),
    );
    expect(q.after.own.credits).toBe(after.runner.credits);
    expect(
      q.after.own.rig?.find((c) => c.instanceId === f.cards[0])?.strength,
    ).toBe(5);
    expect(
      q.after.own.rig?.find((c) => c.instanceId === f.cards[1])?.strength,
    ).toBe(target === targets[0] ? 8 : 5);
    const view = getPlayerView(s, "runner");
    const proposed = [
      ...view.own.rig!,
      view.own.gripOrHq.find((c) => c.instanceId === f.cards[2])!,
    ];
    expect(
      projectVisibleConditionalStrengthForRig(
        view.own.rig!,
        proposed,
        view.servers.flatMap((s) => s.ice),
        s.stateVersion,
      ),
    ).toEqual({
      status: "unknown",
      reason: "native_installation_projection_required",
    });
    assertReplay(s, after);
  },
);
