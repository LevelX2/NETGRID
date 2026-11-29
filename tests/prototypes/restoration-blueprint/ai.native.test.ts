import "./adapter";
import { afterEach, expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import { corpArchivesRootRecoverySignal } from "../../../packages/ai/src/corp/defense/archives-root-recovery";
import { sanitizeCorpArchivesRootInstallQuote } from "../../../packages/ai/src/runtime/corp-archives-root-input";
import {
  hashState,
  validateGameState,
} from "../../../packages/engine/src/index";
import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type {
  AiDecisionInput,
  GameState,
} from "../../../packages/shared/src/index";
import {
  apply,
  archives,
  corpDeck,
  offered,
  scored,
  installation,
  clearHq,
} from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);

function supportFixture() {
  let { state, agendaId } = scored();
  const ice = moveCorpCardToHq(state, 589);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === ice &&
        action.payload?.serverId === "hq",
    ),
  );
  // Valid controlled board: this already rezzed ICE is the support target, not a fabricated future action.
  state.cardInstances[ice]!.rezzed = true;
  state.cardInstances[ice]!.faceup = true;
  // Empty controlled hand isolates the recovery opportunity from unrelated normal HQ installations.
  clearHq(state);
  const target = archives(state);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  return { state, agendaId, target, ice };
}
function nativeInput(state: GameState) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
}
function candidates(input: AiDecisionInput) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}

it("selects the real Archives recovery and its normal rez choice through the existing Defense plan", () => {
  let { state, agendaId, target } = supportFixture();
  const input = nativeInput(state);
  const before = hashState(state);
  const decision = chooseCorpAction(input);
  expect(hashState(state)).toBe(before);
  const action = input.legalActions.find(
    (entry) => entry.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("activated_card_ability");
  expect(action.source).toBe(agendaId);
  expect(action.payload?.targetCardId).toBe(target);
  const pf = decision.decisionDebug!.planFirstDecision!;
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(pf.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(pf.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: pf.selectedStep!.planInstanceId,
    stepId: pf.selectedStep!.stepId,
  });
  state = apply(state, action);
  const choiceInput = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: input.ownDeckSnapshot!,
  });
  const choiceDecision = chooseCorpAction(choiceInput);
  const selected = choiceInput.legalActions.find(
    (entry) => entry.actionId === choiceDecision.actionId,
  )!;
  expect(
    choiceDecision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  expect(choiceDecision.selectedChoices?.selectedOptionIds).toEqual(["rez"]);
  const cpf = choiceDecision.decisionDebug!.planFirstDecision!;
  expect(cpf.selectedPlan?.instanceId).toBe(pf.selectedPlan!.instanceId);
  expect(cpf.leafExecutorInstanceId).toBe(cpf.selectedStep!.planInstanceId);
  expect(cpf.route).toMatchObject({
    actionId: selected.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: cpf.selectedStep!.planInstanceId,
    stepId: cpf.selectedStep!.stepId,
  });
  expect(choiceDecision.fallbackUsed).toBe(false);
  expect(choiceDecision.timeoutUsed).toBe(false);
  state = apply(state, selected, choiceDecision.selectedChoices);
  expect(state.cardInstances[target]!.rezzed).toBe(true);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  writeFileSync(
    "data/local/restoration-blueprint-prototype/ai-plan-proof.json",
    JSON.stringify(
      {
        scope: "Controlled native recovery and rez; no full game",
        input,
        decision,
        choiceInput,
        choiceDecision,
        finalStateHash: hashState(state),
      },
      null,
      2,
    ),
  );
});

it.each([0, 2, 3])(
  "requires funding the recovered support's real 3-credit future use at %i credits",
  (credits) => {
    const { state, agendaId } = supportFixture();
    state.corp.credits = credits;
    const input = nativeInput(state);
    const decision = chooseCorpAction(input);
    const action = input.legalActions.find(
      (entry) => entry.actionId === decision.actionId,
    )!;
    expect(action.source === agendaId).toBe(credits === 3);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    if (credits < 3)
      expect(
        decision.decisionDebug!.planFirstDecision!.dispositions,
      ).toContainEqual(
        expect.objectContaining({
          ownerModuleId: "corp.defend_servers",
          disposition: "assessment_unknown",
          evidenceCode:
            "corp_archives_recovery_has_no_funded_modeled_target_value",
        }),
      );
  },
);
it("does not claim useful strength support when every visible target is already at its cap", () => {
  const { state, agendaId, ice } = supportFixture();
  state.cardInstances[ice]!.strengthModifier = 7;
  const input = nativeInput(state);
  const decision = chooseCorpAction(input);
  expect(
    input.legalActions.find((action) => action.actionId === decision.actionId)!
      .source,
  ).not.toBe(agendaId);
  expect(
    decision.decisionDebug!.planFirstDecision!.dispositions,
  ).toContainEqual(
    expect.objectContaining({
      ownerModuleId: "corp.defend_servers",
      disposition: "assessment_unknown",
    }),
  );
});
it("declines a mechanically legal rez without the modeled support's funded target value", () => {
  const { state, agendaId, target, ice } = supportFixture();
  state.cardInstances[ice]!.strengthModifier = 7;
  const installed = apply(state, installation(state, agendaId, target));
  const input = nativeInput(installed);
  const decision = chooseCorpAction(input);
  expect(
    decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["decline"]);
  const action = input.legalActions.find(
    (entry) => entry.actionId === decision.actionId,
  )!;
  const after = apply(installed, action, decision.selectedChoices);
  expect(after.cardInstances[target]!.rezzed).toBe(false);
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
});
it.each(["missing", "source", "target", "capability", "state"])(
  "does not promote a %s Archives certificate into a productive semantic action",
  (mutation) => {
    const { state, target } = supportFixture();
    const input = nativeInput(state);
    const action = input.legalActions.find(
      (entry) => entry.corpArchivesRootInstallQuote?.targetServerId === "hq",
    )!;
    const changed = structuredClone(action);
    if (mutation === "missing") delete changed.corpArchivesRootInstallQuote;
    if (mutation === "source")
      changed.corpArchivesRootInstallQuote!.sourceCardInstanceId = target;
    if (mutation === "target")
      changed.corpArchivesRootInstallQuote!.targetCardInstanceId =
        changed.source;
    if (mutation === "capability")
      changed.corpArchivesRootInstallQuote!.sourceCapabilityKey = "unbound";
    if (mutation === "state")
      changed.corpArchivesRootInstallQuote!.expiresAtStateVersion--;
    expect(
      candidates({ ...input, legalActions: [changed] })[0]!.semanticActionType,
    ).not.toBe("corp.restore_root");
  },
);

