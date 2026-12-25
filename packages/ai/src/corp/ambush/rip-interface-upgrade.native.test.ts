import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { addCorpCardToHqForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import {
  adaptektDeck,
  bodyweightDeck,
  cyberDeck,
  cyberHardware,
  enterInterfaceTrap,
  fixtureInstalled,
  interfaceUpgrade,
  interfaceUpgradeFixture,
  interfaceUpgradeHand,
  normalHardware,
  shatteredRemains,
  startInterfaceTrap,
} from "../../../../../tests/cards/interface-upgrade/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

function native(state: GameState, path: string) {
  const side = state.pendingChoice?.side ?? state.activeSide;
  const deck =
    side === "runner"
      ? [
          ...DEMO_DECKS.demo_runner_001.cards,
          ...[
            interfaceUpgrade,
            adaptektDeck,
            bodyweightDeck,
            cyberDeck,
            cyberHardware,
            normalHardware,
          ].map((id) => ({ id, quantity: 1 })),
        ]
      : [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: shatteredRemains, quantity: 1 },
          { id: 491, quantity: 3 },
        ];
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    profileId: `interface-${path}-${side}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `interface-${side}`,
      cards: [
        ...new Map(
          deck.map(({ id, quantity }) => [id, { cardId: id, quantity }]),
        ).values(),
      ],
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return {
    input,
    decision,
    action: input.legalActions.find((a) => a.actionId === decision.actionId)!,
  };
}
function play(
  state: GameState,
  action: LegalAction,
  path: string,
  selectedChoices?: ReturnType<typeof native>["decision"]["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    clientKnownStateVersion: state.stateVersion,
    actionId: action.actionId,
    idempotencyKey: `interface-${path}-${state.stateVersion}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function replay(state: GameState, result: GameState) {
  expect(
    replayEvents(state, result.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result));
}

it("uses the restricted four-credit route to install a real Deck without liquid credits", () => {
  const f = interfaceUpgradeFixture({ credits: 0, installed: true });
  const deck = interfaceUpgradeHand(
    f.state,
    "deck-funded-by-interface",
    adaptektDeck,
  );
  interfaceUpgradeHand(f.state, "matching-visible-chip", 336);
  for (const server of f.state.corp.servers) {
    const id = addCorpCardToHqForTest(
      f.state,
      491,
      `interface-closed-${server.id}`,
    );
    removeFromAllZones(f.state, id);
    server.ice.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      zone: { side: "corp", zone: "serverIce", serverId: server.id },
      faceup: true,
      rezzed: true,
    });
  }
  const first = native(f.state, "choose-funded-deck");
  expect(first.action).toMatchObject({
    type: "install_card",
    source: deck,
    payload: { runnerInstallPaymentHostedCredits: 4 },
  });
  const paid = play(
    f.state,
    first.action,
    "funded",
    first.decision.selectedChoices,
  );
  expect(paid.runner.rig.hardware).toContain(deck);
  expect(paid.runner.credits).toBe(0);
  expect(paid.cardInstances[f.source]?.counters?.bit ?? 0).toBe(0);
  const other = first.decision.decisionDebug?.actionAlternatives?.find(
    (entry) => !entry.selected && !entry.excluded,
  );
  expect(other).toBeDefined();
  const competing = first.input.legalActions.find(
    (a) => a.actionId === other?.actionId,
  )!;
  const alternative = play(f.state, competing, "competing-funding");
  expect(alternative.runner.rig.hardware).not.toContain(deck);
  replay(f.state, paid);
  replay(f.state, alternative);
});

