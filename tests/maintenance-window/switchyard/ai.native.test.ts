import { expect, it } from "vitest";
import {
  listPlanningCardsWithFacts,
  planningCardByDefinitionId,
} from "../../../packages/cards/src/planning";
import { deriveCardSpecAiHint } from "../../../packages/ai/src/card-spec-ai-hint-compiler";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import { assessMaintenancePreparation } from "../../../packages/ai/src/corp/defense/maintenance-preparation";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import { hashState } from "../../../packages/engine/src/index";
import { apply, corpDeck, handCard, main } from "./fixture";
import artifact from "../../../data/ai/card-spec-ai-hints-generated.json";

it("keeps current live install and rez offers outside the maintenance access-protection family", () => {
  const f = main({ copies: 0 });
  let state = f.state;
  const sourceId = handCard(state, 652);
  const planning = planningCardByDefinitionId(652)!;
  expect(planning.engine.maintenance).toBeUndefined();
  expect(planning.engine.fortRunWindows).toEqual([
    expect.objectContaining({
      kind: "move_rezzed_ice_from_other_fort_to_outermost_at_run_start",
    }),
  ]);
  for (const type of ["install_card", "rez_card"] as const) {
    const before = hashState(state);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      decisionId: `switchyard-current-${type}`,
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const action = input.legalActions.find(
      (a) =>
        a.source === sourceId &&
        a.type === type &&
        (type === "rez_card" || a.payload?.serverId === f.originId),
    )!;
    expect(action).toBeDefined();
    expect(action.corpMaintenancePreparationQuote).toBeUndefined();
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: input.side,
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const candidate = candidates.find((c) => c.actionId === action.actionId)!;
    expect(candidate.sourceDefinitionId).toBe(652);
    expect(assessMaintenancePreparation(input, candidate, [])).toBeUndefined();
    expect(hashState(state)).toBe(before);
    state = apply(state, action);
  }
  expect(state.cardInstances[sourceId]!.rezzed).toBe(true);
  expect(state.cardInstances[sourceId]!.maintenance).toBeUndefined();
});

it("derives mobile defense at run start without the superseded late move, installation discount or source maintenance", () => {
  const entry = listPlanningCardsWithFacts().find(
    (card) => card.facts.id === 652,
  );
  if (!entry) throw Error("Switchyard absent from normal discovery");
  const hint = deriveCardSpecAiHint(entry);
  expect(hint.functionSignals).toContain("ice.corp_fort_defense");
  expect(hint.requiredMechanics).toContain(
    "move_rezzed_ice_from_other_fort_to_outermost_at_run_start",
  );
  expect(hint.effects).toContainEqual(
    expect.objectContaining({
      kind: "future_encounter_effect",
      target: "ice.corp_fort_defense",
      repeatable: true,
    }),
  );
  expect(JSON.stringify(hint)).not.toContain(
    "ice.corp_relocate_after_last_ice",
  );
  expect(hint.functionSignals).not.toContain(
    "maintenance.cost_disables_source",
  );
  expect(hint.functionSignals).not.toContain(
    "maintenance.explicit_paid_repair",
  );
  expect(hint.functionSignals).not.toContain("economy.install_discount");
  expect(artifact.cards.find((card) => card.cardId === 652)?.hint).toEqual(
    hint,
  );
});