it.each([0, 1])(
  "uses a normal node-income recovery only when its exact 1-credit rez is fundable at %i credits",
  (credits) => {
    let { state, agendaId } = scored();
    const ice = moveCorpCardToHq(state, 589);
    state = apply(
      state,
      offered(
        state,
        "corp",
        (action) =>
          action.type === "install_card" &&
          action.source === ice &&
          action.payload?.serverId === "rd",
      ),
    );
    state.cardInstances[ice]!.rezzed = true;
    state.cardInstances[ice]!.faceup = true;
    const target = archives(state, 594);
    clearHq(state);
    state.corp.credits = credits;
    const input = nativeInput(state);
    const decision = chooseCorpAction(input);
    const action = input.legalActions.find(
      (entry) => entry.actionId === decision.actionId,
    )!;
    expect(action.source === agendaId).toBe(credits === 1);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    if (credits === 1) {
      expect(
        action.corpArchivesRootInstallQuote!.normalRezCreditOutcome,
      ).toEqual({
        resolution: "guaranteed",
        grossCreditGain: 3,
        netCreditGain: 2,
      });
      expect(
        decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
      ).toBe("corp.defend_servers");
      state = apply(state, action);
      const afterInput = nativeInput(state);
      const rez = chooseCorpAction(afterInput);
      expect(rez.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId).toBe(
        "corp.defend_servers",
      );
      expect(rez.selectedChoices?.selectedOptionIds).toEqual(["rez"]);
      state = apply(
        state,
        afterInput.legalActions.find(
          (entry) => entry.actionId === rez.actionId,
        )!,
        rez.selectedChoices,
      );
      expect(state.corp.credits).toBe(3);
      expect(state.cardInstances[target]!.rezzed).toBe(true);
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
      writeFileSync(
        "data/local/restoration-blueprint-prototype/ai-node-plan-proof.json",
        JSON.stringify(
          {
            scope:
              "Controlled native node recovery and normal rez income; no full game",
            input,
            decision,
            choiceInput: afterInput,
            choiceDecision: rez,
            finalStateHash: hashState(state),
          },
          null,
          2,
        ),
      );
    }
  },
);
it("does not substitute a printed cost when the current Engine post-install quote is incomplete", () => {
  const { state, agendaId } = supportFixture();
  state.purgeableRunnerVirusCounters = { corp: { doom: 1 } };
  const input = nativeInput(state);
  const decision = chooseCorpAction(input);
  expect(
    input.legalActions.find((entry) => entry.actionId === decision.actionId)!
      .source,
  ).not.toBe(agendaId);
  expect(
    input.legalActions
      .filter((entry) => entry.source === agendaId)
      .every(
        (entry) =>
          entry.corpArchivesRootInstallQuote?.normalRezCostQuote.complete ===
          false,
      ),
  ).toBe(true);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
});
it.each(["restricted", "due_payment"])(
  "preserves the Actor's %s budget before the support's later general-credit cost",
  (kind) => {
    const { state } = supportFixture();
    state.corp.credits = 3;
    const input = nativeInput(state);
    // Adversarial Actor-budget boundary, not a claim that a temporary pool was generated by this fixture.
    if (kind === "restricted") input.playerView.own.installRezOnlyCredits = 3;
    else
      input.playerView.own.corpEndTurnCreditObligation = {
        creditsDue: 3,
        expiresAtStateVersion: state.stateVersion,
        deadline: "end_of_corp_turn",
        consequence: "lose_game",
      };
    const candidate = candidates(input).find(
      (entry) =>
        input.legalActions.find((action) => action.actionId === entry.actionId)
          ?.corpArchivesRootInstallQuote?.targetServerId === "hq",
    )!;
    expect(corpArchivesRootRecoverySignal(input, candidate)).toBeUndefined();
  },
);
it("rejects an internally inconsistent income certificate at the strict Actor boundary", () => {
  const { state, agendaId } = scored();
  archives(state, 594);
  const action = structuredClone(
    nativeInput(state).legalActions.find(
      (entry) =>
        entry.source === agendaId &&
        entry.corpArchivesRootInstallQuote?.targetServerId === "new_remote",
    )!,
  );
  expect(
    action.corpArchivesRootInstallQuote!.normalRezCreditOutcome!.netCreditGain,
  ).toBe(2);
  action.corpArchivesRootInstallQuote!.normalRezCreditOutcome!.netCreditGain = 99;
  expect(sanitizeCorpArchivesRootInstallQuote(action)).toBeUndefined();
});
