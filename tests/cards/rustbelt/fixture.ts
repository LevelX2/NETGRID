import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRunnerHandCard } from "../electronic-interference/fixture";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { eurotheaterFixture, euroId } from "../eurotheater/fixture";

export const rustbeltId = 1272;
export const secondHardwareId = 345;
export function rustbeltFixture({
  seed = "rustbelt-shared-territory",
  credits = 4,
  alreadyInstalled = true,
} = {}) {
  const f = eurotheaterFixture({ seed, credits: credits + 1 });
  const rust = "rustbelt-new-territory";
  const extra = "rustbelt-second-hardware";
  const newEuro = "rustbelt-next-eurotheater";
  addRunnerHandCard(f.state, rust, rustbeltId);
  addRunnerHandCard(f.state, extra, secondHardwareId);
  addRunnerHandCard(f.state, newEuro, euroId);
  removeFromAllZones(f.state, extra);
  f.state.runner.stack.push(extra);
  Object.assign(f.state.cardInstances[extra]!, {
    faceup: false,
    rezzed: false,
    zone: { side: "runner", zone: "stack" },
  });
  f.state.runner.clicks = 4;
  const state = alreadyInstalled
    ? apply(
        f.state,
        "runner",
        (a) => a.type === "install_card" && a.source === rust,
      )
    : f.state;
  return { ...f, state, rust, extra, newEuro };
}
