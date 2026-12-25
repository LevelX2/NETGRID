import type { LegalAction, VisibleCard } from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { currentBoundRunnerCoveragePaymentSearch } from "../run-window/run-window-cost-offers";
import { preserveSelectedRunnerCoverageBindingAcrossPaymentStep } from "./coverage-bindings";
function original() {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../runtime/test-fixtures/meta592-r6-g12-d186-coverage-payment.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(cp.validation).toMatchObject({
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
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  return { cp, input };
}
afterEach(resetResidentPlanPortfolioMemory);
it("retains the selected urgent coverage search when payment-only rediscovery offers no run (SP-684)", () => {
  const { cp, input } = original();
  const before = JSON.stringify(input),
    prior = JSON.stringify(cp.runtime);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  const d = chooseAiAction(input),
    p = residentPlanPortfolioSnapshot(input)!;
  const pending =
    cp.runtime.residentPlanPortfolio.pendingRunnerCostPenaltySupportOrigin;
  const selected = input.legalActions.find(
    (action: LegalAction) => action.actionId === d.actionId,
  );
  const source = input.playerView.own.rig.find(
    (card: VisibleCard) => card.definitionId === 191,
  )!;
  expect(selected).toMatchObject({
    type: "activated_card_ability", source: source.instanceId,
  });
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  const leaf = p.instances.find(
    (x) => x.instanceId === pending.executorInstanceId,
  )!;
  const old = cp.runtime.residentPlanPortfolio.instances.find(
    (x: any) => x.instanceId === pending.executorInstanceId,
  );
  expect(leaf.moduleState).toMatchObject(old.moduleState);
  expect(leaf.viability).toBe(old.viability);
  expect(leaf.blockers).toEqual(old.blockers);
  expect(p.pendingRunnerCostPenaltySupportOrigin).toMatchObject(pending);
  expect(JSON.stringify(input)).toBe(before);
  expect(JSON.stringify(cp.runtime)).toBe(prior);
});
it.each([
  "exact",
  "wrong_prior_phase",
  "wrong_selected_action",
  "wrong_selected_version",
  "missing_binding",
  "wrong_role",
  "wrong_root",
])(
  "preserves only the exact original coverage payment despite a newly discovered draw phase: %s",
  (change) => {
    const { cp, input } = original(),
      previous = cp.runtime.residentPlanPortfolio,
      pending = previous.pendingRunnerCostPenaltySupportOrigin;
    const old = previous.instances.find(
      (x: any) => x.instanceId === pending.executorInstanceId,
    );
    const next = structuredClone(previous),
      leaf = next.instances.find(
        (x: any) => x.instanceId === pending.executorInstanceId,
      );
    leaf.moduleState = {
      kind: "coverage",
      phase: "draw_for_answer",
      gap: { requiredRole: old.moduleState.gap.requiredRole },
    };
    if (change === "wrong_prior_phase") old.moduleState.phase = "hold";
    if (change === "wrong_selected_action")
      old.moduleState.selectedSearchActionId = "another-action";
    if (change === "wrong_selected_version")
      old.moduleState.selectedSearchStateVersion--;
    if (change === "missing_binding")
      old.moduleState.gap.directSearchChoiceBindings = [];
    if (change === "wrong_role")
      leaf.moduleState.gap.requiredRole = "breaker_wall";
    if (change === "wrong_root") pending.rootPlanInstanceId = "another-root";
    const saved = JSON.stringify(previous),
      result: any = { lane: "plan", portfolio: next };
    const run = () =>
      preserveSelectedRunnerCoverageBindingAcrossPaymentStep(
        input,
        result,
        previous,
        pending,
      );
    if (change === "exact") {
      run();
      expect(leaf.moduleState).toEqual(old.moduleState);
    } else expect(run).toThrow(/invalid_support_graph/);
    expect(JSON.stringify(previous)).toBe(saved);
  },
);

// Synthetic guard counterprobes derived from the existing checkpoint: the
// native Pawnshop regression is independently reproduced on its own journal.
it.each([
  "exact_heap",
  "missing_heap",
  "unknown_heap",
  "wrong_definition",
  "wrong_instance",
  "wrong_effect",
  "wrong_selected_version",
  "definition_only_stack",
])(
  "reoffers a bound payment search only for its exact target: %s",
  (change) => {
    const { cp, input } = original();
    const previous = cp.runtime.residentPlanPortfolio;
    const pending = previous.pendingRunnerCostPenaltySupportOrigin;
    const state = previous.instances.find(
      (entry: any) => entry.instanceId === pending.executorInstanceId,
    ).moduleState;
    const binding = state.gap.directSearchChoiceBindings[0];
    const action = input.legalActions.find(
      (entry: any) => entry.actionId === pending.originalActionId,
    )!;
    action.payload = {
      ...action.payload,
      cardImplementationEffectKind: "search_trash_to_grip",
    };
    if (change === "missing_heap") input.playerView.own.heapOrArchives = [];
    if (change === "unknown_heap")
      input.playerView.own.heapOrArchives.find(
        (card: any) => card.instanceId === binding.targetCardInstanceId,
      )!.known = false;
    if (change === "wrong_definition") binding.targetDefinitionId = 9999;
    if (change === "wrong_instance") binding.targetCardInstanceId = "missing";
    if (change === "wrong_effect")
      action.payload.cardImplementationEffectKind = "search_stack_to_grip";
    if (change === "wrong_selected_version") state.selectedSearchStateVersion--;
    if (change === "definition_only_stack") {
      delete binding.targetCardInstanceId;
      action.payload.cardImplementationEffectKind = "search_stack_to_grip";
    }
    const offered = currentBoundRunnerCoveragePaymentSearch(input, previous);
    if (change === "exact_heap" || change === "definition_only_stack") {
      expect(offered?.directSearchActionIds).toEqual([action.actionId]);
      expect(offered?.directSearchChoiceBindings).toEqual([binding]);
    } else expect(offered).toBeUndefined();
  },
);
