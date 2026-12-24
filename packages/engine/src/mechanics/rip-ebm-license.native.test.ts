import { expect, it } from "vitest";
import {
  materialSampleFixture,
  reachSampleOffer,
} from "../test-fixtures/material-sample-fixture";
import type { GameState } from "@netgrid/shared";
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
  installRunnerResourceForTest,
  moveRunnerCardCopyToGrip,
  moveRunnerCardToGrip,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  adaptekt,
  corpTrashEbm,
  ebmCorpTurn,
  ebm,
  nash,
  miscForSale,
  prepareEbm,
  wns,
} from "../../../../tests/cards/negotiated-exchange/ebm-license-fixture";
import {
  bufferCore,
  chooseRecallTarget,
  lylewood,
  playSelectiveRecall,
} from "../../../../tests/cards/negotiated-exchange/stack-recall-fixture";

function replay(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
}

it("returns hardware lost to Corp mass trash and WuTech's own leave-play trigger, but keeps prevented hardware installed", () => {
  const f = prepareEbm();
  const runner = apply(
    f.runner,
    "runner",
    (a) => a.type === "install_card" && a.source === f.chip,
  );
  const corp = ebmCorpTurn(runner);
  const result = chooseRecallTarget(
    playSelectiveRecall(corp, f.recall),
    bufferCore,
  );
  expect(result.runner.grip).toEqual(
    expect.arrayContaining([...f.installed, f.chip]),
  );
  expect(result.runner.heap).toEqual(expect.arrayContaining(f.stackCopies));
  expect(result.runner.rig.hardware).toHaveLength(0);
  expect(result.runner.heap).not.toContain(f.chip);
  expect(
    getPlayerView(result, "corp").publicEvents.at(-1)?.publicPayload
      .resolvedEffects,
  ).toContainEqual(
    expect.objectContaining({
      kind: "return_installed_hardware_instead_of_trash",
      sourceDefinitionId: ebm,
    }),
  );
  replay(corp, result);

  const protectedCase = prepareEbm(true, lylewood);
  const protectedCorp = ebmCorpTurn(protectedCase.runner);
  const prevented = chooseRecallTarget(
    playSelectiveRecall(protectedCorp, protectedCase.recall),
    bufferCore,
  );
  expect(prevented.runner.rig.hardware).toEqual(
    expect.arrayContaining(protectedCase.installed),
  );
  for (const id of protectedCase.installed) {
    expect(prevented.runner.grip).not.toContain(id);
    expect(prevented.runner.heap).not.toContain(id);
    expect(prevented.cardInstances[id]!.zone).toEqual({ side: "runner", zone: "rig" });
  }
  expect(
    getPlayerView(prevented, "corp").publicEvents.at(-1)?.publicPayload
      .resolvedEffects,
  ).not.toContainEqual(
    expect.objectContaining({
      kind: "return_installed_hardware_instead_of_trash",
    }),
  );
  replay(protectedCorp, prevented);
});

it("returns the old Adaptekt on a new deck installation and prevents installing another licence", () => {
  const f = prepareEbm();
  const withDeck = apply(
    f.runner,
    "runner",
    (a) => a.type === "install_card" && a.source === f.oldDeck,
  );
  const replacement = moveRunnerCardCopyToGrip(withDeck, adaptekt);
  const wnsId = moveRunnerCardToGrip(withDeck, wns);
  expect(
    getLegalActions(withDeck, "runner").some(
      (a) => a.type === "install_card" && a.source === wnsId,
    ),
  ).toBe(false);
  const after = apply(
    withDeck,
    "runner",
    (a) => a.type === "install_card" && a.source === replacement,
  );
  expect(after.runner.grip).toContain(f.oldDeck);
  expect(after.runner.heap).not.toContain(f.oldDeck);
  expect(after.runner.rig.hardware).toContain(replacement);
  expect(after.pendingChoice).toBeUndefined();
  replay(withDeck, after);
});

it("only opens a private free install after actual Corp trash; installs a paid-print deck at zero or declines", () => {
  const f = prepareEbm();
  const corp = ebmCorpTurn(f.runner, [f.oldDeck, f.chip]);
  corp.runner.credits = 0;
  const offer = corpTrashEbm(corp, f.source);
  expect(offer.runner.heap).toContain(f.source);
  expect(offer.pendingChoice).toMatchObject({
    side: "runner",
    presentationKey: "runner_license_hardware_install",
  });
  expect(getPlayerView(offer, "corp").pendingChoice).toBeUndefined();
  expect(offer.pendingChoice?.options.map(({ id }) => id)).toEqual(
    expect.arrayContaining([
      `install:${f.oldDeck}`,
      `install:${f.chip}`,
      "decline",
    ]),
  );
  const result = applyChoice(offer, "runner", `install:${f.oldDeck}`);
  expect(result.runner.rig.hardware).toContain(f.oldDeck);
  expect(result.runner.credits).toBe(0);
  expect(result.runner.clicks).toBe(offer.runner.clicks);
  expect(result.activeSide).toBe(corp.activeSide);
  const chip = applyChoice(offer, "runner", `install:${f.chip}`);
  expect(chip.runner.credits).toBe(1);
  expect(chip.runner.rig.hardware).toContain(f.chip);
  const declined = applyChoice(offer, "runner", "decline");
  expect(declined.runner.grip).toContain(f.oldDeck);
  replay(corp, result);
  replay(corp, chip);
  replay(corp, declined);

  const protectedCase = prepareEbm(true, nash);
  const protectedCorp = ebmCorpTurn(protectedCase.runner);
  expect(
    getLegalActions(protectedCorp, "corp").some(
      (a) =>
        a.type === "trash_resource" &&
        a.payload?.cardId === protectedCase.source,
    ),
  ).toBe(false);
  expect(protectedCorp.pendingChoice).toBeUndefined();
});

it("coexists with the separate Material Sample free hardware installation and preserves replay", () => {
  const f = materialSampleFixture([ebm]);
  const license = installRunnerResourceForTest(f.state, ebm);
  const search = applyChoice(reachSampleOffer(f), "runner", "search");
  const after = applyChoice(search, "runner", f.aster);
  expect(after.runner.rig.hardware).toContain(f.aster);
  expect(after.runner.rig.resources).toContain(license);
  expect(after.runner.credits).toBe(0);
  expect(after.run?.hardwareSearchStage).toBeUndefined();
  expect(after.pendingChoice?.presentationKey).not.toBe(
    "runner_license_hardware_install",
  );
  replay(f.state, after);
});

it("does not pay Misc for Sale for returned hardware and does not offer a free install on Runner-initiated licence trash", () => {
  const f = prepareEbm();
  const event = moveRunnerCardToGrip(f.runner, miscForSale);
  const offer = apply(
    f.runner,
    "runner",
    (a) => a.type === "play_event" && a.source === event,
  );
  const returned = applyChoice(offer, "runner", `card_${f.installed[0]}`);
  expect(returned.runner.grip).toContain(f.installed[0]);
  expect(returned.runner.credits).toBe(offer.runner.credits);
  expect(returned.runner.heap).not.toContain(f.installed[0]);
  const sold = applyChoice(offer, "runner", `card_${f.source}`);
  expect(sold.runner.heap).toContain(f.source);
  expect(sold.runner.credits).toBe(offer.runner.credits + 3);
  expect(sold.pendingChoice).toBeUndefined();
  replay(f.runner, returned);
  replay(f.runner, sold);
});
