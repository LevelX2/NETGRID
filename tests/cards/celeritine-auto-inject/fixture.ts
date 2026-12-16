import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  celeritineBoosterFixture,
  celeritineBoosterFundingFixture,
} from "../celeritine-booster/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";

export const celeritineAutoInject = 1277;
export function celeritineAutoInjectFixture(
  options: Parameters<typeof celeritineBoosterFixture>[0] & {
    installedCopies?: number;
    gripCopies?: number;
  } = {},
) {
  const f = celeritineBoosterFixture(options);
  const total = (options.installedCopies ?? 0) + (options.gripCopies ?? 0);
  const injectors = Array.from({ length: total }, (_, index) => {
    const id = `celer-inject-${index}`;
    addRunnerHandCard(f.state, id, celeritineAutoInject);
    if (index < (options.installedCopies ?? 0)) {
      removeFromAllZones(f.state, id);
      f.state.runner.rig.hardware.push(id);
      Object.assign(f.state.cardInstances[id]!, {
        zone: { side: "runner", zone: "rig" },
        rezzed: true,
        faceup: true,
      });
    }
    return id;
  });
  return { ...f, injectors };
}
type State = ReturnType<typeof celeritineAutoInjectFixture>["state"];
export const basicInjectionRun = (state: State, serverId = "rd") =>
  apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === serverId,
  );
export const installInjector = (state: State, source: string) =>
  apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );

/** A real start offers three liquid credits before the known wall, not retained income. */
export function celeritineAutoInjectFundingFixture() {
  const f = celeritineBoosterFundingFixture();
  removeFromAllZones(f.state, f.boosterId);
  f.state.runner.heap.unshift(f.boosterId);
  f.state.cardInstances[f.boosterId]!.zone = { side: "runner", zone: "heap" };
  const injector = "funded-auto-inject";
  addRunnerHandCard(f.state, injector, celeritineAutoInject);
  removeFromAllZones(f.state, injector);
  f.state.runner.rig.hardware.push(injector);
  Object.assign(f.state.cardInstances[injector]!, {
    zone: { side: "runner", zone: "rig" },
    rezzed: true,
    faceup: true,
  });
  return { ...f, injector };
}
