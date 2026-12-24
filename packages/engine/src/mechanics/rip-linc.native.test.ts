import { expect, it } from "vitest";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  apply,
  applyChoice,
  applyChoices,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  createDamageImminentEvent,
  openDamageResolutionWindow,
  resolveDamageImminentEvent,
} from "../game/damage/damage-core";
import { quoteDamagePacketSequence } from "../game/damage/damage-packet-quote";
import {
  linc,
  lincCorpFixture,
  lincFixture,
} from "../../../../tests/cards/linc-patchman/fixture";

const solo = (id: string) => (a: LegalAction) =>
  a.type === "activated_card_ability" &&
  (a.source === id || a.payload?.cardId === id);
const operation = (id: string) => (a: LegalAction) =>
  a.type === "play_operation" && (a.source === id || a.payload?.cardId === id);
const receipt = (state: GameState, side: "corp" | "runner" = "runner") =>
  getPlayerView(state, side).publicEvents.at(-1)?.publicPayload;

function replay(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
}

it("lets exactly one point of a four-point packet through, spends three, then refreshes at the next turn", () => {
  const f = lincCorpFixture();
  expect(f.corp.runner.rig.resources).toContain(f.source);
  expect(f.corp.runnerFirstTakenDamagePoints).toBeUndefined();
  const result = apply(f.corp, "corp", operation(f.earth));
  expect(result.runner.grip).toHaveLength(f.corp.runner.grip.length - 1);
  expect(result.pendingChoice).toBeUndefined();
  for (const side of ["corp", "runner"] as const) {
    expect(receipt(result, side)).toMatchObject({
      automaticDamagePrevention: "1299:meat:3:0:1",
      damageAmount: 1,
    });
  }
  const exhausted = apply(result, "corp", solo(f.solo));
  expect(exhausted.runner.grip).toHaveLength(result.runner.grip.length - 1);
  expect(receipt(exhausted)?.damageAmount).toBe(1);
  expect(receipt(exhausted)?.automaticDamagePrevention).toBeUndefined();
  let runner = apply(exhausted, "corp", (a) => a.type === "end_turn");
  if (runner.pendingChoice?.presentationKey === "runner_territory_upkeep")
    runner = applyChoice(
      runner,
      "runner",
      runner.pendingChoice.options.find((option) => option.value === "trash")!
        .id,
    );
  const corp = toCorpTurnFromRunnerMain(runner);
  const first = apply(corp, "corp", solo(f.solo));
  expect(first.runner.grip).toHaveLength(corp.runner.grip.length - 1);
  expect(receipt(first)?.damageAmount).toBe(1);
  const second = apply(first, "corp", solo(f.solo));
  expect(second.runner.grip).toEqual(first.runner.grip);
  expect(receipt(second)).toMatchObject({
    automaticDamagePrevention: "1299:meat:1:2:0",
    damageAmount: 0,
  });
  replay(f.corp, second);
});

it("reserves the first point across packets rather than ignoring the whole first event", () => {
  const f = lincCorpFixture();
  const first = apply(f.corp, "corp", solo(f.solo));
  expect(receipt(first)?.damageAmount).toBe(1);
  const second = apply(first, "corp", solo(f.solo));
  expect(receipt(second)?.automaticDamagePrevention).toBe("1299:meat:1:2:0");
  const third = apply(second, "corp", operation(f.two));
  expect(receipt(third)).toMatchObject({
    automaticDamagePrevention: "1299:meat:2:0:0",
    damageAmount: 0,
  });
  expect(third.runner.grip).toHaveLength(f.corp.runner.grip.length - 1);
  replay(f.corp, third);
});

