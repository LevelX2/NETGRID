import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { loseHostedPaymentCredits } from "../run/run-duration-payment";
import {
  applyChoice,
  applyChoices,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  adaptektDeck,
  bodyweightDeck,
  chooseHardwareTrash,
  cyberDeck,
  cyberHardware,
  enterInterfaceTrap,
  fixtureInstalled,
  interfaceUpgrade,
  interfaceUpgradeFixture,
  interfaceUpgradeHand,
  interfaceUpgradeInstall,
  nextInterfaceTurn,
  normalHardware,
  startInterfaceTrap,
} from "../../../../../tests/cards/interface-upgrade/fixture";

type State = ReturnType<typeof interfaceUpgradeFixture>["state"];
const pool = (s: State, id: string) => s.cardInstances[id]?.counters?.bit ?? 0;
const offers = (s: State, target: string) =>
  getLegalActions(s, "runner").filter(
    (a) => a.type === "install_card" && a.source === target,
  );
function verify(initial: State, result: State) {
  expect(validateGameState(result)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(initial, result.eventLog.slice(initial.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result));
}

it("loads four credits at the real one-credit install, but offers them only for a Deck", () => {
  const f = interfaceUpgradeFixture();
  const paidDeck = interfaceUpgradeHand(
    f.state,
    "interface-deck",
    adaptektDeck,
  );
  const chip = interfaceUpgradeHand(
    f.state,
    "interface-other-hardware",
    normalHardware,
  );
  const program = interfaceUpgradeHand(f.state, "interface-breaker", 286);
  const installed = interfaceUpgradeInstall(f.state, f.source);
  expect(installed.runner.credits).toBe(0);
  expect(installed.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(installed.runner.rig.hardware).toContain(f.source);
  expect(installed.runner.grip).not.toContain(f.source);
  expect(installed.cardInstances[f.source]?.zone).toEqual({ side: "runner", zone: "rig" });
  expect(pool(installed, f.source)).toBe(4);
  expect(offers(installed, chip)).toHaveLength(0);
  expect(offers(installed, program)).toHaveLength(0);
  expect(
    offers(installed, paidDeck).map(
      (a) => a.payload?.runnerInstallPaymentHostedCredits,
    ),
  ).toEqual([4]);
  const ready = interfaceUpgradeInstall(installed, paidDeck, 4);
  expect(ready.runner.rig.hardware).toContain(paidDeck);
  expect(ready.runner.grip).not.toContain(paidDeck);
  expect(ready.runner.clicks).toBe(installed.runner.clicks - 1);
  expect(pool(ready, f.source)).toBe(0);
  expect(ready.runner.credits).toBe(0);
  expect(ready.cardInstances[f.source]?.hostedCreditsSpentSinceRefresh).toBe(4);
  for (const side of ["runner", "corp"] as const)
    expect(
      getPlayerView(ready, side).publicEvents.at(-1)?.publicPayload,
    ).toMatchObject({
      runnerInstallHostedCreditsPaid: 4,
      runnerInstallNormalCreditsPaid: 0,
      runnerInstallPaymentSourceDefinitionIds: String(interfaceUpgrade),
    });
  const refreshed = nextInterfaceTurn(ready);
  expect(pool(refreshed, f.source)).toBe(4);
  verify(f.state, refreshed);
});

it("can use an exact mixed route and replenishes spending but not an artificially missing bit", () => {
  const f = interfaceUpgradeFixture({ credits: 3, installed: true });
  const paidDeck = interfaceUpgradeHand(
    f.state,
    "interface-mixed-deck",
    bodyweightDeck,
  );
  loseHostedPaymentCredits(f.state, f.source, 1);
  expect(pool(f.state, f.source)).toBe(3);
  expect(
    offers(f.state, paidDeck)
      .map((a) => a.payload?.runnerInstallPaymentHostedCredits)
      .sort(),
  ).toEqual([0, 1, 2, 3]);
  const mixed = interfaceUpgradeInstall(f.state, paidDeck, 2);
  expect(mixed.runner.credits).toBe(2);
  expect(pool(mixed, f.source)).toBe(1);
  for (const side of ["runner", "corp"] as const)
    expect(getPlayerView(mixed, side).publicEvents.at(-1)?.publicPayload).toMatchObject({
      runnerInstallHostedCreditsPaid: 2,
      runnerInstallNormalCreditsPaid: 1,
      runnerInstallPaymentSourceDefinitionIds: String(interfaceUpgrade),
    });
  const saved = interfaceUpgradeInstall(f.state, paidDeck, 0);
  expect(saved.runner.credits).toBe(0);
  expect(pool(saved, f.source)).toBe(3);
  const refreshed = nextInterfaceTurn(mixed);
  expect(pool(refreshed, f.source)).toBe(3);
  verify(f.state, saved);
  verify(f.state, refreshed);
});

it("a real access trash hits the Deck even if cybernetic, but preserves other cybernetics and the Stack", () => {
  const f = interfaceUpgradeFixture({ installed: true });
  const deck = fixtureInstalled(f.state, "interface-cyber-deck", cyberDeck);
  const spareCyber = fixtureInstalled(
    f.state,
    "interface-preserved-cyber",
    cyberHardware,
  );
  const otherHardware = fixtureInstalled(
    f.state,
    "interface-spare-hardware",
    normalHardware,
  );
  const { serverId } = startInterfaceTrap(f.state);
  const attacked = enterInterfaceTrap(f.state, serverId);
  const out = chooseHardwareTrash(attacked, [f.source]);
  expect(out.runner.heap).toEqual(
    expect.arrayContaining([f.source, deck, otherHardware]),
  );
  expect(out.runner.rig.hardware).toContain(spareCyber);
  expect(out.runner.stack).toEqual(f.state.runner.stack);
  expect(out.runner.rig.resources).toEqual(f.state.runner.rig.resources);
  expect(
    getPlayerView(out, "corp").publicEvents.at(-1)?.publicPayload,
  ).toMatchObject({
    runnerHardwareCollateralSourceDefinitionId: interfaceUpgrade,
    runnerHardwareCollateralTrashedDefinitionIds: [
      cyberDeck,
      normalHardware,
    ].join(","),
  });
  verify(f.state, out);
});

it("when Umbrella Policy prevents trashing the source, no collateral is triggered", () => {
  const f = interfaceUpgradeFixture({ installed: true, umbrella: true });
  const deck = fixtureInstalled(
    f.state,
    "interface-covered-deck",
    adaptektDeck,
  );
  const { serverId } = startInterfaceTrap(f.state);
  const attacked = enterInterfaceTrap(f.state, serverId);
  const offered = chooseHardwareTrash(attacked, [f.source]);
  const protect = offered.pendingChoice?.options.find((a) => a.id !== "pass");
  expect(protect).toBeDefined();
  const defended = applyChoice(offered, "runner", protect!.id);
  expect(defended.runner.rig.hardware).toContain(f.source);
  expect(defended.runner.rig.hardware).toContain(deck);
  expect(pool(defended, f.source)).toBe(4);
  verify(f.state, defended);
});

it("keeps exactly the chosen collateral target when a separate Umbrella Policy window prevents it", () => {
  const f = interfaceUpgradeFixture({ installed: true, umbrella: true });
  const deck = fixtureInstalled(
    f.state,
    "interface-covered-collateral-deck",
    adaptektDeck,
  );
  const spare = fixtureInstalled(
    f.state,
    "interface-spare-collateral",
    normalHardware,
  );
  const { serverId } = startInterfaceTrap(f.state);
  const attacked = enterInterfaceTrap(f.state, serverId);
  const sourceOffered = chooseHardwareTrash(attacked, [f.source]);
  const collateral = applyChoice(sourceOffered, "runner", "pass");
  expect(collateral.runner.heap).toContain(f.source);
  const guard = collateral.eventModificationWindow?.candidates.find(
    (candidate) => candidate.preventedTrashTargetIds?.includes(deck),
  );
  expect(guard?.preventedTrashTargetIds).toEqual([deck, spare]);
  const targetChoice = applyChoices(collateral, "runner", [guard!.candidateId]);
  const defended = applyChoices(targetChoice, "runner", [deck]);
  expect(defended.runner.rig.hardware).toContain(deck);
  expect(defended.runner.heap).toContain(spare);
  expect(
    getPlayerView(defended, "corp").publicEvents.at(-1)?.publicPayload,
  ).toMatchObject({
    runnerHardwareCollateralSourceDefinitionId: interfaceUpgrade,
    runnerHardwareCollateralTrashedDefinitionIds: String(normalHardware),
  });
  verify(f.state, defended);
});
