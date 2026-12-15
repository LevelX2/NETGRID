import { adaptektFixture, adaptektRunnerDeck } from "../adaptekt-2100/fixture";
import { icepickEncounter } from "../icepick-prototype/fixture";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
export const wutech = 1259;
export const umbrella = 398;
export const wutechRunnerDeck = [
  ...adaptektRunnerDeck,
  { cardId: wutech, quantity: 2 },
  { cardId: umbrella, quantity: 1 },
];
type S = ReturnType<typeof adaptektFixture>["state"];
function add(
  s: S,
  definitionId: number,
  tag: string,
  zone: "hardware" | "resources" | "grip",
) {
  const instanceId = `runner-prototype-${tag}`;
  if (zone === "grip") s.runner.grip.push(instanceId);
  else s.runner.rig[zone].push(instanceId);
  s.cardInstances[instanceId] = {
    instanceId,
    definitionId,
    faceup: zone !== "grip",
    rezzed: false,
    owner: "runner",
    controller: "runner",
    advancementCounters: 0,
    strengthModifier: 0,
    zone: { side: "runner", zone: zone === "grip" ? "grip" : "rig" },
  };
  return instanceId;
}
export function wutechEncounter({
  protect = false,
  copies = 1,
  contest = false,
}: { protect?: boolean; copies?: number; contest?: boolean } = {}) {
  const f = icepickEncounter({ credits: contest ? 2 : 3, contest });
  const prototypes = Array.from({ length: copies }, (_, i) =>
    add(f.encounter, wutech, `wutech-${i}`, "hardware"),
  );
  const shield = protect
    ? add(f.encounter, umbrella, "umbrella", "resources")
    : undefined;
  return { ...f, prototypes, shield };
}
export function wutechInstallFixture(credits = 0) {
  const f = adaptektFixture(credits, true);
  for (const id of [...f.state.runner.grip]) {
    removeFromAllZones(f.state, id);
    f.state.runner.stack.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const prototype = add(f.state, wutech, "source", "grip");
  const install = () =>
    apply(
      f.state,
      "runner",
      (a) => a.source === prototype && a.type === "install_card",
    );
  return { ...f, prototype, install };
}

export function wutechDeckReplacementFixture() {
  const f = wutechInstallFixture(15);
  const oldDeck = add(f.state, 350, "older-deck", "grip");
  const newDeck = add(f.state, 1214, "newer-deck", "grip");
  return { ...f, oldDeck, newDeck };
}
