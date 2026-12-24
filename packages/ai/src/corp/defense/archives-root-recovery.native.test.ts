import { afterEach, expect, it } from "vitest";
import { chooseCorpAction } from "../../index";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { corpArchivesRootRecoverySignal } from "./archives-root-recovery";
import { sanitizeCorpArchivesRootInstallQuote } from "../../runtime/corp-archives-root-input";
import {
  hashState,
  replayEvents,
  validateGameState,
} from "../../../../engine/src/index";
import { moveCorpCardToHq } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { AiDecisionInput, GameState } from "../../../../shared/src/index";
import {
  apply,
  archives,
  corpDeck,
  offered,
  scored,
  installation,
  clearHq,
} from "../../../../../tests/maintenance-window/restoration-blueprint/fixture";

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
  const initial = structuredClone(state);
  const rebuild = initial.cardInstances[agendaId]?.counters?.rebuild;
  if (rebuild === undefined || rebuild < 1)
    throw Error("Missing scored recovery counter");
  expect(initial.corp.archives).toContain(target);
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
  expect(action.payload?.serverId).toBe("hq");
  const quote = action.corpArchivesRootInstallQuote;
  if (
    !quote ||
    !quote.normalRezCostQuote.complete ||
    quote.normalRezCostQuote.costKind !== "fixed"
  )
    throw Error("Missing exact current post-install quote");
  expect(quote).toMatchObject({
    actionId: action.actionId,
    sourceCardInstanceId: agendaId,
    targetCardInstanceId: target,
    targetServerId: "hq",
  });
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
  expect(state.corp.archives).not.toContain(target);
  expect(
    state.corp.servers.find((server) => server.id === "hq")?.root,
  ).toContain(target);
  expect(state.corp.clicks).toBe(initial.corp.clicks - 1);
  expect(state.cardInstances[agendaId]?.counters?.rebuild).toBe(rebuild - 1);
  expect(state.corp.credits).toBe(
    initial.corp.credits - quote.normalInstallCredits,
  );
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
  expect(choiceDecision.selectedChoices).toMatchObject({
    choiceId: choiceInput.playerView.pendingChoice?.choiceId,
    selectedOptionIds: ["rez"],
  });
  expect(selected.type).toBe("resolve_choice");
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
  expect(state.corp.credits).toBe(
    initial.corp.credits -
      quote.normalInstallCredits -
      quote.normalRezCostQuote.finalCredits,
  );
  expect(
    state.corp.servers.find((server) => server.id === "hq")?.root,
  ).toContain(target);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(state));
});

it.each([0, 2, 3])(
  "requires funding the recovered support's real 3-credit future use at %i credits",
  (credits) => {
    const { state, agendaId, target } = supportFixture();
    state.corp.credits = credits;
    const input = nativeInput(state);
    const decision = chooseCorpAction(input);
    const action = input.legalActions.find(
      (entry) => entry.actionId === decision.actionId,
    )!;
    const recovery = input.legalActions.find(
      (entry) =>
        entry.source === agendaId &&
        entry.payload?.targetCardId === target &&
        entry.payload?.serverId === "hq",
    );
    if (!recovery) throw Error("Missing mechanically legal recovery offer");
    const candidate = candidates(input).find(
      (entry) => entry.actionId === recovery.actionId,
    );
    if (!candidate) throw Error("Missing current recovery candidate");
    const signal = corpArchivesRootRecoverySignal(input, candidate);
    if (credits === 3) {
      expect(action.actionId).toBe(recovery.actionId);
      expect(signal).toMatchObject({
        phase: "install_defense_support",
        serverId: "hq",
      });
      expect(signal?.actionIds).toEqual([recovery.actionId]);
    } else {
      expect(action.source).not.toBe(agendaId);
      expect(signal).toBeUndefined();
    }
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    if (credits < 3)
      expect(
        decision.decisionDebug!.planFirstDecision!.dispositions,
      ).toContainEqual(
        expect.objectContaining({
          ownerModuleId: "corp.defend_servers",
          disposition: "assessment_unknown",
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
    }
  },
);
it("does not substitute a printed cost when the current Engine post-install quote is incomplete", () => {
  const { state, agendaId, target } = supportFixture();
  state.purgeableRunnerVirusCounters = { corp: { doom: 1 } };
  const input = nativeInput(state);
  const decision = chooseCorpAction(input);
  expect(
    input.legalActions.find((entry) => entry.actionId === decision.actionId)!
      .source,
  ).not.toBe(agendaId);
  const bound = input.legalActions.find(
    (entry) =>
      entry.source === agendaId &&
      entry.payload?.targetCardId === target &&
      entry.payload?.serverId === "hq",
  );
  expect(bound?.corpArchivesRootInstallQuote?.normalRezCostQuote.complete).toBe(
    false,
  );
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
