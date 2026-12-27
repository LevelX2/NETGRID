import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import storedP926ExposeGrip from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta926-g31-expose-grip.json";
import { canonicalCapabilityId, capabilityKey } from "@netgrid/cards";
import { cardInstanceIdForCopy } from "../../../../engine/src/game/state/card-instance-id";
import storedJettison from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p745-g18-d72.json";
import storedBypass from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p745-g31-d61.json";
import storedSearch from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p745-g39-d69.json";
import storedBoundSearch from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p746-g31-d20.json";
import { afterEach, expect, it } from "vitest";
import type { LegalAction } from "@netgrid/shared";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { runnerNextCorpTurnGripBlocksAction } from "../../runner/defense-recovery/defense-dispositions";
import type { RunnerDefenseSignals } from "../../runner/defense-recovery/defense-types";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const p926ExposeGrip = currentStoredAiInputs(storedP926ExposeGrip);
const jettison = currentStoredAiInputs(storedJettison);
const bypass = currentStoredAiInputs(storedBypass);
const search = currentStoredAiInputs(storedSearch);
const boundSearch = currentStoredAiInputs(storedBoundSearch);

afterEach(resetResidentPlanPortfolioMemory);

function eventOffer(
  input: AiDecisionInputWithDeckCapabilities,
  definitionId: number,
  requiredCapability?: string,
) {
  const offers = input.legalActions.filter(
    (action) =>
      action.type === "play_event" &&
      input.playerView.own.gripOrHq.some(
        (card) => card.instanceId === action.source && card.definitionId === definitionId,
      ) &&
      (requiredCapability === undefined ||
        action.payload?.cardImplementationAbilityKey === requiredCapability),
  );
  expect(offers).toHaveLength(1);
  return offers[0]!;
}

function decide(
  checkpoint:
    | typeof jettison
    | typeof bypass
    | typeof search
    | typeof boundSearch,
  event: number,
  extraClick = false,
) {
  const input = structuredClone(
    checkpoint.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  expect(Object.values(checkpoint.validation).every(Boolean)).toBe(true);
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  expect(input.playerView.own.clicks).toBe(1);
  if (extraClick) input.playerView.own.clicks += 1;
  const actionId = eventOffer(input, event).actionId;
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    checkpoint.runtime as unknown as AiRuntimeCheckpointV1,
  );
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(
    input.legalActions.some((action) => action.actionId === decision.actionId),
  ).toBe(true);
  const plan = decision.decisionDebug!.planFirstDecision!;
  return {
    input,
    decision,
    actionId,
    selectedActionId: decision.actionId,
    plan,
    dispositions: plan.dispositions.filter(
      (entry) => entry.actionId === actionId,
    ),
  };
}

const protection = {
  ownerModuleId: "runner.defense_and_recovery",
  disposition: "explicitly_nonproductive",
  evidenceCode: "runner_last_action_would_lose_next_corp_turn_hand_buffer",
};

it.each([
  ["ICE removal", jettison, 292],
  ["bypass", bypass, 323],
] as const)(
  "keeps Grip over optional last-click %s",
  (label, cp, event) => {
    const original = structuredClone(cp.input);
    const guarded = decide(cp, event);
    expect(cp.input).toEqual(original);
    expect(guarded.dispositions).toEqual([
      { ...protection, actionId: guarded.actionId },
    ]);
    expect(guarded.selectedActionId).toBe(label === "bypass" ? currentOffer(guarded.input, "start_run", "hq").actionId : currentOffer(guarded.input, "gain_credit").actionId);
    expect(
      guarded.plan.turnPlanning!.consideredLines!.some(
        (line) => line.firstActionId === guarded.actionId,
      ),
    ).toBe(false);

    resetResidentPlanPortfolioMemory();
    const canRefill = decide(cp, event, true);
    if (label === "bypass") {
      expect(canRefill.dispositions).toEqual([
        {
          actionId: canRefill.actionId,
          ownerModuleId: "runner.pressure_central",
          disposition: "explicitly_nonproductive",
          evidenceCode: "runner_no_bound_targeted_bypass_route",
        },
      ]);
      expect(canRefill.selectedActionId).not.toBe(canRefill.actionId);
      return;
    }
    expect(canRefill.dispositions).toEqual([]);
    expect(canRefill.selectedActionId).toBe(canRefill.actionId);
    expectCurrentPlanBinding(canRefill.input, canRefill.decision, {
      root: "runner.pressure_central",
      target: { kind: "server", id: "rd" },
    });
    expect(canRefill.plan.route).toMatchObject({
      actionId: canRefill.actionId,
      stateVersion: cp.input.playerView.stateVersion,
    });
  },
);

it("keeps a Grip-neutral one-shot search unused without a bound target", () => {
  const guarded = decide(search, 311);
  expect(guarded.dispositions).toEqual([
    {
      actionId: guarded.actionId,
      ownerModuleId: "runner.develop_board_and_hand",
      disposition: "explicitly_nonproductive",
      evidenceCode: "runner_one_shot_search_has_no_bound_target_plan",
    },
  ]);
  expect(guarded.selectedActionId).toBe(currentOffer(guarded.input, "gain_credit").actionId);

  resetResidentPlanPortfolioMemory();
  const canRefill = decide(search, 311, true);
  expect(canRefill.dispositions).toEqual([
    {
      actionId: canRefill.actionId,
      ownerModuleId: "runner.develop_board_and_hand",
      disposition: "explicitly_nonproductive",
      evidenceCode: "runner_one_shot_search_has_no_bound_target_plan",
    },
  ]);
});

