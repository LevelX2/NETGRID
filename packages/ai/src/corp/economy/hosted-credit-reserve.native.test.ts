import { afterEach, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { validateGameState } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";
import {
  fixture,
  installSecondReserve,
  apply,
  load,
  startNextCorpTurn,
  assertReplay,
  CARD,
} from "../../../../../tests/chrysalid-matrix/lady-butterfield/fixture";

const match = "lady-butterfield-native";
afterEach(() => releaseAiMatchRuntime(match));
function initial(installed = true, rezzed = true, credits = 22) {
  const f = fixture(credits, installed, rezzed, [628, 663, 669, 684, 635, 636]);
  const builder = RealEngineFixtureBuilder.forState(f.state).withRunnerCredits(
    0,
  );
  builder.withRunnerGripSize(0); // Keep the inspection legal but without an information gain.
  for (const id of [628, 663, 669, 684]) builder.withCorpCardInHq(id);
  builder
    .withRezzedCorpIceOnServer("hq", 635)
    .withRezzedCorpIceOnServer("rd", 636);
  expect(validateGameState(f.state).ok).toBe(true);
  return f;
}
function choose(state: GameState) {
  const input = nativeInput(state, "corp");
  Object.assign(input, buildAiDecisionInputDto(input));
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      state.cardInstances[a.source]?.definitionId === CARD,
  );
  if (install)
    expect(install.payload).toMatchObject({ reserveQuoteComplete: true });
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { input, decision, action };
}
function isEconomy(s: ReturnType<typeof choose>) {
  expect(
    s.decision.decisionDebug?.planFirstDecision?.turnPlanning?.heads,
  ).toContainEqual(
    expect.objectContaining({
      actionId: s.action.actionId,
      witnessValid: true,
      selectedInLine: true,
    }),
  );
  expect(s.decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "corp.economy" },
    route: {
      actionId: s.action.actionId,
      stateVersion: s.input.playerView.stateVersion,
    },
  });
}
it("takes the real install, rez and load heads after full preparation costs", () => {
  const f = initial(false, false);
  let state = f.state;
  // Printed #1016: HQ only, rez 2C, 1A banks floor(pool/5),
  // no withdrawal until a later Corp start.
  for (const [expected, credits, clicks, stored] of [
    ["install_card", 22, 2, 0],
    ["rez_card", 20, 2, 0],
    ["activated_card_ability", 20, 1, 4],
  ] as const) {
    const s = choose(state);
    expect(
      s.action,
      JSON.stringify(s.input.legalActions.filter((a) => a.source === f.source)),
    ).toMatchObject({ type: expected, source: f.source });
    isEconomy(s);
    state = apply(state, s.action, s.decision.selectedChoices);
    expect(state.cardInstances[f.source]!.zone).toMatchObject({ zone: "serverRoot", serverId: "hq" });
    expect(state.corp.credits).toBe(credits);
    expect(state.corp.clicks).toBe(clicks);
    expect(state.cardInstances[f.source]!.counters?.bit ?? 0).toBe(stored);
  }
  assertReplay(f.state, state);
});
it("resolves the genuine turn-start amount choice through Economy and applies it", () => {
  const f = initial(true, true, 10);
  let state = startNextCorpTurn(apply(f.state, load(f.state, f.source)));
  const before = structuredClone(state),
    s = choose(state);
  isEconomy(s);
  expect(s.action.type).toBe("resolve_choice");
  expect(s.decision.selectedChoices).toMatchObject({
    selectedOptionIds: ["take_2"],
  });
  state = apply(state, s.action, s.decision.selectedChoices);
  expect(state.corp.credits).toBe(12);
  expect(state.cardInstances[f.source]!.counters?.bit ?? 0).toBe(0);
  assertReplay(before, state);
});
it.each([5, 6])(
  "declines another load despite a rich pool and %i stored credits",
  (stored) => {
    const f = initial();
    f.state.cardInstances[f.source]!.counters = { bit: stored };
    expect(load(f.state, f.source).payload?.hostedCreditAddAmount).toBe(4);
    const s = choose(f.state);
    expect(s.action.actionId).not.toBe(load(f.state, f.source).actionId);
    expect(JSON.stringify(s.decision.decisionDebug)).toContain(
      "corp_reserve_load_deferred_no_net_payback_within_three_starts",
    );
    apply(f.state, s.action, s.decision.selectedChoices);
  },
);
it("carries the typed pool-group and start maximum through the generated semantic profile", () => {
  const profile = buildActionCardSemanticProfilesByDefinitionId()[CARD]!;
  expect(profile.functionalEffects).toContainEqual(
    expect.objectContaining({
      target: "economy.bank_load",
      amountKind: "dynamic",
      creditPoolGroups: { creditsPerGroup: 5, creditsPerGroupGained: 1 },
    }),
  );
  expect(profile.functionalEffects).toContainEqual(
    expect.objectContaining({
      target: "economy.hosted_credit_cashout",
      timing: "start_of_turn",
      withdrawalMaximum: 2,
    }),
  );
});

it("resolves native ordering and both withdrawals for multiple copies", () => {
  const f = initial(),
    added = installSecondReserve(f.state);
  for (const id of [f.source, added.second])
    added.state.cardInstances[id]!.counters = { bit: 2 };
  let state = startNextCorpTurn(added.state);
  const before = structuredClone(state),
    credits = state.corp.credits;
  for (let i = 0; state.pendingChoice && i < 6; i++) {
    const s = choose(state);
    if (state.pendingChoice.source === "corp_start.hosted_credit_withdrawal")
      isEconomy(s);
    state = apply(state, s.action, s.decision.selectedChoices);
  }
  expect(state.pendingChoice).toBeUndefined();
  expect(state.corp.credits).toBe(credits + 4);
  for (const id of [f.source, added.second])
    expect(state.cardInstances[id]!.counters?.bit ?? 0).toBe(0);
  assertReplay(before, state);
});
