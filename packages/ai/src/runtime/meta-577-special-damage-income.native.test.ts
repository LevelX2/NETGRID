import { afterEach, describe, expect, it } from "vitest";
import { getLegalActions, hashGameState } from "@netgrid/engine";
import {
  actionHasImmediateCreditGain,
  actionProvidesCredits,
  isBasicCreditAction,
} from "../actions/action-effect-classification";
import {
  native577Step,
  release577Fixtures,
  replay577,
  schlaghund577,
} from "../test-fixtures/meta-577.native.test-support";

afterEach(release577Fixtures);
describe("native conditional damage is never liquid income", () => {
  it.each([0, 6])(
    "publishes no income or future die roll with %s tags",
    (tags) => {
      const state = schlaghund577(tags),
        before = hashGameState(state);
      const actions = getLegalActions(state, "corp"),
        action = actions.find(
          (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
        )!;
      expect(action).toBeDefined();
      expect(action.payload).toMatchObject({
        gainCreditsAmount: 0,
        damageType: "meat",
        potentialDamageAmount: 10,
        randomTagThresholdDamage: true,
        effectKind: "damage",
      });
      expect(action.payload?.damageAmount).toBeUndefined();
      expect(action.payload?.v1921DieRoll).toBeUndefined();
      expect(actionProvidesCredits(action)).toBe(false);
      expect(actionHasImmediateCreditGain(action)).toBe(false);
      expect(isBasicCreditAction(action)).toBe(false);
      const income = actions.find(
        (a) => a.type === "gain_credit" && a.source === "basic_action",
      )!;
      expect(actionProvidesCredits(income)).toBe(true);
      expect(actionHasImmediateCreditGain(income)).toBe(true);
      expect(isBasicCreditAction(income)).toBe(true);
      expect(hashGameState(state)).toBe(before);
    },
  );
  it.each([0, 6])(
    "keeps actual damage, price and RNG separate from income with %s tags",
    (tags) => {
      const state = schlaghund577(tags),
        action = getLegalActions(state, "corp").find(
          (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
        )!;
      const after = native577Step(state, action),
        repeated = native577Step(state, action);
      expect(after.corp.credits).toBe(state.corp.credits);
      expect(after.corp.clicks).toBe(state.corp.clicks - 1);
      expect(after.randomCounter).toBeGreaterThan(state.randomCounter);
      expect(after.randomDrawRecords.length).toBeGreaterThan(
        state.randomDrawRecords.length,
      );
      expect(after.randomDrawRecords).toEqual(repeated.randomDrawRecords);
      expect(after.runner.grip).toHaveLength(
        state.runner.grip.length - (tags === 6 ? 10 : 0),
      );
      expect(after.corp.archives.includes(action.source!)).toBe(tags === 6);
      expect(after.winner).toBeNull();
      expect(hashGameState(after)).toBe(hashGameState(repeated));
      replay577(state, after);
    },
  );
});