it("lets Wasteland apply first and lets Armored Fridge independently prevent the residual point", () => {
  const waste = lincCorpFixture({ wasteland: true });
  const absorbed = apply(waste.corp, "corp", operation(waste.earth));
  expect(receipt(absorbed)).toMatchObject({
    automaticDamagePrevention: "1273:meat:2:0:2,1299:meat:1:2:1",
    damageAmount: 1,
  });
  replay(waste.corp, absorbed);

  const fridge = lincCorpFixture({ fridge: true });
  const offer = apply(fridge.corp, "corp", solo(fridge.solo));
  expect(receipt(offer)?.automaticDamagePrevention).toBeUndefined();
  const option = offer.pendingChoice!.options.find((o) =>
    o.label.includes("Armored Fridge"),
  )!;
  const prevented = applyChoices(offer, "runner", [option.id]);
  expect(receipt(prevented)?.damageAmount).toBe(0);
  expect(prevented.runnerFirstTakenDamagePoints).toBeUndefined();
  const attack = apply(prevented, "corp", operation(fridge.two));
  expect(receipt(attack)?.automaticDamagePrevention).toBe("1299:meat:1:2:1");
  const declined = applyChoices(attack, "runner", [
    attack.pendingChoice!.options.find((o) => o.id.includes("pass"))!.id,
  ]);
  expect(receipt(declined)?.damageAmount).toBe(1);
  replay(fridge.corp, declined);
});

it("quotes separate net, unpreventable meat, and later meat using the correct per-type first point", () => {
  const f = lincFixture();
  const packet = (
    kind: "net" | "meat",
    amount: number,
    id: string,
    unpreventable = false,
  ) => {
    const event = createDamageImminentEvent(f.runner, {
      damageId: id,
      damageType: kind,
      amount,
      source: "linc-packet",
      randomSource: ["g", linc],
    });
    if (unpreventable) event.payload.cannotBePrevented = true;
    return event;
  };
  const withoutMeat = quoteDamagePacketSequence(
    f.runner,
    [packet("net", 1, "net"), packet("meat", 2, "first-meat")],
    "corp",
  );
  expect(
    withoutMeat.complete && withoutMeat.outcomes.map((o) => o.damage),
  ).toEqual([{ net: 1, meat: 1, core: 0 }]);
  const withMeat = quoteDamagePacketSequence(
    f.runner,
    [packet("meat", 1, "unpreventable", true), packet("meat", 3, "later-meat")],
    "corp",
  );
  expect(withMeat.complete && withMeat.outcomes.map((o) => o.damage)).toEqual([
    { net: 0, meat: 1, core: 0 },
  ]);
  expect(f.runner.runnerFirstTakenDamagePoints).toBeUndefined();

  const late = lincFixture({ installed: false });
  const latePacket = packet("meat", 1, "before-linc");
  const action = { payload: {} } as LegalAction;
  expect(openDamageResolutionWindow(late.runner, latePacket, action)).toBe(
    false,
  );
  expect(resolveDamageImminentEvent(late.runner, latePacket).amount).toBe(1);
  expect(late.runner.runnerFirstTakenDamagePoints?.types).toEqual(["meat"]);
});

it("offers the Corp the paid trash of the source even without a tag", () => {
  const f = lincCorpFixture({ tag: false });
  const paid = (a: LegalAction) =>
    a.source === f.source &&
    a.payload?.abilityKind === "corp_trash_installed_runner_resource";
  const poor = { ...f.corp, corp: { ...f.corp.corp, credits: 1 } };
  expect(getLegalActions(poor, "corp").some(paid)).toBe(false);
  const after = apply(f.corp, "corp", paid);
  expect(after.corp.credits).toBe(f.corp.corp.credits - 2);
  expect(after.corp.clicks).toBe(f.corp.corp.clicks - 1);
  expect(after.runner.heap).toContain(f.source);
  replay(f.corp, after);
});

it("ties the next three points to the turn, not to the number of copies", () => {
  const f = lincFixture();
  const duplicate = "linc-second-copy";
  addRunnerHandCard(f.runner, duplicate, linc);
  const two = apply(
    f.runner,
    "runner",
    (a) => a.type === "install_card" && a.source === duplicate,
  );
  expect(two.runner.rig.resources).toEqual(
    expect.arrayContaining([f.source, duplicate]),
  );
  const corp = toCorpTurnFromRunnerMain(two);
  const block = apply(corp, "corp", operation(f.earth));
  expect(receipt(block)?.automaticDamagePrevention).toBe("1299:meat:3:0:1");
  const next = apply(block, "corp", solo(f.solo));
  expect(receipt(next)?.automaticDamagePrevention).toBeUndefined();
  expect(receipt(next)?.damageAmount).toBe(1);
  replay(corp, next);
});