it("executes a bound mandatory search that returns the spent card count to Grip", () => {
  const ready = decide(boundSearch, 311);
  expect(ready.selectedActionId).toBe(ready.actionId);
  expect(ready.dispositions).toEqual([]);
  expectCurrentPlanBinding(ready.input, ready.decision, {
    root: "runner.rig_and_coverage",
    target: { kind: "capability", id: "breaker_code_gate" },
  });
  expect(ready.plan.route).toMatchObject({
    actionId: ready.actionId,
    stateVersion: boundSearch.input.playerView.stateVersion,
  });
  const removal = eventOffer(ready.input, 292);
  const guardedRemoval = ready.plan.dispositions.find(
    (entry) => entry.actionId === removal.actionId,
  );
  expect(guardedRemoval).toMatchObject(protection);
});

it("credits the mandatory Grip return of an exact heap search on the final action", () => {
  const input = structuredClone(
    boundSearch.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  const { playerView } = input;
  const definitionId = 301;
  const instanceId = cardInstanceIdForCopy("runner", definitionId, 1);
  const abilityKey = capabilityKey("abilities_on_play_search_trash_to_grip");
  const abilityId = canonicalCapabilityId(definitionId, abilityKey);
  playerView.own.gripOrHq[0] = {
    ...playerView.own.gripOrHq[0]!,
    instanceId,
    definitionId,
    type: "event",
    known: true,
  };
  const searchAction: LegalAction = {
    actionId: `rh.${instanceId}.${instanceId}.${abilityId}`,
    side: "runner",
    type: "play_event",
    label: "Gideon’s Pawnshop spielen",
    source: instanceId,
    timingPoint: playerView.timingPoint,
    costs: [{ clicks: 1, credits: 2 }],
    targetRequirements: [],
    abilityRef: {
      sourceCardInstanceId: instanceId,
      sourceAbilityId: abilityId,
    },
    visibility: "private_to_actor",
    expiresAtStateVersion: playerView.stateVersion,
    payload: {
      cardImplementationEffectKind: "search_trash_to_grip",
      cardImplementationSearchFilter: "any_card",
      cardId: instanceId,
      cardImplementationCapabilityBindingKind: "card_spec_capability_key",
      cardImplementationAbilityId: abilityId,
      cardImplementationAbilityKey: abilityKey,
    },
  };
  input.legalActions = [searchAction];
  const [candidate] = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: { [instanceId]: definitionId },
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  expect(candidate).toMatchObject({
    sourceDefinitionId: definitionId,
    abilityBindingMethod: "canonical_capability_id",
  });
  const handSize = playerView.own.gripOrHq.length;
  const defense: RunnerDefenseSignals = {
    handSize,
    minimumHandBuffer: handSize,
    nextCorpTurnBufferTarget: handSize,
    nextCorpTurnGripPreservation: true,
    handBufferPriorityClass: "P3",
    evidenceCodes: [],
    activeTags: 0,
    visibleTagPunish: false,
    persistentHazardCounterRemovalAvailable: false,
    pendingDamage: 0,
    damagePreventionNeeded: false,
    drawAllowed: true,
    forgoUnsafeRunCapacity: false,
  };
  expect(runnerNextCorpTurnGripBlocksAction(input, candidate!, defense)).toBe(
    false,
  );

  searchAction.expiresAtStateVersion -= 1;
  expect(runnerNextCorpTurnGripBlocksAction(input, candidate!, defense)).toBe(
    true,
  );
});

it("P926 expose uses the current Grip disposition without blocking the turn", () => {
  const input = structuredClone(
    p926ExposeGrip.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  expect(input.playerView.stateVersion).toBe(43);
  expect(input.playerView.own.clicks).toBe(1);
  const expose = eventOffer(
    input,
    303,
    "abilities_on_play_expose_installed_cards",
  );
  const decide = () => {
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      p926ExposeGrip.runtime as unknown as AiRuntimeCheckpointV1,
      { preserveLiveCommitment: true },
    );
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    expect(
      input.legalActions.some(
        (action) => action.actionId === decision.actionId,
      ),
    ).toBe(true);
    return decision;
  };

  const guarded = decide();
  expect(guarded.actionId).not.toBe(expose.actionId);
  expect(
    guarded.decisionDebug!.planFirstDecision!.dispositions.filter(
      (entry) => entry.actionId === expose.actionId,
    ),
  ).toEqual([{ ...protection, actionId: expose.actionId }]);
  expect(
    guarded.decisionDebug!.planFirstDecision!.turnPlanning?.consideredLines?.some(
      (line) => line.firstActionId === expose.actionId,
    ) ?? false,
  ).toBe(false);

  resetResidentPlanPortfolioMemory();
  input.playerView.own.clicks += 1;
  const withSpareClick = decide();
  expect(withSpareClick.actionId).toBe(expose.actionId);
  expect(
    withSpareClick.decisionDebug!.planFirstDecision!.selectedPlan!.moduleId,
  ).toBe("runner.expose_information");
  expect(
    withSpareClick.decisionDebug!.planFirstDecision!.dispositions.some(
      (entry) =>
        entry.actionId === expose.actionId &&
        entry.evidenceCode === protection.evidenceCode,
    ),
  ).toBe(false);
});
