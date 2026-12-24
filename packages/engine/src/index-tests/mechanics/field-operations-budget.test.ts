import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../index";
import { selectedOnPlayBinding } from "../../ability-engine/on-play-ability-selection";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { fixture, modes, play, prevent, assertReplay } from "../../../../../tests/maintenance-window/field-operations-budget/fixture";

describe("Field Operations Budget", () => {
  it.each([0, 1, 3])(
    "offers exclusive modes at %i tags, with upfront payment",
    (tags) => {
      const before = fixture({ tags });
      const actions = modes(before);
      expect(
        actions.map((a) => a.payload?.cardImplementationEffectKind),
      ).toEqual(tags ? ["gain_credits", "damage"] : ["gain_credits"]);
      expect(new Set(actions.map((a) => a.actionId)).size).toBe(actions.length);
      expect(
        actions.every(
          (a) => a.costs[0]?.credits === 2 && a.costs[0]?.clicks === 1,
        ),
      ).toBe(true);
      const after = play(before, "gain_credits");
      expect(after.corp.credits).toBe(5);
      expect(after.corp.clicks).toBe(before.corp.clicks - 1);
      expect(after.runner.grip).toEqual(before.runner.grip);
      expect(after.runner.tags).toBe(tags);
      expect(after.corp.archives).toContain(actions[0]!.source);
      expect(modes(fixture({ tags, credits: 1 }))).toEqual([]);
      assertReplay(before, after);
    },
  );

  it("revalidates mode, side, timing, funds and state version without mutations", () => {
    const original = fixture({ tags: 1 });
    const damage = modes(original).find(
      (a) => a.payload?.cardImplementationEffectKind === "damage",
    )!;
    for (const variant of [
      "tag",
      "credits",
      "side",
      "stale",
      "mode",
      "timing",
    ]) {
      const state = structuredClone(original);
      if (variant === "tag") state.runner.tags = 0;
      if (variant === "credits") state.corp.credits = 1;
      if (variant === "timing") state.corp.clicks = 0;
      const before = hashState(state);
      const result = applyAction(state, {
        matchId: state.matchId,
        side: variant === "side" ? "runner" : "corp",
        actionId:
          variant === "mode" ? damage.actionId + ":invalid" : damage.actionId,
        clientKnownStateVersion:
          state.stateVersion - (variant === "stale" ? 1 : 0),
      });
      expect(result.ok, variant).toBe(false);
      expect(hashState(state)).toBe(before);
    }
    const unbound = structuredClone(damage);
    delete unbound.abilityRef;
    expect(() =>
      selectedOnPlayBinding(CARD_DEFINITIONS_BY_ID[727]!, unbound),
    ).toThrow(/Spielmodus/);
  });

  it.each([2, 3, 5])(
    "applies one random damage packet against %i cards",
    (grip) => {
      const before = fixture({ tags: 1, grip });
      const after = play(before, "damage");
      expect(after.corp.credits).toBe(0);
      expect(after.corp.clicks).toBe(before.corp.clicks - 1);
      expect(after.runner.tags).toBe(1);
      expect(after.runner.grip).toHaveLength(Math.max(0, grip - 3));
      const lost = before.runner.grip.filter((id) => !after.runner.grip.includes(id));
      expect(lost).toHaveLength(Math.min(3, grip));
      expect(after.runner.heap.filter((id) => !before.runner.heap.includes(id)).sort()).toEqual([...lost].sort());
      for (const id of lost) expect(after.cardInstances[id]?.zone).toEqual({ side: "runner", zone: "heap" });
      expect(after.winner).toBe(grip < 3 ? "corp" : null);
      expect(after.randomCounter - before.randomCounter).toBe(
        Math.min(3, grip),
      );
      expect(after.eventLog.at(-1)!.publicPayload).toMatchObject({
        damageType: "meat",
        damageAmount: 3,
      });
      const remaining = after.runner.grip;
      for (const side of ["corp", "runner"] as const) {
        const payload = JSON.stringify(
          getPlayerView(after, side).publicEvents.at(-1),
        );
        for (const id of remaining) expect(payload).not.toContain(id);
      }
      expect(hashState(play(before, "damage"))).toBe(hashState(after));
      assertReplay(before, after);
    },
  );

  it.each([0, 1, 3])(
    "keeps the damage mode after preventing %i damage",
    (amount) => {
      const before = fixture({ tags: 1, prevention: true });
      const pending = play(before, "damage");
      expect(pending.pendingChoice?.side).toBe("runner");
      expect(pending.randomCounter).toBe(before.randomCounter);
      expect(pending.corp.credits).toBe(0);
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(pending, side).publicEvents.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          eventModificationWindowOpened: true,
          affectedSide: "runner",
          imminentDamageAmount: 3,
          imminentDamageType: "meat",
        });
        expect(event.publicPayload.damageResolved).toBeUndefined();
        for (const id of pending.runner.grip)
          expect(JSON.stringify(event)).not.toContain(id);
      }
      const after = prevent(pending, amount);
      expect(after.pendingChoice).toBeUndefined();
      expect(after.runner.grip.length).toBe(
        before.runner.grip.length - 3 + amount,
      );
      expect(after.corp.credits).toBe(0);
      expect(after.runner.tags).toBe(1);
      assertReplay(before, after);
    },
  );

  it("rejects replacing the paid damage mode during its prevention continuation", () => {
    const before = fixture({ tags: 1, prevention: true });
    const income = modes(before).find(
      (action) =>
        action.payload?.cardImplementationEffectKind === "gain_credits",
    )!;
    const pending = play(before, "damage");
    pending.pendingOnPlayDamageContinuation!.originAction =
      structuredClone(income);
    const action = getLegalActions(pending, "runner").find(
      (entry) => entry.type === "resolve_choice",
    )!;
    const hash = hashState(pending);
    const result = applyAction(pending, {
      matchId: pending.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: pending.stateVersion,
      selectedChoices: {
        choiceId: pending.pendingChoice!.choiceId,
        selectedOptionIds: ["pass"],
      },
    });
    expect(result.ok).toBe(false);
    if (result.ok) throw Error("A changed damage mode must fail.");
    expect(result.error.message).toBe(
      "on_play_damage_continuation_binding_invalid",
    );
    expect(hashState(pending)).toBe(hash);
  });

  it("pays again for a second copy, retaining the tag and replaying both packets", () => {
    const before = fixture({ tags: 1, credits: 4, copies: 2, grip: 6 });
    const middle = play(before, "damage");
    expect(middle.corp.credits).toBe(2);
    expect(middle.runner.grip).toHaveLength(3);
    const after = play(middle, "damage");
    expect(after.corp.credits).toBe(0);
    expect(after.corp.clicks).toBe(before.corp.clicks - 2);
    expect(after.runner.grip).toHaveLength(0);
    expect(after.winner).toBeNull();
    expect(after.runner.tags).toBe(1);
    assertReplay(before, after);
  });
});
