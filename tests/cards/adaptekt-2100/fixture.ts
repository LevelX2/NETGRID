import {
  hardwareBundleFixture,
  hardwareBundleRunnerDeck,
} from "../true-value-hardware-bundle/fixture";
export const adaptekt = 1214;
export const tycho = 356;
export const zetatech = 358;
export const cyberneticsChip = 346;
export const nonChipHardware = 351;
export const adaptektRunnerDeck = [
  ...hardwareBundleRunnerDeck,
  ...[adaptekt, tycho, zetatech].map((cardId) => ({ cardId, quantity: 1 })),
];
export function adaptektFixture(credits = 9, onlyChips = false) {
  const f = hardwareBundleFixture(
    onlyChips
      ? [tycho, zetatech]
      : [tycho, tycho, zetatech, cyberneticsChip, nonChipHardware, 276],
    credits,
  );
  const deck = "runner-adaptekt-source";
  f.state.runner.grip.push(deck);
  f.state.cardInstances[deck] = {
    instanceId: deck,
    definitionId: adaptekt,
    faceup: false,
    rezzed: false,
    owner: "runner",
    controller: "runner",
    advancementCounters: 0,
    strengthModifier: 0,
    zone: { side: "runner", zone: "grip" },
  };
  return { ...f, deck };
}
