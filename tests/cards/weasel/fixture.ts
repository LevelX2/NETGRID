import { chuckFixture, chuckRunnerDeck } from "../chuck-lie/fixture";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
export const weasel = 1265;
export const weaselRunnerDeck = [
  ...chuckRunnerDeck,
  { cardId: weasel, quantity: 3 },
];
export function weaselFixture({ copies = 2, limit = 12, chuck = false } = {}) {
  const f = chuckFixture({ copies: chuck ? 1 : 0 });
  const s = f.state;
  for (const server of ["hq", "rd", "archives"] as const)
    addRezzedCorpIceForTest(s, 1140, server, `weasel-protection-${server}`);
  const add = (id: string, definitionId: number, zone: "stack" | "rig") => {
    s.cardInstances[id] = {
      instanceId: id,
      definitionId,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone },
      faceup: zone === "rig",
      rezzed: zone === "rig",
      advancementCounters: 0,
      strengthModifier: 0,
    };
    (zone === "stack" ? s.runner.stack : s.runner.rig.resources).push(id);
    return id;
  };
  const ids = Array.from({ length: copies }, (_, i) =>
    add(`weasel-copy-${i}`, weasel, "rig"),
  );
  const top = add("weasel-top", 213, "stack");
  const second = add("weasel-second", 216, "stack");
  s.runner.stack = [
    top,
    second,
    ...s.runner.stack.filter((id) => id !== top && id !== second),
  ];
  for (const id of s.runner.stack.slice(limit)) {
    removeFromAllZones(s, id);
    s.runner.heap.push(id);
    Object.assign(s.cardInstances[id]!, {
      faceup: true,
      rezzed: false,
      zone: { side: "runner", zone: "heap" },
    });
  }
  return { ...f, weaselIds: ids, top, second };
}
