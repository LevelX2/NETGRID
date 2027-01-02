import { readFileSync } from "node:fs";
import { hashState } from "@netgrid/engine";
import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { readCorpActionRiskProjection } from "../defense/corp-action-risk-projection";
import {
  assessCorpAgendaInstallProtection,
  readCorpAgendaInstallRiskProjection,
} from "../defense/agenda-install-risk-projection";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";

function installIn(
  input: ReturnType<ReturnType<typeof agendaRiskFixture>["input"]>,
  serverId: string,
) {
  return input.legalActions.find(
    (action) =>
      action.payload?.placement === "root" &&
      action.payload.serverId === serverId,
  )!;
}

afterEach(resetResidentPlanPortfolioMemory);

it("does not turn installed HQ ICE into an invented remote-install source", () => {
  const game = agendaRiskFixture({
    name: "risk-native-no-ice-relocation",
    credits: 20,
    agendaCount: 4,
    corpScoreAgendas: 3,
    handIceCount: 0,
  });
  const ice = game.installIce("hq");
  const input = game.input();
  expect(
    input.legalActions.some(
      (action) =>
        action.type === "install_card" && action.payload?.placement === "ice",
    ),
  ).toBe(false);
  const chosen = game.decide();
  expect(
    chosen.trace.turnPlanning?.heads.some(
      (head) =>
        input.legalActions.find((action) => action.actionId === head.actionId)
          ?.source === ice.source,
    ),
  ).toBe(false);
  game.apply(chosen.action, chosen.decision.selectedChoices);
  expect(
    game
      .view()
      .servers.find((server) => server.id === "hq")!
      .ice.map((card) => card.instanceId),
  ).toContain(ice.source);
});

it("binds an actual funding operation and its agenda continuation to the native post-payment inventory", () => {
  const game = agendaRiskFixture({
    name: "risk-native-operation-prefix",
    credits: 3,
    handIceCount: 0,
    additionalCorpCards: [{ definitionId: 596, zone: "hq" }],
  });
  game.installIce();
  const input = game.input();
  const operation = input.legalActions.find(
    (action) =>
      action.type === "play_operation" &&
      game.state.cardInstances[action.source]?.definitionId === 596,
  )!;
  expect(operation).toBeDefined();
  const quote = readCorpActionRiskProjection(input, operation);
  expect(quote.complete).toBe(true);
  if (!quote.complete) throw new Error(quote.reason);
  const continuation = quote.agendaInstallContinuations!.find(
    (item) => item.targetServerId === "r1",
  )!;
  expect(continuation).toMatchObject({
    complete: true,
    clickCost: 1,
    creditCost: 0,
  });
  if (!continuation.complete) throw new Error(continuation.reason);
  game.apply(operation);
  expect(game.view().own.credits).toBe(quote.projectedView.own.credits);
  expect(game.view().own.clicks).toBe(quote.projectedView.own.clicks);
  const install = installIn(game.input(), "r1");
  expect(install.source).toBe(continuation.agendaCardId);
  game.apply(install);
  expect(game.view().own.credits).toBe(continuation.projectedView.own.credits);
  expect(game.view().own.gripOrHq.map((card) => card.instanceId).sort()).toEqual(
    continuation.projectedView.own.gripOrHq.map((card) => card.instanceId).sort(),
  );
  expect(game.state.corp.servers.find((server) => server.id === "r1")!.root)
    .toContain(continuation.agendaCardId);
});

it("charges last-click credit preparation for the agenda that actually remains in HQ", () => {
  const game = agendaRiskFixture({
    name: "risk-native-last-click-delay",
    credits: 20,
    agendaCount: 4,
    corpScoreAgendas: 3,
    handIceCount: 0,
  });
  game.installIce();
  game.perform("gain_credit");
  const input = game.input();
  const credit = input.legalActions.find(
    (action) => action.type === "gain_credit",
  )!;
  const quote = readCorpActionRiskProjection(input, credit);
  expect(quote.complete).toBe(true);
  if (!quote.complete) throw new Error(quote.reason);
  expect(quote.agendaInstallContinuations).toEqual([]);
  expect(quote.runnerWindow.complete).toBe(true);
  if (!quote.runnerWindow.complete) throw new Error(quote.runnerWindow.reason);
  expect(
    quote.runnerWindow.projectedView.own.gripOrHq.filter(
      (card) => card.type === "agenda",
    ),
  ).toHaveLength(1);
  expect(game.decide().action.actionId).toBe(installIn(input, "r1").actionId);
});

