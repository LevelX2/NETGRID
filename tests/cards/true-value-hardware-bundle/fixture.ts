import {
  toolkitFixture,
  toolkitRunnerDeck,
} from "../programmers-toolkit/fixture";
type GameState = ReturnType<typeof toolkitFixture>["state"];

export const trueValueHardwareBundle = 1212;
export const mram = 346;
export const rdInterface = 351;
export const reconstructor = 354;
export const hardwareBundleRunnerDeck = [
  ...toolkitRunnerDeck,
  ...[trueValueHardwareBundle, mram, rdInterface, reconstructor].map(
    (cardId) => ({ cardId, quantity: 1 }),
  ),
];

function addGrip(state: GameState, definitionId: number, tag: string) {
  const instanceId = `runner-hardware-bundle-${tag}`;
  state.runner.grip.push(instanceId);
  state.cardInstances[instanceId] = {
    instanceId,
    definitionId,
    owner: "runner",
    controller: "runner",
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
    zone: { side: "runner", zone: "grip" },
  };
  return instanceId;
}

export function hardwareBundleFixture(
  ids: readonly number[] = [
    mram,
    mram,
    rdInterface,
    reconstructor,
    reconstructor,
    reconstructor,
  ],
  credits = 6,
) {
  const f = toolkitFixture({ credits, autoRepair: false });
  const retained = f.state.runner.grip.splice(0);
  for (const id of retained) {
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    f.state.runner.stack.push(id);
  }
  const prep = addGrip(f.state, trueValueHardwareBundle, "prep");
  const targets = ids.map((id, i) => addGrip(f.state, id, `item-${i}`));
  return { ...f, prep, targets };
}
