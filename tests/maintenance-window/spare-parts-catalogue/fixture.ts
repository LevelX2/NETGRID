import { fixture as drawFixture, add } from "../look-what-turned-up/fixture";
export {
  add,
  play,
  choose,
  installOption,
  apply,
  offer,
  assertReplay,
} from "../look-what-turned-up/fixture";
export function fixture(credits = 5) {
  const state = drawFixture();
  state.cardInstances.prep!.definitionId = 1247;
  state.runner.credits = credits;
  add(state, "R&D Interface", "found", "stack");
  return state;
}
