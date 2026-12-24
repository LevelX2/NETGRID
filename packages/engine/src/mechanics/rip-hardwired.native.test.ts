import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import {
  apply,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  hardwiredFixture,
  hardwiredId,
} from "../../../../tests/cards/hardwired/fixture";

const creditsFor = (
  s: ReturnType<typeof hardwiredFixture>["state"],
  source: string,
) =>
  getLegalActions(s, "runner")
    .find((a) => a.type === "install_card" && a.source === source)
    ?.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
const coreRepair = (a: ReturnType<typeof getLegalActions>[number]) =>
  a.payload?.runnerCoreDamageRepair === true;

it("pays exactly one action and six to undo only one unit, without drawing or preventing damage", () => {
  const f = hardwiredFixture();
  expect(getPlayerView(f.state, "runner").own.maxHandSize).toBe(2);
  const before = getLegalActions(f.state, "runner").find(coreRepair)!;
  expect(before).toBeDefined();
  expect(before.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(6);
  expect(before.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0)).toBe(1);
  const s = apply(f.state, "runner", coreRepair);
  expect(s.runner.coreDamage).toBe(2);
  expect(s.runner.credits).toBe(0);
  expect(s.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(s.runner.grip).toEqual(f.state.runner.grip);
  expect(s.runner.stack).toEqual(f.state.runner.stack);
  expect(getPlayerView(s, "runner").own.maxHandSize).toBe(3);
  expect(getLegalActions(s, "runner").some(coreRepair)).toBe(false);
  for (const side of ["runner", "corp"] as const)
    expect(
      getPlayerView(s, side).publicEvents.at(-1)?.publicPayload,
    ).toMatchObject({
      sourceDefinitionId: hardwiredId,
      coreRepairResolved: true,
      coreRepairCreditsPaid: 6,
      coreRepairBefore: 3,
      coreRepairAfter: 2,
      coreRepairHandLimitAfter: 3,
    });
  expect(
    applyAction(s, {
      matchId: s.matchId,
      actionId: before.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      side: "runner",
      idempotencyKey: "hardwired-stale-healing",
    }).ok,
  ).toBe(false);
  expect(
    replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(s));
});

it.each([
  [0, 6],
  [1, 5],
])("does not offer repair for %i damage and %i credits", (core, credits) => {
  const f = hardwiredFixture(`hardwired-missing-${core}-${credits}`, {
    core,
    credits,
  });
  expect(getLegalActions(f.state, "runner").some(coreRepair)).toBe(false);
});

it("uses the shared zero-floor install price for Cybernetics only, then loses it after actual Corp trash", () => {
  const f = hardwiredFixture("hardwired-discount");
  const setupOffer = getLegalActions(f.before, "runner").find(
    (a) => a.type === "install_card" && a.source === f.source,
  )!;
  expect(setupOffer.runnerInstallDiscountQuote).toMatchObject({
    complete: true,
    assumption: "native_source_install_then_known_grip_hardware",
    sourceCost: { credits: 4, clicks: 1 },
    options: expect.arrayContaining([
      expect.objectContaining({
        receivers: expect.arrayContaining([
          { cardId: f.hand.cheap, baseCredits: 1, credits: 0, clicks: 1 },
          { cardId: f.hand.costed, baseCredits: 5, credits: 3, clicks: 1 },
          { cardId: f.hand.mram, baseCredits: 2, credits: 0, clicks: 1 },
        ]),
        savedCredits: 5,
      }),
    ]),
  });
  expect(creditsFor(f.state, f.hand.costed)).toBe(3);
  expect(creditsFor(f.state, f.hand.cheap)).toBe(0);
  expect(creditsFor(f.state, f.hand.mram)).toBe(0);
  expect(creditsFor(f.state, f.hand.free)).toBe(0);
  expect(creditsFor(f.state, f.hand.plain)).toBe(4);
  const canInstall =
    (id: string) => (a: ReturnType<typeof getLegalActions>[number]) =>
      a.type === "install_card" && a.source === id;
  const installed = apply(f.state, "runner", canInstall(f.hand.cheap));
  expect(installed.runner.credits).toBe(f.state.runner.credits);
  const paid = apply(installed, "runner", canInstall(f.hand.costed));
  expect(paid.runner.credits).toBe(3);
  expect(
    replayEvents(f.state, paid.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(paid));
  paid.runner.maxHandSize = 30;
  const corp = toCorpTurnFromRunnerMain(paid);
  const trash = (a: ReturnType<typeof getLegalActions>[number]) =>
    a.source === f.source &&
    a.payload?.abilityKind === "corp_trash_installed_runner_resource";
  corp.corp.credits = 3;
  expect(getLegalActions(corp, "corp").some(trash)).toBe(false);
  corp.corp.credits = 4;
  const removed = apply(corp, "corp", trash);
  expect(removed.corp.credits).toBe(0);
  expect(removed.corp.clicks).toBe(corp.corp.clicks - 1);
  expect(removed.runner.heap).toContain(f.source);
  expect(removed.runner.grip).not.toContain(f.source);
  expect(
    replayEvents(corp, removed.eventLog.slice(corp.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(removed));
  removed.corp.clicks = 0;
  const later = apply(removed, "corp", (a) => a.type === "end_turn");
  expect(creditsFor(later, f.hand.mram)).toBe(2);
  expect(getLegalActions(later, "runner").some(coreRepair)).toBe(false);
});
