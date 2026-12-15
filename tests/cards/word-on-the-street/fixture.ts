import {
  toolkitFixture,
  toolkitRunnerDeck,
} from "../programmers-toolkit/fixture";
export const wordOnTheStreet = 1213;
export const derek = 1258;
export const wordRunnerDeck = [
  ...toolkitRunnerDeck,
  { cardId: wordOnTheStreet, quantity: 1 },
  { cardId: derek, quantity: 4 },
];
export function wordFixture(copyCount = 4, withTeamwork = false) {
  const f = toolkitFixture({ credits: 1, autoRepair: false });
  function add(definitionId: number, tag: string, zone: "stack" | "grip") {
    const instanceId = `runner-word-${tag}`;
    f.state.runner[zone].push(instanceId);
    f.state.cardInstances[instanceId] = {
      instanceId,
      definitionId,
      faceup: false,
      rezzed: false,
      owner: "runner",
      controller: "runner",
      advancementCounters: 0,
      strengthModifier: 0,
      zone: { side: "runner", zone },
    };
    return instanceId;
  }
  const source = add(wordOnTheStreet, "source", "grip");
  const targets = Array.from({ length: copyCount }, (_, i) =>
    add(derek, `derek-${i}`, "stack"),
  );
  const control = add(346, "hardware", "stack");
  const controlResource = add(290, "non-cyberpunk-resource", "stack");
  const teamwork = withTeamwork ? add(1211, "teamwork", "grip") : undefined;
  return { ...f, source, targets, control, controlResource, teamwork };
}
