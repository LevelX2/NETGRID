import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cyberpunkBreachFixture } from "../cyberpunk-breach/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";

export const hardwiredId = 1268;
export const stimulatorId = 193;
export const sunburstId = 209;
export const rdInterfaceId = 351;
export const mramId = 345;
export const zeroCyberneticsId = 1215;
export function hardwiredFixture(
  seed = "hardwired-core-damage",
  { core = 3, credits = 6, grip = true } = {},
) {
  const f = cyberpunkBreachFixture({
    seed,
    cardId: hardwiredId,
    cops: 0,
    solos: 0,
    targetCards: [],
  });
  if (!grip) {
    for (const id of f.before.runner.grip.slice()) {
      if (id === f.source) continue;
      removeFromAllZones(f.before, id);
      f.before.runner.stack.push(id);
      Object.assign(f.before.cardInstances[id]!, {
        faceup: false,
        rezzed: false,
        zone: { side: "runner", zone: "stack" },
      });
    }
  }
  const hand = {
    cheap: "hardwired-cheap",
    costed: "hardwired-costed",
    plain: "hardwired-non-cybernetics",
    mram: "hardwired-mram",
    free: "hardwired-free",
  };
  for (const [id, definitionId] of [
    [hand.cheap, stimulatorId],
    [hand.costed, sunburstId],
    [hand.plain, rdInterfaceId],
    [hand.mram, mramId],
    [hand.free, zeroCyberneticsId],
  ] as const)
    addRunnerHandCard(f.before, id, definitionId);
  f.before.runner.coreDamage = core;
  f.before.runner.clicks = 4;
  f.before.runner.credits = 4 + credits;
  const state = apply(
    f.before,
    "runner",
    (a) => a.type === "install_card" && a.source === f.source,
  );
  return { ...f, state, hand };
}
