import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  applyChoice,
  cardCounterAmount,
  toCorpTurnFromRunnerMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  installSoftwareCandidate,
  softwareHouse,
  softwareHouseFixture,
} from "../../../../../tests/cards/insidious-software-house/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);
function execute(
  state: GameState,
  actionId: string,
  selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"],
) {
  const submitted = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey:
      "software-marker-native-" + state.stateVersion + "-" + actionId,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!submitted.ok) throw Error(submitted.error.message);
  expect(
    replayEvents(state, submitted.state.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(submitted.state));
  return submitted.state;
}
function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "corp",
      deckSnapshotId: "rip-software-house",
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: softwareHouse, quantity: 1 },
      ].map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const result = chooseAiAction(input);
  const actual = getLegalActions(state, "corp").find(
    (a) => a.actionId === result.actionId,
  );
  expect(actual).toBeDefined();
  expect(result).toMatchObject({ timeoutUsed: false, fallbackUsed: false });
  const next = execute(state, actual!.actionId, result.selectedChoices);
  return { next, actual: actual!, result };
}
it("pays to mark the installed tagged Runner's persistent breaker and carries out the later native trash", () => {
  const f = softwareHouseFixture({ credits: 6, definitionId: 1189 });
  f.state.runner.tags = 1;
  const offered = installSoftwareCandidate(f);
  const chosen = decide(offered);
  expect(chosen.result.selectedChoices).toMatchObject({
    choiceId: offered.pendingChoice!.choiceId,
    selectedOptionIds: ["mark"],
  });
  expect(chosen.next.corp.credits).toBe(4);
  expect(cardCounterAmount(chosen.next, f.second, "software")).toBe(1);
  const passed = applyChoice(offered, "corp", "pass");
  expect(passed.corp.credits).toBe(6);
  expect(cardCounterAmount(passed, f.second, "software")).toBe(0);
  const corp = toCorpTurnFromRunnerMain(chosen.next);
  const pitched = decide(corp);
  expect(
    pitched.result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.punish_campaign");
  expect(pitched.actual.payload).toMatchObject({
    corpAbility: "trash_software_marked_program",
    targetCardId: f.second,
  });
  expect(pitched.next.runner.heap).toContain(f.second);
  expect(pitched.next.runner.rig.programs).toContain(f.installed);
  const alt = getLegalActions(corp, "corp").find(
    (a) => a.type === "gain_credit",
  )!;
  expect(execute(corp, alt.actionId).runner.rig.programs).toContain(f.second);
});
it("keeps the credits on the public Icepick installation instead of paying to mark it", () => {
  const f = softwareHouseFixture();
  const offered = installSoftwareCandidate(f);
  const selected = decide(offered);
  expect(selected.result.selectedChoices).toMatchObject({
    selectedOptionIds: ["pass"],
  });
  expect(selected.next.corp.credits).toBe(f.state.corp.credits);
  expect(cardCounterAmount(selected.next, f.second, "software")).toBe(0);
  expect(
    cardCounterAmount(
      applyChoice(offered, "corp", "mark"),
      f.second,
      "software",
    ),
  ).toBe(1);
});
