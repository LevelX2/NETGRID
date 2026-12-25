import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { CURRENT_RULES_BASELINE } from "@netgrid/shared";
import {
  buildPlanningRulesContext,
  buildPlanningStateIdentity,
} from "../../plans/turn-planning-contracts";
import { afterEach, expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-deck-revision-deadeye-converted-program.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { programTrashPosition } from "./program-trash-position.test-support";

function currentPosition() {
  return programTrashPosition(structuredClone(checkpoint.input) as unknown as AiDecisionInputWithDeckCapabilities);
}

afterEach(resetResidentPlanPortfolioMemory);

it("resolves the real Deadeye window with the converted agenda in the complete legal program set", () => {
  const { input, state, apply } = currentPosition();
  input.planningRulesContext = buildPlanningRulesContext({
    rulesBaseline: CURRENT_RULES_BASELINE,
    formatProfileId: "program-trash-contract-test",
    cardPoolSnapshotId: "program-trash-contract-test",
  });
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  const dto = buildAiDecisionInputDto({
    ...input,
    profileId: input.profileId!,
  });
  const enriched: AiDecisionInputWithDeckCapabilities = {
    ...dto,
    planningRulesContext: input.planningRulesContext,
    planningStateIdentity: buildPlanningStateIdentity(dto),
  };
  const decision = chooseAiAction(enriched);
  expect(decision.actionId).toBe(currentOffer(enriched, "resolve_choice").actionId);
  const targetId = "c1e9";
  expect(state.cardInstances[targetId]!.definitionId).toBe(226);
  const targetRef = publicInstallationOf(state, targetId);
  const choice = enriched.playerView.pendingChoice!;
  expect(choice.options.find((option) => option.value === targetRef)?.id)
    .toBe(`card_${targetRef}`);
  expect(decision.selectedChoices).toEqual({
    choiceId: choice.choiceId,
    selectedOptionIds: [`card_${targetRef}`],
  });
  expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
    stateVersion: 42,
    lane: "plan",
    rootPlanInstanceId: expectedPlanId("corp.defend_servers", "server-defense-portfolio"),
    leafExecutorInstanceId: expectedPlanId("corp.defend_servers", "server-defense-portfolio"),
  });
  const after = apply((decision.selectedChoices!.selectedOptionIds as string[])[0]!);
  expect(after.runner.heap).toContain("c1e9");
  expect(after.runner.rig.programs).toContain("c1y");
  expect(state.runner.rig.programs).toContain("c1e9");
});

it.each(["missing_role", "wrong_controller", "stale_choice", "missing_option"])(
  "keeps the exact target and state binding fail-closed for %s",
  (fault) => {
    const { input } = currentPosition();
    const converted = input.playerView.opponent.rig!.find(
      (card) => card.installedAsRunnerProgram,
    )!;
    if (fault === "missing_role") delete converted.installedAsRunnerProgram;
    if (fault === "wrong_controller") converted.controller = "corp";
    if (fault === "stale_choice")
      input.playerView.pendingChoice!.stateVersion--;
    if (fault === "missing_option")
      input.playerView.pendingChoice!.options.pop();
    expect(() => chooseAiAction(input)).toThrow();
  },
);
