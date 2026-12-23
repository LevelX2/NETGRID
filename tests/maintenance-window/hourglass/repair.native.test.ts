import { afterEach, expect, it } from "vitest";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { assessCorpScoreProtection } from "../../../packages/ai/src/runtime/corp-score-protection-assessment";
import {
  fixture,
  apply,
  openModes,
  choose,
  repairTurn,
  corpDeck,
} from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);

function turn(breaker: boolean | 1184 | 1220, innerIce = false) {
  const f = fixture(1, { breaker, server: "rd", innerIce });
  const state = repairTurn(choose(openModes(f.state), "maintenance"));
  state.corp.credits = 7;
  const decisionInput = (current: typeof state) =>
    buildAiDecisionInput(current, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "hourglass-defense",
        side: "corp",
        cards: corpDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    });
  const input = decisionInput(state);
  const action = input.legalActions.find(
    (a) => a.type === "repair_card" && a.source === f.source,
  )!;
  const q = action.corpIceMaintenanceRepairQuote;
  if (!q?.complete) throw Error("missing_hourglass_repair_quote");
  const assess = (actions: number, twice = false) =>
    assessCorpScoreProtection({
      serverIce: q.activeIceAfter.flatMap((c) => {
        const ice = { ...c, known: true as const, rezzed: true as const };
        return twice
          ? [
              ice,
              {
                ...ice,
                instanceId: "inner",
                effectiveRunQuote: {
                  ...ice.effectiveRunQuote!,
                  iceInstanceId: "inner",
                },
              },
            ]
          : [ice];
      }),
      serverRoot: [],
      runnerRig: input.playerView.opponent.rig!,
      runnerCredits: input.playerView.opponent.credits,
      runnerActionsAfterRunStart: actions,
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
  return { state, source: f.source, input, action, assess, decisionInput };
}
it("repairs against a returning breaker even though it can preserve access", () => {
  const { state, source, input, action, assess } = turn(1184);
  expect(assess(3)).toMatchObject({
    knowledge: "known",
    runnerActionsLost: 1,
    spentBreakerIds: [expect.any(String)],
    runnerCreditsRemainingOnBestAccessPath: state.runner.credits - 1,
    runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
  });
  expect(assess(3, true)).toMatchObject({
    knowledge: "known",
    runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  expect(assess(0)).toMatchObject({ runnerActionsLost: 0 });
  // Keep the real repair, credit and draw offers in competition.
  input.legalActions = input.legalActions.filter((a) =>
    ["repair_card", "gain_credit", "draw_card", "end_turn"].includes(a.type),
  );
  const decision = chooseCorpAction(input);
  expect(decision).toMatchObject({
    actionId: action.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  const after = apply(state, action, decision.selectedChoices);
  expect(after.corp.credits).toBe(5);
  expect(after.corp.clicks).toBe(state.corp.clicks - 1);
  expect(after.cardInstances[source]!.maintenance).toBeFalsy();
});
it("restores exposed R&D during the turn with all competing offers present", () => {
  const f = turn(1184);
  let state = f.state;
  let repaired = false;
  for (let i = 0; i < 3 && state.cardInstances[f.source]!.maintenance; i++) {
    const input = f.decisionInput(state);
    const d = chooseCorpAction(input);
    const chosen = input.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    if (chosen.type === "repair_card" && chosen.source === f.source) {
      expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
        "corp.defend_servers",
      );
      repaired = true;
    }
    state = apply(state, chosen, d.selectedChoices);
  }
  expect(repaired).toBe(true);
  expect(state.cardInstances[f.source]!.maintenance).toBeFalsy();
});
it("spends a self-trashing source only once", () => {
  const { assess, state } = turn(1220);
  expect(assess(1)).toMatchObject({
    knowledge: "known",
    spentBreakerIds: [expect.any(String)],
    runnerCreditsRemainingOnBestAccessPath: state.runner.credits - 2,
    runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
  });
  expect(assess(1, true)).toMatchObject({
    knowledge: "known",
    runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
});
it("keeps the legal repair deferred when the inner ICE already stops access", () => {
  const { input, action } = turn(false, true);
  const decision = chooseCorpAction(input);
  expect(decision.actionId).not.toBe(action.actionId);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    decision.decisionDebug?.planFirstDecision?.dispositions?.find(
      (d) => d.actionId === action.actionId,
    ),
  ).toMatchObject({ ownerModuleId: "corp.defend_servers" });
});
