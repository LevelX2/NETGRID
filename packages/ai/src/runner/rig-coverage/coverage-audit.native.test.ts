import { expect, it } from "vitest";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import {
  nativeRunnerAuditFrame,
  nativeRunnerAuditState,
  runnerAuditContext,
  auditMaterialization,
  applyNativeAuditAction,
} from "../../test-fixtures/runner-plan-audit.test-support";
import { createRunnerCoverageModule } from "./coverage-plan-module";
import {
  applyRunnerCoverageCandidateDisposition,
  runnerCoverageInstallDeferrals,
} from "./coverage-dispositions";
import { runnerCoverageOwnedActionIds } from "./coverage-actions";
import { createGameAfterSetup } from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import {
  installRunnerProgramForTest,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import type { PlanActionDisposition } from "../../plans/plan-scheduler";

function gap(): RunnerCoverageGapSignal {
  return {
    gapId: "audit-missing-sentry",
    requiredRole: "breaker_sentry",
    priorityClass: "P5",
    evidenceCode: "controlled_visible_sentry_need",
    deckHasAnswer: true,
    answerInHand: true,
    handAnswerDefinitionId: 266,
    fundingActionIds: [],
    directSearchActionIds: [],
    searchEngineSetupActionIds: [],
    drawForAnswerActionIds: [],
  };
}
it("does not inspect acquisition facts after the exact native coverage installation is ready", () => {
  const f = nativeRunnerAuditFrame(),
    g = gap();
  const install = f.actionCandidates.find(
    (c) =>
      c.sourceDefinitionId === 266 && c.semanticActionType === "install.card",
  )!;
  expect(install).toBeDefined();
  g.installActionIds = [install.actionId];
  Object.defineProperty(g, "answerInstallCost", {
    get() {
      throw Error("unnecessary acquisition search");
    },
  });
  const r = auditMaterialization(
    createRunnerCoverageModule(rolesForDeckDoctrineCard),
    runnerAuditContext(f, { coverageGaps: [g] }),
  );
  expect(r.instance.phase).toBe("install_answer");
  expect(r.materialized.candidates.map((c) => c.candidate.actionId)).toContain(
    install.actionId,
  );
  const applied = applyNativeAuditAction(
    f.state,
    f.input.legalActions.find((a) => a.actionId === install.actionId)!,
  );
  expect(applied.runner.rig.programs).toContain(install.sourceCardInstanceId);
});
it.each(["version", "source", "absent"])(
  "drops a stale coverage install for %s",
  (fault) => {
    const f = nativeRunnerAuditFrame();
    const g = gap();
    const install = f.actionCandidates.find(
      (c) =>
        c.sourceDefinitionId === 266 && c.semanticActionType === "install.card",
    )!;
    g.installActionIds = [install.actionId];
    const native = f.input.legalActions.find(
      (a) => a.actionId === install.actionId,
    )!;
    if (fault === "version") native.expiresAtStateVersion--;
    if (fault === "source") native.source = "different-instance";
    if (fault === "absent")
      f.input.legalActions = f.input.legalActions.filter((a) => a !== native);
    const r = auditMaterialization(
      createRunnerCoverageModule(rolesForDeckDoctrineCard),
      runnerAuditContext(f, { coverageGaps: [g] }),
    );
    expect(r.materialized.candidates).toHaveLength(0);
    expect(
      runnerCoverageOwnedActionIds(f.input, f.actionCandidates, [g]).has(
        install.actionId,
      ),
    ).toBe(false);
  },
);

it.each(["guaranteed", "conditional"] as const)(
  "admits only guaranteed immediate native coverage funding (%s)",
  (reliability) => {
    const state = nativeRunnerAuditState();
    state.runner.credits = 0;
    const f = nativeRunnerAuditFrame(state),
      g = gap();
    const credit = f.actionCandidates.find(
      (c) => c.actionType === "gain_credit",
    )!;
    g.fundingGap = 3;
    g.fundingActionIds = [credit.actionId];
    g.installActionIds = [];
    credit.economyProjection = { ...credit.economyProjection!, reliability };
    const r = auditMaterialization(
      createRunnerCoverageModule(rolesForDeckDoctrineCard),
      runnerAuditContext(f, { coverageGaps: [g] }),
    );
    expect(
      r.materialized.candidates.map((entry) => entry.candidate.actionId),
    ).toEqual(reliability === "guaranteed" ? [credit.actionId] : []);
  },
);

// Synthetic decision-local position with actual native offers; the historical
// V399 capture is retained separately, and never replayed as a new game here.
it("classifies only bound memory preparation while the same-turn route must fund first", () => {
  const runnerDeck = {
    ...ORIGINALSET_DEFAULT_DECKS.runner,
    cards: [
      { id: 146, quantity: 2 },
      { id: 236, quantity: 1 },
      { id: 255, quantity: 1 },
      { id: 266, quantity: 1 },
      { id: 356, quantity: 1 },
      { id: 357, quantity: 1 },
      { id: 595, quantity: 12 },
    ],
  };
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "native-memory-preparation-funding",
      runnerDeck,
      corpDeck: ORIGINALSET_DEFAULT_DECKS.corp,
    }),
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(15)
    .withRunnerClicks(3)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(356)
    .withRunnerCardInGrip(357);
  for (const id of [146, 236, 255, 266]) installRunnerProgramForTest(state, id);
  const target = moveRunnerCardCopyToGrip(state, 146);
  const frame = (s: typeof state) => {
    const input = buildAiDecisionInput(s, "runner", {
      ownDeckSnapshot: {
        side: "runner",
        deckSnapshotId: "native-memory-preparation-funding",
        cards: runnerDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    });
    const actionCandidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: s.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    return { state: s, input, actionCandidates };
  };
  const f = frame(state);
  const chip = f.actionCandidates.find(
    (c) =>
      c.sourceDefinitionId === 356 && c.semanticActionType === "install.card",
  )!;
  const otherChip = f.actionCandidates.find(
    (c) =>
      c.sourceDefinitionId === 357 && c.semanticActionType === "install.card",
  )!;
  const breaker = f.input.legalActions.find(
    (a) =>
      a.source === target &&
      a.type === "install_card" &&
      a.payload?.runnerProgramTrashBeforeInstall === true,
  )!;
  const credit = f.input.legalActions.find((a) => a.type === "gain_credit")!;
  const run = f.input.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  )!;
  expect(chip && otherChip && breaker && credit && run).toBeTruthy();
  expect(f.input.playerView.own.memoryUsed).toBe(4);
  expect(f.input.playerView.own.memoryLimit).toBe(4);
  const g: RunnerCoverageGapSignal = {
    ...gap(),
    gapId: "funded-decoder",
    requiredRole: "breaker_code_gate",
    handAnswerDefinitionId: 146,
    answerInstallCost: 10,
    installActionIds: [breaker.actionId],
    memorySupportActionIds: [chip.actionId],
    preparationActionIds: [chip.actionId],
    fundingGap: 1,
    fundingActionIds: [credit.actionId],
    sameTurnRunConversion: {
      targetRunActionId: run.actionId,
      requiredCredits: 16,
      requiredClicksAfterFunding: 2,
      projectedKnownPathCost: 6,
      postRunCreditFloor: 0,
      installProjection: "current_legal_action",
    },
  };
  const reason =
    "runner_coverage_memory_preparation_waits_for_bound_same_turn_funding";
  function classify(
    current: ReturnType<typeof frame>,
    gaps: RunnerCoverageGapSignal[],
    developments: {
      assignedDomainPlanIds: string[];
      actionIds: string[];
    }[] = [],
  ) {
    const domain = {
      coverageGaps: gaps,
      developments,
      centralPressure: [],
      remoteContests: [],
    };
    const result: PlanActionDisposition[] = [];
    const d = runnerCoverageInstallDeferrals(
      current.input,
      current.actionCandidates,
      domain,
      result,
      "runner:audit",
    );
    const add = (
      actionId: string,
      ownerModuleId: PlanActionDisposition["ownerModuleId"],
      evidenceCode: string,
    ) => {
      result.push({
        actionId,
        ownerModuleId,
        evidenceCode,
        disposition: "explicitly_nonproductive",
      });
    };
    for (const c of current.actionCandidates)
      applyRunnerCoverageCandidateDisposition(
        {
          input: current.input,
          candidate: c,
          domain,
          coverageOwnedActionIds: runnerCoverageOwnedActionIds(
            current.input,
            current.actionCandidates,
            gaps,
          ),
          deferrals: d,
        },
        add,
        add,
      );
    return result;
  }
  expect(classify(f, [g])).toContainEqual({
    actionId: chip.actionId,
    ownerModuleId: "runner.rig_and_coverage",
    disposition: "explicitly_nonproductive",
    evidenceCode: reason,
  });
  expect(classify(f, [g]).some((d) => d.actionId === otherChip.actionId)).toBe(
    false,
  );
  const staleOffer = structuredClone(f);
  staleOffer.input.legalActions.find((a) => a.actionId === chip.actionId)!
    .expiresAtStateVersion--;
  expect(
    classify(staleOffer, [g]).some(
      (d) => d.actionId === chip.actionId && d.evidenceCode === reason,
    ),
  ).toBe(false);
  const uncertainFunding = structuredClone(f);
  uncertainFunding.actionCandidates.find(
    (c) => c.actionId === credit.actionId,
  )!.economyProjection!.reliability = "conditional";
  expect(
    classify(uncertainFunding, [g]).some(
      (d) => d.actionId === chip.actionId && d.evidenceCode === reason,
    ),
  ).toBe(false);
  const funding = auditMaterialization(
    createRunnerCoverageModule(rolesForDeckDoctrineCard),
    runnerAuditContext(f, { coverageGaps: [g] }),
  );
  expect(funding.instance.phase).toBe("fund_answer");
  expect(
    funding.materialized.candidates.map((c) => c.candidate.actionId),
  ).toEqual([credit.actionId]);
  // One different current coverage owner or independent Development may
  // still need this exact memory action immediately; no blanket deferral.
  const { sameTurnRunConversion: _conversion, ...unfundedRoute } = g;
  const independent = {
    ...unfundedRoute,
    gapId: "another-coverage",
    fundingGap: 0,
  };
  expect(
    classify(f, [g, independent]).some(
      (d) => d.actionId === chip.actionId && d.evidenceCode === reason,
    ),
  ).toBe(false);
  expect(
    classify(
      f,
      [g],
      [{ assignedDomainPlanIds: [], actionIds: [chip.actionId] }],
    ).some((d) => d.actionId === chip.actionId && d.evidenceCode === reason),
  ).toBe(false);
  expect(
    classify(f, [{ ...g, preparationActionIds: [] }]).some(
      (d) => d.actionId === chip.actionId && d.evidenceCode === reason,
    ),
  ).toBe(false);
  // Apply the native funding action once, then rederive the actual offers.
  const fundedState = applyNativeAuditAction(f.state, credit);
  const funded = frame(fundedState);
  const currentChip = funded.actionCandidates.find(
    (c) =>
      c.sourceCardInstanceId === chip.sourceCardInstanceId &&
      c.semanticActionType === "install.card",
  )!;
  const solved = {
    ...g,
    fundingGap: 0,
    memorySupportActionIds: [currentChip.actionId],
    preparationActionIds: [currentChip.actionId],
  };
  expect(
    classify(funded, [solved]).some(
      (d) => d.actionId === currentChip.actionId && d.evidenceCode === reason,
    ),
  ).toBe(false);
  // A positive but stale funding gap cannot suppress a currently paid route.
  expect(
    classify(funded, [{ ...solved, fundingGap: 1 }]).some(
      (d) => d.actionId === currentChip.actionId && d.evidenceCode === reason,
    ),
  ).toBe(false);

  const preparation = auditMaterialization(
    createRunnerCoverageModule(rolesForDeckDoctrineCard),
    runnerAuditContext(funded, { coverageGaps: [solved] }),
  );
  expect(preparation.instance.phase).toBe("prepare_coverage");
  expect(
    preparation.materialized.candidates.map((c) => c.candidate.actionId),
  ).toContain(currentChip.actionId);
});
