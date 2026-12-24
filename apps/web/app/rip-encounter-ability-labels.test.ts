import { getLegalActions } from "@netgrid/engine";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { expect, it } from "vitest";
import { insideInformationFixture, preventSubroutine } from "../../../tests/cards/inside-information/fixture";
import { rifleBoost, riflePass, rifleRoll } from "../../../tests/cards/rifle/fixture";
import { actionButtonLabel } from "./action-board/action-label";

it.each([
  ["de", "Subroutine 1 verhindern", "Subroutine 2 verhindern", "Würfeln", "Stärke"],
  ["en", "Prevent subroutine 1", "Prevent subroutine 2", "Roll", "strength"],
  ["fr", "Neutraliser la sous-routine 1", "Neutraliser la sous-routine 2", "Lancer le dé", "force"],
] as const)("keeps the exact prevention target and distinct Rifle modes visible in %s", (locale, first, second, roll, boost) => {
  const f = insideInformationFixture({ temporary: false, target: "mixed" });
  const { encountered } = f;
  const offers = getLegalActions(encountered, "runner").filter((a) => a.payload?.runnerAbility === preventSubroutine);
  expect(offers.map((a) => a.payload?.insideInformationSubroutineIndex).sort()).toEqual([0,1]);
  for (const [index, label] of [first, second].entries()) {
    const offer = offers.find((a) => a.payload?.insideInformationSubroutineIndex === index)!;
    expect(offer.source).toBe(f.resource);
    expect(offer.payload?.targetIceId).toBe(encountered.run?.encounteredIceId);
    expect(actionButtonLabel(offer, undefined, locale)).toBe(label);
    const prevented = apply(encountered, "runner", (a) => a.actionId === offer.actionId);
    expect(prevented.run?.ignoredSubroutineIndexes).toContain(index);
    expect(prevented.run?.ignoredSubroutineIndexes).not.toContain(1-index);
    expect(prevented.runner.heap).toContain(f.resource);
    const resolved = apply(prevented, "runner", (a) => a.type === "continue_run");
    if (index === 0) {
      expect(resolved.runner.grip).toEqual(encountered.runner.grip);
      expect(resolved.run).toBeUndefined();
    } else {
      expect(resolved.runner.grip.length).toBeLessThan(encountered.runner.grip.length);
      expect(resolved.run).toBeDefined();
    }
  }
  expect(getLegalActions(f.approach, "runner").some((a) => a.payload?.runnerAbility === preventSubroutine)).toBe(false);
  const rifle = rifleRoll(4);
  const { encounter } = rifle;
  const modes = getLegalActions(encounter, "runner");
  const passAction = modes.find((a) => a.payload?.runnerAbility === riflePass)!;
  const boostAction = modes.find((a) => a.payload?.runnerAbility === rifleBoost)!;
  expect(passAction.source).toBe(rifle.breaker);
  expect(boostAction.source).toBe(rifle.breaker);
  expect(actionButtonLabel(passAction, undefined, locale)).toContain(roll);
  expect(actionButtonLabel(boostAction, undefined, locale)).toContain(boost);
  const passed = apply(encounter, "runner", (a) => a.actionId === passAction.actionId);
  expect(passed.run?.lastIcePassage?.kind).toBe("bypassed");
  expect(passed.run?.lastIcePassage?.iceId).toBe(rifle.ice);
  expect(passed.randomCounter).toBe(encounter.randomCounter + 1);
  const boosted = apply(encounter, "runner", (a) => a.actionId === boostAction.actionId);
  expect(boosted.run?.encounteredIceId).toBe(rifle.ice);
  expect(boosted.randomCounter).toBe(encounter.randomCounter);
  expect(boosted.runner.credits).toBe(encounter.runner.credits - 3);
});
