import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import { assertReplay, choose, exposed, exposure } from "./fixture";

it("exposes both ICE in slot order but never the root content or the other Fort", () => {
  const f = exposed();
  expect(f.opened.runner.credits).toBe(f.s.runner.credits - 1);
  const runner = getPlayerView(f.after, "runner");
  expect(
    runner.servers
      .find((s) => s.id === "r1")
      ?.ice.map((ice) => ice.definitionId),
  ).toEqual([449, 435]);
  expect(runner.servers.find((s) => s.id === "r1")?.root[0]?.known).toBe(false);
  expect(runner.servers.find((s) => s.id === "rd")?.ice[0]?.known).toBe(false);
  const parsed = runner.publicEvents.find(
    (e) => e.publicPayload.scopedFortExposureResolved === true,
  )?.publicPayload;
  expect(parsed?.scopedFortExposureCount).toBe(2);
  expect(parsed?.exposedPositionKeys).toBe("ice:0,ice:1");
  const closed = choose(f.after, "runner", "done");
  expect(closed.pendingChoice).toBeUndefined();
  assertReplay(f.s, closed);
});
it("a legal empty Fort exposes nothing, and already-visible ICE adds no duplicate reveal", () => {
  const f = exposure({ known: true });
  const empty = choose(f.opened, "runner", "fort_archives");
  expect(empty.pendingChoice).toBeUndefined();
  const visible = choose(f.opened, "runner", "fort_r1");
  const e = getPlayerView(visible, "runner").publicEvents.find(
    (e) => e.publicPayload.scopedFortExposureResolved === true,
  )?.publicPayload;
  expect(e?.scopedFortExposureCount).toBe(1);
  expect(e?.publicRevealDefinitionIds).toBe("449");
  assertReplay(f.s, empty);
  assertReplay(f.s, visible);
});
it("allows normal paid prevention of one ICE while the rest continues natively", () => {
  const f = exposure({ prevent: true });
  const pending = choose(f.opened, "runner", "fort_r1");
  expect(pending.activeSide).toBe("corp");
  const blocked = choose(pending, "corp", `department_${f.preventer}`);
  expect(blocked.corp.credits).toBe(pending.corp.credits - 1);
  expect(blocked.activeSide).toBe("corp");
  const resolved = choose(blocked, "corp", "pass");
  const view = getPlayerView(resolved, "runner");
  const ice = view.servers.find((s) => s.id === "r1")!.ice;
  expect(ice[0]?.known).toBe(false);
  expect(ice[1]?.definitionId).toBe(435);
  const e = view.publicEvents.find(
    (e) => e.publicPayload.scopedFortExposureResolved === true,
  )?.publicPayload;
  expect(e?.publicRevealDefinitionIds).toBe("435");
  assertReplay(f.s, resolved);
});
