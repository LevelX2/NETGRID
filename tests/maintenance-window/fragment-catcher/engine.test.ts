import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { maxHandSize } from "../../../packages/engine/src/ability-engine/effective-values";
import { collectEventModificationCandidates } from "../../../packages/engine/src/game/damage/prevention-sources";
import {
  fixture,
  packet,
  runDamage,
  corpDamage,
  apply,
  choose,
  offer,
  prevent,
  assertReplay,
} from "./fixture";

describe("Fragment Catcher", () => {
  it.each(["net", "meat"] as const)(
    "prevents only the selected amount of each %s packet for no credits or clicks",
    (type) => {
      for (const amount of [1, 2, 3]) {
        const f = fixture();
        f.state.runner.credits = 0;
        const before = packet(f.state, type, amount).state;
        const source = f.installed[733]![0]!;
        const grip = before.runner.grip.length;
        const after = prevent(before, source, 0, Math.min(2, amount));
        expect(after.runner.grip).toHaveLength(grip - Math.max(0, amount - 2));
        expect(after.runner.credits).toBe(0);
        expect(after.runner.clicks).toBe(before.runner.clicks);
        expect(after.cardInstances[source]!.maintenance).toBe(true);
        expect(maxHandSize(after, "runner")).toBe(
          maxHandSize(before, "runner") - 2,
        );
        expect(after.pendingChoice).toBeUndefined();
        assertReplay(before, after);
      }
    },
  );

  it("stacks active bonuses, pays each copy separately and preserves the remaining hand until the normal discard window", () => {
    const f = fixture([733, 733]);
    const [first, second] = f.installed[733]!;
    while (f.state.runner.grip.length < 8) {
      const id = f.state.runner.stack.shift()!;
      f.state.runner.grip.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
    }
    expect(maxHandSize(f.state, "runner")).toBe(f.state.runner.maxHandSize + 4);
    const before = packet(f.state, "net", 5).state;
    let state = prevent(before, first!, 0, 2);
    expect(maxHandSize(state, "runner")).toBe(
      maxHandSize(before, "runner") - 2,
    );
    expect(state.runner.grip).toHaveLength(8);
    expect(
      state.pendingChoice!.options.some(
        (o) => o.metadata?.sourceCardInstanceId === first,
      ),
    ).toBe(false);
    state = prevent(state, second!, 0, 2);
    expect(maxHandSize(state, "runner")).toBe(
      maxHandSize(before, "runner") - 4,
    );
    expect(state.runner.grip).toHaveLength(7);
    expect(state.pendingChoice).toBeUndefined();
    assertReplay(before, state);
    const ended = apply(
      state,
      offer(state, "runner", (a) => a.type === "end_turn"),
    );
    expect(ended.pendingChoice?.source).toBe("discard_phase");
    expect(ended.runner.grip).toHaveLength(7);
    const later = packet(structuredClone(state), "net", 1);
    expect(later.opened).toBe(false);
  });

  it.each(["run", "corp"] as const)(
    "resolves native %s damage and replays the pending window after a snapshot",
    (mode) => {
      const f = fixture();
      const before = mode === "run" ? runDamage(f) : corpDamage(f);
      expect(before.pendingChoice?.side).toBe("runner");
      expect(before.activeSide).toBe(mode === "run" ? "runner" : "corp");
      const snapshot = JSON.parse(JSON.stringify(before));
      expect(getPlayerView(snapshot, "runner")).toEqual(
        getPlayerView(before, "runner"),
      );
      const after = prevent(before, f.installed[733]![0]!, 0, 2);
      const restored = prevent(snapshot, f.installed[733]![0]!, 0, 2);
      expect(hashState(restored)).toBe(hashState(after));
      expect(after.runner.grip).toHaveLength(
        before.runner.grip.length - (mode === "run" ? 1 : 2),
      );
      expect(after.randomCounter).toBeGreaterThan(before.randomCounter);
      assertReplay(before, after);
      expect(
        getLegalActions(after, "runner").some((a) => a.type === "repair_card"),
      ).toBe(false);
    },
  );

  it("allows voluntary pass and partial prevention without banking unused protection", () => {
    const f = fixture();
    const before = packet(f.state, "net", 2).state;
    const passed = choose(before, "pass");
    expect(passed.runner.grip).toHaveLength(before.runner.grip.length - 2);
    expect(
      passed.cardInstances[f.installed[733]![0]!]!.maintenance,
    ).toBeUndefined();
    const partial = prevent(before, f.installed[733]![0]!, 0, 1);
    expect(partial.runner.grip).toHaveLength(before.runner.grip.length - 1);
    expect(packet(structuredClone(partial), "meat", 1).opened).toBe(false);
    assertReplay(before, passed);
    assertReplay(before, partial);
  });

  it("excludes brain, unpreventable and overloaded sources; rejects invalid and stale choices without payment", () => {
    for (const [type, preventable] of [
      ["core", true],
      ["net", false],
      ["meat", false],
    ] as const) {
      const p = packet(fixture().state, type, 2, preventable);
      expect(p.opened).toBe(false);
      expect(collectEventModificationCandidates(p.state, p.event)).toEqual([]);
    }
    const f = fixture();
    const state = packet(f.state, "meat", 3).state;
    const action = offer(state, "runner", (a) => a.type === "resolve_choice");
    const beforeHash = hashState(state);
    for (const [version, option] of [
      [state.stateVersion - 1, state.pendingChoice!.options[1]!.id],
      [state.stateVersion, "invalid"],
    ] as const) {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: version,
        selectedChoices: {
          choiceId: state.pendingChoice!.choiceId,
          selectedOptionIds: [option],
        },
      });
      expect(result.ok).toBe(false);
      expect(hashState(state)).toBe(beforeHash);
    }
    const after = prevent(state, f.installed[733]![0]!, 0, 2);
    expect(packet(structuredClone(after), "meat", 1).opened).toBe(false);
  });

  it("restores both functions through normal maintenance, including discount and restricted funding", () => {
    for (const support of [undefined, 677, 715]) {
      const f = fixture(support ? [733, support] : [733]);
      const source = f.installed[733]![0]!;
      const initialLimit = maxHandSize(f.state, "runner");
      let state = prevent(packet(f.state, "net", 1).state, source, 0, 1);
      expect(maxHandSize(state, "runner")).toBe(initialLimit - 2);
      const credits = state.runner.credits;
      const clicks = state.runner.clicks;
      if (!support) {
        const poor = structuredClone(state);
        poor.runner.credits = 0;
        expect(
          getLegalActions(poor, "runner").some((a) => a.type === "repair_card"),
        ).toBe(false);
        poor.runner.credits = 1;
        poor.runner.clicks = 0;
        expect(
          getLegalActions(poor, "runner").some((a) => a.type === "repair_card"),
        ).toBe(false);
      }
      const repair = offer(
        state,
        "runner",
        (a) =>
          a.type === "repair_card" &&
          a.source === source &&
          (support !== 715 || a.payload?.maintenancePaymentHostedCredits === 1),
      );
      state = apply(state, repair);
      expect(state.runner.clicks).toBe(clicks - 1);
      expect(state.runner.credits).toBe(credits - (support === 715 ? 0 : 1));
      expect(state.cardInstances[source]!.maintenance).toBeUndefined();
      expect(maxHandSize(state, "runner")).toBe(initialLimit);
      expect(packet(structuredClone(state), "net", 1).opened).toBe(true);
    }
  });
});

