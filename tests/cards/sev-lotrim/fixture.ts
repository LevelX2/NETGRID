import type { GameState } from "../../../packages/shared/src/index";
import { materialSampleFixture } from "../../../packages/engine/src/test-fixtures/material-sample-fixture";
import {
  apply,
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";

export const sev = 1300;
export const livewire = 309;
export const materialSample = 1256;
export const pileDriver = 259;
export const nash = 1297;

export function putFaceupInHeap(state: GameState, id: string): void {
  removeFromAllZones(state, id);
  state.runner.heap.push(id);
  state.cardInstances[id] = {
    ...state.cardInstances[id]!,
    faceup: true,
    rezzed: true,
    zone: { side: "runner", zone: "heap" },
  };
}

export function sevFixture(install = true) {
  const f = materialSampleFixture([sev, livewire, pileDriver, nash]);
  let runner = f.state;
  const source = moveRunnerCardToGrip(runner, sev);
  const contacts = moveRunnerCardToGrip(runner, livewire);
  runner.runner.credits = 6;
  if (install)
    runner = apply(
      runner,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    );
  putFaceupInHeap(runner, contacts);
  putFaceupInHeap(runner, f.event);
  return { ...f, state: runner, source, contacts };
}
