import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cyberpunkBreachFixture } from "../cyberpunk-breach/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";

export const euroId = 1271;
export const otherResource = 386;
export const cyberpunkResource = 1269;
export const hardwareOutsideFilter = 351;
export const programOutsideFilter = 227;

export function eurotheaterFixture({
  seed = "eurotheater-resource-search",
  credits = 2,
  resources = true,
} = {}) {
  const f = cyberpunkBreachFixture({
    seed,
    cardId: euroId,
    cops: 0,
    solos: 0,
    targetCards: [],
    blockOtherCentrals: true,
  });
  f.before.runner.credits = 3 + credits;
  f.before.runner.clicks = 3;
  const targets = {
    ordinary: "euro-ordinary-resource",
    cyberpunk: "euro-cyberpunk-resource",
    hardware: "euro-hardware-hidden",
    program: "euro-program-hidden",
  };
  for (const old of f.before.runner.stack.slice()) {
    removeFromAllZones(f.before, old);
    f.before.runner.heap.push(old);
    Object.assign(f.before.cardInstances[old]!, {
      faceup: true,
      zone: { side: "runner", zone: "heap" },
    });
  }
  for (const [id, definition] of [
    [targets.hardware, hardwareOutsideFilter],
    [targets.program, programOutsideFilter],
    ...(resources
      ? ([
          [targets.ordinary, otherResource],
          [targets.cyberpunk, cyberpunkResource],
        ] as const)
      : []),
  ] as const) {
    addRunnerHandCard(f.before, id, definition);
    removeFromAllZones(f.before, id);
    f.before.runner.stack.push(id);
    Object.assign(f.before.cardInstances[id]!, {
      faceup: false,
      rezzed: false,
      zone: { side: "runner", zone: "stack" },
    });
  }
  const state = apply(
    f.before,
    "runner",
    (a) => a.type === "install_card" && a.source === f.source,
  );
  return { ...f, state, targets };
}