it("targets the spent Interface for its visible collateral rather than paying for a single cheaper target", () => {
  const f = interfaceUpgradeFixture({ installed: true });
  f.state.cardInstances[f.source]!.counters = { bit: 0 };
  const deck = fixtureInstalled(f.state, "collateral-deck", cyberDeck);
  const survivor = fixtureInstalled(
    f.state,
    "collateral-survivor",
    cyberHardware,
  );
  const nonCyber = fixtureInstalled(
    f.state,
    "collateral-non-cyber-hardware",
    normalHardware,
  );
  const { serverId } = startInterfaceTrap(f.state);
  const choice = enterInterfaceTrap(f.state, serverId);
  const selected = native(choice, "collateral");
  const options = choice.pendingChoice!.options;
  const publicOptionFor = (physicalId: string) => {
    expect(options.some((option) => option.value === physicalId)).toBe(true);
    const ref = choice.cardInstances[physicalId]!.publicInstallation;
    expect(ref).toBeDefined();
    expect(ref).not.toBe(physicalId);
    const optionId = `target_${ref}`;
    expect(selected.input.playerView.pendingChoice?.options.find((option) => option.id === optionId))
      .toMatchObject({ value: ref });
    return optionId;
  };
  const interfaceOption = publicOptionFor(f.source);
  const singleOption = publicOptionFor(deck);
  expect(interfaceOption).not.toBe(singleOption);
  expect(selected.decision.selectedChoices).toMatchObject({
    choiceId: choice.pendingChoice!.choiceId,
    selectedOptionIds: [interfaceOption],
  });
  const resolved = play(
    choice,
    selected.action,
    "collateral",
    selected.decision.selectedChoices,
  );
  expect(resolved.runner.heap.filter((id) => !choice.runner.heap.includes(id)).sort())
    .toEqual([f.source, deck, nonCyber].sort());
  expect(resolved.runner.rig.hardware).toContain(survivor);
  const single = play(choice, selected.action, "single-trash", {
    choiceId: choice.pendingChoice!.choiceId,
    selectedOptionIds: [singleOption],
  });
  expect(single.runner.heap.filter((id) => !choice.runner.heap.includes(id))).toEqual([deck]);
  expect(single.runner.rig.hardware).toEqual(
    expect.arrayContaining([f.source, nonCyber, survivor]),
  );
  replay(choice, resolved);
  replay(choice, single);
});

it("quotes the source-install alternative exactly and natively uses its ensuing four-bit Deck offer", () => {
  const f = interfaceUpgradeFixture({ credits: 6 });
  const deck = interfaceUpgradeHand(
    f.state,
    "deck-opening-prefix",
    adaptektDeck,
  );
  const chip = interfaceUpgradeHand(f.state, "chip-after-deck", 336);
  for (const id of f.state.runner.grip.filter(
    (id) => ![f.source, deck, chip].includes(id),
  )) {
    removeFromAllZones(f.state, id);
    f.state.runner.heap.unshift(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  for (const index of [1, 2, 3])
    interfaceUpgradeHand(
      f.state,
      `prefix-unaffordable-cyberdeck-${index}`,
      cyberDeck,
    );
  for (const server of f.state.corp.servers) {
    const id = addCorpCardToHqForTest(
      f.state,
      491,
      `interface-prefix-closed-${server.id}`,
    );
    removeFromAllZones(f.state, id);
    server.ice.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      zone: { side: "corp", zone: "serverIce", serverId: server.id },
      faceup: true,
      rezzed: true,
    });
  }
  const prepare = native(f.state, "install-source");
  const sourceOffer = prepare.input.legalActions.find(
    (a) => a.type === "install_card" && a.source === f.source,
  )!;
  expect(sourceOffer.runnerInitialPoolInstallQuote).toMatchObject({
    complete: true,
  });
  expect(prepare.action.type).toBe("draw_card");
  const actual = play(
    f.state,
    prepare.action,
    "chosen-draw",
    prepare.decision.selectedChoices,
  );
  expect(actual.runner.rig.hardware).not.toContain(f.source);
  replay(f.state, actual);

  const installed = play(f.state, sourceOffer, "install-source-alternative");
  expect(installed.runner.credits).toBe(5);
  expect(installed.cardInstances[f.source]?.counters?.bit).toBe(4);
  const use = native(installed, "use-new-source");
  expect(use.action).toMatchObject({
    type: "install_card",
    source: deck,
    payload: { runnerInstallPaymentHostedCredits: 4 },
  });
  const paid = play(
    installed,
    use.action,
    "use-new-source",
    use.decision.selectedChoices,
  );
  expect(paid.runner.credits).toBe(5);
  expect(paid.runner.rig.hardware).toContain(deck);
  replay(f.state, paid);
});
