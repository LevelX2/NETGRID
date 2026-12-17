import { expect, it } from "vitest";
import { getLegalActions } from "../../../packages/engine/src/index";
import {
  advance,
  apply,
  assertReplay,
  buy,
  offer,
  pug,
  pugInstall,
} from "./fixture";

it("buys exactly one hardware install from zero ordinary clicks and still pays the printed price", () => {
  const f = pug(0, false);
  const installed = apply(f.s, pugInstall(f.s, f.mechanic));
  installed.runner.clicks = 0;
  installed.runner.credits = 7;
  const bought = buy(installed, f.mechanic);
  expect(bought.runner.clicks).toBe(0);
  expect(bought.runner.credits).toBe(6);
  const actions = getLegalActions(bought, "runner");
  expect(
    actions.some(
      (a) =>
        a.type === "gain_credit" ||
        a.type === "draw_card" ||
        a.type === "start_run",
    ),
  ).toBe(false);
  expect(
    actions
      .filter((a) => a.type === "install_card")
      .every(
        (a) =>
          a.source === f.hardware &&
          a.payload?.runnerHardwareInstallGrant === true,
      ),
  ).toBe(true);
  expect(
    actions.some(
      (a) => a.type === "activated_card_ability" && a.source === f.mechanic,
    ),
  ).toBe(false);
  const hardware = pugInstall(bought, f.hardware, true);
  expect(hardware.costs).toEqual([{ clicks: 0, credits: 6 }]);
  const spent = apply(bought, hardware);
  expect(spent.runner.credits).toBe(0);
  expect(spent.runner.clicks).toBe(0);
  expect(spent.runner.rig.hardware).toContain(f.hardware);
  expect(
    getLegalActions(spent, "runner").some(
      (a) => a.payload?.runnerHardwareInstallGrant === true,
    ),
  ).toBe(false);
  assertReplay(installed, spent);
});

it("applies C013 when installing the tagged Pug as a resource but never to the granted Hardware", () => {
  for (const [tags, price] of [
    [0, 3],
    [1, 5],
  ] as const) {
    const f = pug(tags, true);
    expect(pugInstall(f.s, f.mechanic).costs[0]?.credits).toBe(price);
    const installed = apply(f.s, pugInstall(f.s, f.mechanic));
    const bought = buy(installed, f.mechanic);
    expect(pugInstall(bought, f.hardware, true).costs[0]?.credits).toBe(6);
    expect(pugInstall(bought, f.hardware).costs[0]?.clicks).toBe(1);
    expect(
      getLegalActions(bought, "runner").some(
        (a) =>
          a.type === "install_card" &&
          a.source === f.resource &&
          a.payload?.runnerHardwareInstallGrant,
      ),
    ).toBe(false);
    assertReplay(f.s, bought);
  }
});

it("does not grant credit-free hardware or permit activation in the Corp turn; unused capacity expires", () => {
  const f = pug(0, false);
  const installed = apply(f.s, pugInstall(f.s, f.mechanic));
  installed.runner.credits = 6;
  const bought = buy(installed, f.mechanic);
  expect(bought.runner.credits).toBe(5);
  expect(
    getLegalActions(bought, "runner").some(
      (a) => a.payload?.runnerHardwareInstallGrant === true,
    ),
  ).toBe(false);
  let corp = advance(bought, "runner");
  expect(
    corp.runnerTurnFlags?.restrictedActionGrants?.runner_hardware_install,
  ).toBeUndefined();
  expect(
    getLegalActions(corp, "corp").some((a) => a.source === f.mechanic),
  ).toBe(false);
  corp = apply(
    corp,
    offer(corp, "corp", (a) => a.type === "mandatory_draw"),
  );
  const next = advance(corp, "corp");
  expect(
    getLegalActions(next, "runner").some(
      (a) => a.type === "activated_card_ability" && a.source === f.mechanic,
    ),
  ).toBe(true);
  const broke = pug(0, false);
  const noCredit = apply(broke.s, pugInstall(broke.s, broke.mechanic));
  noCredit.runner.credits = 0;
  expect(
    getLegalActions(noCredit, "runner").some(
      (a) => a.source === broke.mechanic,
    ),
  ).toBe(false);
});
