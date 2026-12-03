import { afterEach, expect, it } from "vitest";
import type { GameState, Side } from "../../../packages/shared/src/index";
import {
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import {
  chooseCorpAction,
  chooseRunnerAction,
} from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import type { DefenseState } from "../../../packages/ai/src/plans/corp-core-plan-contracts";
import { moveRunnerCardToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { validateIceMaintenanceRepairQuote } from "../../../packages/ai/src/actions/ice-maintenance-repair-facts";
import { visibleIceMaintenanceRepairQuote } from "../../../packages/engine/src/game/view/visible-ice-maintenance-repair-quote";
import { boundCurrentStepProjection } from "../../../packages/ai/src/plans/turn-projection";
import { buildNeutralActionSemanticCandidate } from "../../../packages/ai/src/action-semantic-candidate";
import { applyCostAndTimingProfiles } from "../../../packages/ai/src/actions/action-cost-timing";
import { apply, choose, encounter, offer, openModes } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
function native(state: GameState, side: Side) {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances).filter(
    (c) => c.owner === side,
  ))
    counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: `maintenance-lifecycle-${side}`,
      side,
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function step(state: GameState) {
  const side = state.activeSide,
    input = native(state, side),
    decision =
      side === "corp" ? chooseCorpAction(input) : chooseRunnerAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return apply(
    state,
    input.legalActions.find((a) => a.actionId === decision.actionId)!,
    decision.selectedChoices,
  );
}
/** Real mode, real fee/trace, actual run completion and normal turn handoff.
 * The controlled Iris payment deliberately exercises its whole lifecycle. */
function repairTurn(id: 658 | 659 = 659) {
  const f = encounter(id, id === 659 ? 4 : 2, {
    innerIce: 450,
    breaker: 630,
  });
  let state = openModes(f.state);
  {
    const input = native(state, "corp"),
      decision = chooseCorpAction(input);
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([
      "maintenance",
    ]);
    state = apply(
      state,
      input.legalActions.find((a) => a.actionId === decision.actionId)!,
      decision.selectedChoices,
    );
  }
  expect(state.cardInstances[f.source]!.maintenance).toBe(true);
  if (id === 659) state = choose(state, "pay");
  for (let n = 0; state.run && n < 30; n++) state = step(state);
  expect(state.run).toBeUndefined();
  expect(state.runner.credits).toBe(0);
  state = apply(state, offer(state, "runner", "end_turn"));
  if (state.pendingChoice?.source === "discard_phase")
    state = choose(state, String(state.pendingChoice.options[0]!.id));
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  return { ...f, state };
}

it.each([658, 659] as const)(
  "owns the normal %s repair after an actual overload and turn handoff",
  (id) => {
    const f = repairTurn(id),
      input = native(f.state, "corp"),
      before = hashState(f.state);
    const repair = input.legalActions.find(
      (a) => a.type === "repair_card" && a.source === f.source,
    )!;
    expect(repair.corpIceMaintenanceRepairQuote).toMatchObject({
      complete: true,
      sourceDefinitionId: id,
      currentCost: { clicks: 1, credits: 2 },
    });
    const decision = chooseCorpAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(hashState(f.state)).toBe(before);
    const pf = decision.decisionDebug!.planFirstDecision!;
    const disposition = pf.dispositions!.find(
      (d) => d.actionId === repair.actionId,
    );
    if (decision.actionId === repair.actionId)
      expect(pf.selectedPlan?.moduleId).toBe("corp.defend_servers");
    else if (disposition)
      expect(disposition).toMatchObject({
        ownerModuleId: "corp.defend_servers",
      });
    else {
      const owner = residentPlanPortfolioSnapshot(input)!.instances.find(
        (i) => i.moduleId === "corp.defend_servers",
      )!;
      expect((owner.moduleState as DefenseState).signals).toContainEqual(
        expect.objectContaining({
          phase: "repair_ice_maintenance",
          actionIds: [repair.actionId],
          sourceCardInstanceId: f.source,
        }),
      );
    }
  },
);

it("restores useful Iris through the native Defense step and pays exactly the quoted normal price", () => {
  const f = repairTurn(),
    input = native(f.state, "corp"),
    initial = structuredClone(f.state);
  // Isolate normal repair from unrelated hand-installation and income cards.
  // Every retained offer is still the exact current Engine LegalAction.
  input.legalActions = input.legalActions.filter((a) =>
    ["repair_card", "gain_credit", "draw_card", "end_turn"].includes(a.type),
  );
  const repair = input.legalActions.find(
    (a) => a.type === "repair_card" && a.source === f.source,
  )!;
  expect(
    boundCurrentStepProjection(
      input,
      applyCostAndTimingProfiles(
        buildNeutralActionSemanticCandidate(repair, {
          stateVersion: input.playerView.stateVersion,
          observerSide: input.side,
        }),
        repair,
      ),
    ),
  ).toEqual({ liquidCreditCost: 2, boundaryKind: "engine_continuation" });
  const decision = chooseCorpAction(input),
    pf = decision.decisionDebug!.planFirstDecision!;
  expect(decision).toMatchObject({
    actionId: repair.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(pf.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(pf.route).toMatchObject({
    actionId: repair.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: pf.selectedStep!.planInstanceId,
    stepId: pf.selectedStep!.stepId,
  });
  expect(pf.executionOrigin?.leafPlanInstanceId).toBe(
    pf.selectedStep!.planInstanceId,
  );
  const state = apply(f.state, repair, decision.selectedChoices);
  expect(state.corp.credits).toBe(initial.corp.credits - 2);
  expect(state.corp.clicks).toBe(initial.corp.clicks - 1);
  expect(state.cardInstances[f.source]!.maintenance).not.toBe(true);
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.type === "repair_card" && a.source === f.source,
    ),
  ).toBe(false);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});

it("defers a repair whose visible protection cannot justify its price", () => {
  const f = repairTurn();
  f.state.runner.credits = 100;
  const input = native(f.state, "corp"),
    repair = input.legalActions.find(
      (a) => a.type === "repair_card" && a.source === f.source,
    )!;
  const decision = chooseCorpAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(decision.actionId).not.toBe(repair.actionId);
  expect(
    decision.decisionDebug!.planFirstDecision!.dispositions!.find(
      (d) => d.actionId === repair.actionId,
    ),
  ).toMatchObject({
    ownerModuleId: "corp.defend_servers",
    evidenceCode: expect.stringContaining("insufficient_visible_defense_gain"),
  });
});

it("keeps hidden installed support unknown before reading its definition", () => {
  const f = repairTurn();
  // An authored hidden-background countercase; the normal lifecycle above
  // is independently exercised without an unbound Runner support window.
  const hiddenId = moveRunnerCardToGrip(f.state, 210);
  f.state.runner.grip = f.state.runner.grip.filter((id) => id !== hiddenId);
  f.state.runner.rig.resources.push(hiddenId);
  Object.assign(f.state.cardInstances[hiddenId]!, {
    zone: { side: "runner", zone: "rig" },
    faceup: false,
    rezzed: true,
  });
  expect(validateGameState(f.state)).toEqual({ ok: true, errors: [] });
  const input = native(f.state, "corp"),
    repair = input.legalActions.find(
      (a) => a.type === "repair_card" && a.source === f.source,
    )!;
  expect(repair.corpIceMaintenanceRepairQuote).toMatchObject({
    complete: false,
    reason: "hidden_runner_background",
  });
  expect(repair.corpIceMaintenanceRepairQuote).not.toHaveProperty(
    "activeIceAfter",
  );
  const decision = chooseCorpAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    decision.decisionDebug!.planFirstDecision!.dispositions!.find(
      (d) => d.actionId === repair.actionId,
    ),
  ).toMatchObject({
    ownerModuleId: "corp.defend_servers",
    evidenceCode: expect.stringContaining("hidden_runner_background"),
  });
  const hidden = f.state.cardInstances[hiddenId]!;
  Object.defineProperty(hidden, "definitionId", {
    get() {
      throw Error("hidden_definition_read");
    },
    enumerable: true,
  });
  expect(visibleIceMaintenanceRepairQuote(f.state, repair)).toEqual(
    repair.corpIceMaintenanceRepairQuote,
  );
});

it("keeps unrezzed restoration distinct from an unquoted future rez", () => {
  const f = repairTurn();
  f.state.cardInstances[f.source]!.rezzed = false;
  f.state.cardInstances[f.source]!.faceup = false;
  const input = native(f.state, "corp"),
    repair = input.legalActions.find(
      (a) => a.type === "repair_card" && a.source === f.source,
    )!;
  expect(repair.corpIceMaintenanceRepairQuote).toMatchObject({
    complete: true,
    targetRezzed: false,
  });
  const decision = chooseCorpAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    decision.decisionDebug!.planFirstDecision!.dispositions!.find(
      (d) => d.actionId === repair.actionId,
    ),
  ).toMatchObject({
    ownerModuleId: "corp.defend_servers",
    evidenceCode: expect.stringContaining(
      "unrezzed_source_future_rez_required",
    ),
  });
});

it("keeps repair facts private to AI consumers and rejects altered quote bindings", () => {
  const f = repairTurn(),
    input = native(f.state, "corp"),
    repair = input.legalActions.find(
      (a) => a.type === "repair_card" && a.source === f.source,
    )!;
  const offerView = buildMatchPlayerOffer(getPlayerView(f.state, "corp"));
  expect(JSON.stringify(offerView)).not.toContain(
    "corpIceMaintenanceRepairQuote",
  );
  for (const change of [
    { stateVersion: f.state.stateVersion - 1 },
    { actionId: "different" },
    { sourceCardInstanceId: "different" },
    { currentCost: { credits: 0, clicks: 1 } },
  ]) {
    const changed = structuredClone(repair);
    Object.assign(changed.corpIceMaintenanceRepairQuote!, change);
    expect(() => validateIceMaintenanceRepairQuote(changed)).toThrow(
      "invalid_corp_ice_maintenance_repair_quote",
    );
  }
  const missing = structuredClone(input);
  delete missing.legalActions.find((a) => a.actionId === repair.actionId)!
    .corpIceMaintenanceRepairQuote;
  resetResidentPlanPortfolioMemory();
  expect(() => chooseCorpAction(missing)).toThrow();
});
