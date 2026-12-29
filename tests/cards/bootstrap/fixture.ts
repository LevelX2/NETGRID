import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cyberpunkBreachFixture } from "../cyberpunk-breach/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";

export const bootstrapId = 1267;
export const fatalAttractor = 454;
export const corticalScrub = 443;
export const keeper = 464;
export const equivalentChuckLie = 1262;
export const expensivePrep = 1200;
export const zeroPrep = 1204;

export function bootstrapFixture(seed = "bootstrap-public-black-ice") {
  const f = cyberpunkBreachFixture({
    seed,
    cardId: bootstrapId,
    cops: 0,
    solos: 0,
    targetCards: [493],
  });
  f.before.runner.credits = 6;
  f.before.runner.clicks = 3;
  const hand = {
    equal: "bootstrap-equal-printed-cost",
    above: "bootstrap-above-printed-cost",
    below: "bootstrap-below-printed-cost",
  };
  for (const [id, definitionId] of [
    [hand.equal, equivalentChuckLie],
    [hand.above, expensivePrep],
    [hand.below, zeroPrep],
  ] as const)
    addRunnerHandCard(f.before, id, definitionId);
  const ice = {
    rezzed: "bootstrap-rezzed-black-ice",
    exposed: "bootstrap-exposed-black-ice",
    hidden: "bootstrap-unknown-black-ice",
    high: "bootstrap-unaffordable-black-ice",
    other: "bootstrap-known-non-black-ice",
  };
  for (const [id, definitionId, publicZone, rezzed, serverId] of [
    [ice.rezzed, fatalAttractor, true, true, "hq"],
    [ice.exposed, fatalAttractor, true, false, "rd"],
    [ice.hidden, fatalAttractor, false, false, "archives"],
    [ice.high, corticalScrub, true, true, "rd"],
    [ice.other, keeper, true, true, "rd"],
  ] as const) {
    f.before.cardInstances[id] = {
      instanceId: id,
      definitionId,
      owner: "corp",
      controller: "corp",
      zone: { side: "corp", zone: "serverIce", serverId },
      faceup: publicZone,
      rezzed,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    f.before.corp.servers.find((s) => s.id === serverId)!.ice.push(id);
  }
  const fixtureGrip = new Set([f.source, ...Object.values(hand)]);
  for (const id of f.before.runner.grip.slice()) {
    if (fixtureGrip.has(id)) continue;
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
  return { ...f, state, hand, ice };
}

export function bootstrapAttempt(
  protection: "rezzed" | "unrezzed" | "none",
  damageControl = false,
  credits = 4,
) {
  const { state: before, ice, hand, source } = bootstrapFixture();
  const golden =
    protection === "none"
      ? undefined
      : addRezzedCorpRootForTest(before, 1008, "r2", "golden");
  if (golden && protection === "unrezzed") {
    before.cardInstances[golden]!.faceup = false;
    before.cardInstances[golden]!.rezzed = false;
  }
  const center = damageControl
    ? addRezzedCorpRootForTest(before, 1295, "r3", "damage")
    : undefined;
  before.corp.credits = credits;
  const attempted = apply(
    before,
    "runner",
    (a) =>
      a.source === source &&
      a.payload?.targetCardId === ice.rezzed &&
      a.payload.runnerRootTrashDiscardId === hand.equal,
  );
  return {
    before,
    attempted,
    golden,
    center,
    target: ice.rezzed,
    discard: hand.equal,
  };
}
