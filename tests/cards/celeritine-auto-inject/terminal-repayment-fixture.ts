import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRunnerHandCard } from "../electronic-interference/fixture";
import { boostRun } from "../celeritine-booster/fixture";
import { basicInjectionRun, celeritineAutoInjectFixture } from "./fixture";

/** Prepared empty Grip, except for the actual played run event when applicable. */
export function terminalRepaymentFixture(kind: "booster" | "injector" | "core" | "later") {
  const f = celeritineAutoInjectFixture({
    credits: 0,
    tags: 0,
    scored: false,
    installedCopies: 2,
  });
  const initial = f.state;
  const source =
    kind === "booster" || kind === "later"
      ? f.boosterId
      : kind === "core"
        ? "terminal-lucidrine"
        : undefined;
  if (kind === "core") addRunnerHandCard(initial, source!, 310);
  const buffer =
    kind === "later" ? initial.runner.grip.find((id) => id !== source) : undefined;
  for (const id of initial.runner.grip.filter((id) => id !== source && id !== buffer)) {
    removeFromAllZones(initial, id);
    initial.runner.heap.unshift(id);
    initial.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  if (kind === "booster")
    return { initial, ended: boostRun(initial, f.boosterId, "archives") };
  if (kind === "core")
    return {
      initial,
      ended: apply(
        initial,
        "runner",
        (a) =>
          a.type === "play_event" && a.source === source && a.payload?.serverId === "archives",
      ),
    };
  const first = basicInjectionRun(initial, "archives");
  return {
    initial,
    first,
    ended:
      kind === "later"
        ? boostRun(first, f.boosterId, "archives")
        : basicInjectionRun(first, "archives"),
  };
}

/** A native abort captures Tokyo-Chiba's reward before lethal repayment. */
export function terminalQueuedRewardFixture() {
  const f = celeritineAutoInjectFixture({
    credits: 0,
    tags: 2,
    scored: true,
    installedCopies: 2,
  });
  const initial = f.state;
  addRezzedCorpRootForTest(initial, 583, "rd", "terminal-tokyo");
  for (const id of initial.runner.grip.filter((id) => id !== f.boosterId)) {
    removeFromAllZones(initial, id);
    initial.runner.heap.unshift(id);
    initial.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  const run = boostRun(initial, f.boosterId, "rd");
  const ended = applyChoice(run, "runner", "end");
  return { initial, run, ended };
}