it("expires real Government Contract credits before assessing the Runner's rez-and-score budget", () => {
  const game = agendaRiskFixture({
    name: "risk-native-temporary-expiry",
    credits: 5,
    handIceCount: 0,
    additionalCorpCards: [{ definitionId: 117, zone: "hq" }],
  });
  const contract = game.perform(
    "install_card",
    (action) =>
      game.state.cardInstances[action.source]?.definitionId === 117 &&
      action.payload?.serverId === "new_remote",
  );
  game.perform("rez_card", (action) => action.source === contract.source);
  game.perform("advance_card", (action) => action.source === contract.source);
  game.installIce();
  game.nextCorpTurn();
  game.perform(
    "activated_card_ability",
    (action) => action.source === contract.source,
  );
  expect(game.view().own.credits).toBe(5);
  const input = game.input();
  const install = installIn(input, "r2");
  const quote = readCorpAgendaInstallRiskProjection(input, install);
  expect(quote.complete).toBe(true);
  if (!quote.complete) throw new Error(quote.reason);
  if ("installation" in quote) throw Error("Live installation must include the complete board");
  expect(quote.projectedView.own.credits).toBe(5);
  expect(quote.runnerWindow.complete).toBe(true);
  if (!quote.runnerWindow.complete) throw new Error(quote.runnerWindow.reason);
  expect(quote.runnerWindow.projectedView.own.credits).toBe(2);
  expect(
    assessCorpAgendaInstallProtection(
      input,
      install,
      {
        creditBreakdown: [
          { reserveId: `remaining_advancement:${install.source}`, credits: 3 },
        ],
        hardClickReserve: 0,
      },
      { numerator: 0, denominator: 1 },
    ).assessment,
  ).toMatchObject({
    knowledge: "known",
    availableCorpCredits: 2,
    fundedProtection: false,
  });
  expect(game.decision().decision.actionId).not.toBe(install.actionId);
  game.apply(install);
  game.perform("end_turn");
  expect(game.view().own.credits).toBe(2);
});

it("produces identical input, decision and diagnosis for two different hidden Runner hands", () => {
  const game = agendaRiskFixture({
    name: "risk-native-hidden-hand-invariance",
    credits: 20,
    agendaCount: 4,
    corpScoreAgendas: 3,
    handIceCount: 0,
    additionalCorpCards: [{ definitionId: 596, zone: "hq" }],
  });
  game.installIce();
  const changed = structuredClone(game.state);
  const hand = changed.cardInstances[changed.runner.grip[0]!]!;
  const stack = changed.runner.stack
    .map((id) => changed.cardInstances[id]!)
    .find((card) => card.definitionId !== hand.definitionId)!;
  expect(stack).toBeDefined();
  [hand.definitionId, stack.definitionId] = [
    stack.definitionId,
    hand.definitionId,
  ];
  const originalHash = hashState(game.state);
  const changedHash = hashState(changed);
  expect(changedHash).not.toBe(originalHash);
  expect(game.input(changed)).toEqual(game.input());
  const original = game.decision();
  resetResidentPlanPortfolioMemory();
  const alternative = game.decision(changed);
  expect(alternative.decision).toEqual(original.decision);
  expect(hashState(game.state)).toBe(originalHash);
  expect(hashState(changed)).toBe(changedHash);
});

it("keeps the validated historical D86 source as an explicit old-contract control rather than inventing a native projection", () => {
  const capture = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-human-0c60-corp-d86.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(capture).toMatchObject({
    actor: "corp",
    stateVersion: 204,
    stateHash: "fnv1a:ec06ac1d",
    provenance: "reconstructed_from_persisted_decision_sources",
    input: {
      matchId: "match_0c6031cf6b8baaba",
      playerView: { own: { credits: 2, clicks: 3 } },
    },
  });
  expect(capture.validation).toMatchObject({
    snapshotHashMatches: true,
    sideSafeInput: true,
    inputMatchesActor: true,
    inputMatchesStateVersion: true,
    legalActionSetMatchesHistoricalAudit: true,
    actorStateMatchesHistoricalSnapshot: true,
    publicEventPrefixComplete: true,
    deckConsumersMatchPersistedProjection: true,
    humanPrivateHandExcluded: true,
  });
  expect(capture.input.playerView.opponent).not.toHaveProperty("gripOrHq");
  const install = installIn(capture.input, "r1");
  expect(install).toBeDefined();
  expect(install.payload?.corpAgendaInstallRiskProjectionJson).toBeUndefined();
  expect(() =>
    readCorpAgendaInstallRiskProjection(capture.input, install),
  ).toThrow(/engine_quote_contract_failed/);
});