describe("Wartungsfenster self-trash damage shields", () => {
  it.each([
    {
      definition: 641,
      damage: "net",
      opposite: "meat",
      preventAmount: 2,
      limit: 3,
    },
    {
      definition: 715,
      damage: "meat",
      opposite: "net",
      preventAmount: 1,
      limit: 1,
    },
  ] as const)(
    "offers the installed $definition only for $damage, with its printed bound",
    ({ definition, damage, opposite, preventAmount, limit }) => {
      const f = fixture([definition]);
      const source = f.installed[definition]![0]!;
      const wrong = packet(structuredClone(f.state), opposite, 4);
      expect(wrong.opened).toBe(false);
      const before = packet(f.state, damage, 4).state;
      const available = before.pendingChoice!.options.filter(
        (option) => option.metadata?.sourceCardInstanceId === source,
      );
      expect(
        available.some((option) => option.metadata?.amount === limit),
      ).toBe(true);
      expect(
        available.some((option) => Number(option.metadata?.amount) > limit),
      ).toBe(false);
      const passed = choose(before, "pass");
      expect(passed.runner.rig.hardware).toContain(source);
      const selected = available.find(
        (option) => option.metadata?.amount === preventAmount,
      )!;
      const stopped = choose(before, selected.id);
      expect(stopped.runner.rig.hardware).not.toContain(source);
      expect(stopped.runner.heap).toContain(source);
      expect(stopped.runner.credits).toBe(before.runner.credits);
      expect(stopped.runner.grip).toHaveLength(
        before.runner.grip.length - (4 - preventAmount),
      );
      assertReplay(before, passed);
      assertReplay(before, stopped);
    },
  );
});
