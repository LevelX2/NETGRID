import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cyberpunkBreachFixture, hitOnRdId } from "../cyberpunk-breach/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";
import {
  hardwiredId,
  mramId,
  sunburstId,
  zeroCyberneticsId,
} from "../hardwired/fixture";

export const thaneId = 1270;
export const handDefinitions = {
  odd: sunburstId,
  duplicate: sunburstId,
  even: mramId,
  zero: zeroCyberneticsId,
  nonhardware: 1200,
};
export const sourceSeed = { install: 5, corpReturn: 5 };
export function thaneFixture({
  seed = "thane-salvage",
  hardwired = false,
  credits = 0,
  targets = [493, 529, 102],
}: {
  seed?: string;
  hardwired?: boolean;
  credits?: number;
  targets?: number[];
} = {}) {
  const f = cyberpunkBreachFixture({
    seed,
    target: "rd",
    cardId: hitOnRdId,
    cops: 0,
    solos: 1,
    targetCards: targets,
    blockOtherCentrals: true,
  });
  f.before.runner.credits = sourceSeed.install + (hardwired ? 4 : 0) + credits;
  f.before.runner.clicks = 4;
  const thane = "thane-resource";
  const hardwiredIdKey = "thane-hardwired";
  addRunnerHandCard(f.before, thane, thaneId);
  if (hardwired) addRunnerHandCard(f.before, hardwiredIdKey, hardwiredId);
  const hand = {
    odd: "thane-odd",
    duplicate: "thane-duplicate",
    even: "thane-even",
    zero: "thane-zero",
    nonhardware: "thane-nonhardware",
  };
  for (const key of Object.keys(hand) as Array<keyof typeof hand>)
    addRunnerHandCard(f.before, hand[key], handDefinitions[key]);
  let state = apply(
    f.before,
    "runner",
    (a) => a.type === "install_card" && a.source === thane,
  );
  if (hardwired)
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === hardwiredIdKey,
    );
  return { ...f, state, thane, hand };
}
