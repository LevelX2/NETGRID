import { expect, it } from "vitest";
import {
  getPlayerView,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { definitionFor } from "../../../packages/engine/src/game/state/card-server-lookup";
import { returnRunnerInstalledCardToGrip } from "../../../packages/engine/src/game/engine-runtime-internal/runtime-port-bindings";
import {
  advance,
  assertReplay,
  install,
  installed,
  pick,
  play,
  ready,
} from "./fixture";

it("installs the chosen Connection free and returns exactly that copy, not another same-name copy", () => {
  const f = installed();
  expect(f.opened.runner.credits).toBe(f.s.runner.credits - 3);
  expect(f.after.runner.credits).toBe(f.opened.runner.credits);
  expect(f.after.runner.clicks).toBe(f.s.runner.clicks - 1);
  expect(f.after.randomCounter).toBeGreaterThan(f.opened.randomCounter);
  expect(f.after.runner.rig.resources).toContain(f.target);
  expect(f.after.runner.rig.resources).toContain(f.old);
  expect(getPlayerView(f.opened, "corp").pendingChoice).toBeUndefined();
  expect(
    f.opened.pendingChoice?.options.every(
      (o) =>
        typeof o.value === "string" &&
        definitionFor(f.opened, o.value).subtypes.includes("connection"),
    ),
  ).toBe(true);
  expect(() => pick(f.opened, f.hardware)).toThrow();
  const after = advance(f.after, "runner");
  expect(after.runner.grip).toContain(f.target);
  expect(after.runner.rig.resources).toContain(f.old);
  expect(after.temporaryRunnerConnectionReturns).toBeUndefined();
  assertReplay(f.s, after);
});

it("cancels the binding on the first departure even when the same physical card is installed again", () => {
  const f = installed();
  // Controlled input to the real lifecycle port; the reinstallation and turn end are ordinary legal actions.
  const departed = structuredClone(f.after);
  returnRunnerInstalledCardToGrip(departed, f.target);
  expect(departed.temporaryRunnerConnectionReturns).toBeUndefined();
  const ordinary = install(departed, f.target);
  expect(ordinary.runner.rig.resources).toContain(f.target);
  const end = advance(ordinary, "runner");
  expect(end.runner.rig.resources).toContain(f.target);
  expect(end.runner.rig.resources).toContain(f.old);
  assertReplay(departed, end);
});

it("keeps a Hidden Connection secret at install and at return", () => {
  const f = ready();
  const opened = play(f.s, f.source);
  const after = pick(opened, f.hidden);
  expect(after.cardInstances[f.hidden]?.faceup).toBe(false);
  const installEvent = getPlayerView(after, "corp").publicEvents.at(-1)!;
  expect(
    installEvent.publicPayload.runnerTemporaryConnectionDefinitionId,
  ).toBeUndefined();
  const returned = advance(after, "runner");
  expect(returned.runner.grip).toContain(f.hidden);
  const events = getPlayerView(returned, "corp").publicEvents;
  const outcome = events.find(
    (e) =>
      typeof e.publicPayload.runnerTemporaryConnectionReturnsJson === "string",
  )!;
  expect(
    JSON.parse(
      String(outcome.publicPayload.runnerTemporaryConnectionReturnsJson),
    ),
  ).toEqual([{ sourceDefinitionId: 1073 }]);
  assertReplay(f.s, returned);
});

it("recognizes R018's installed-resource departure reaction at R036's real turn-end", () => {
  const f = installed(ready({ kelp: true }));
  expect(f.after.runner.rig.resources).toContain(f.kelpId);
  const end = advance(f.after, "runner");
  expect(end.runner.grip).toContain(f.target);
  expect(end.runner.heap).toContain(f.kelpId);
  expect(
    getLegalActions(end, "corp").some((a) => a.type === "mandatory_draw"),
  ).toBe(true);
  assertReplay(f.s, end);
});
