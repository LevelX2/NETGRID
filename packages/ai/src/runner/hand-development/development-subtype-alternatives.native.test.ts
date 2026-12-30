import { afterEach, expect, it } from "vitest";
import { createGameAfterSetup, getLegalActions } from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInputDto } from "../../input-dto";
import { bindTurnPlanChoices } from "../../plans/turn-planning-contracts";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import {
  applyNativeAuditAction,
  nativeRunnerAuditInput,
} from "../../test-fixtures/runner-plan-audit.test-support";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

const runnerDeck = {
  ...ORIGINALSET_DEFAULT_DECKS.runner,
  cards: [233, 287, 266, 150, 257, 274, 228, 235, 356, 357, 595].map((id) => ({
    id,
    quantity: id === 595 ? 9 : 1,
  })),
};

const roles = [
  { ice: 491, covered: "wall" },
  { ice: 478, covered: "code_gate" },
  { ice: 435, covered: "sentry" },
];

function position(ice: number) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "runner-rig",
      runnerDeck,
      corpDeck: {
        ...ORIGINALSET_DEFAULT_DECKS.corp,
        cards: [
          ...ORIGINALSET_DEFAULT_DECKS.corp.cards.filter(
            (c) => ![491, 478, 435].includes(c.id),
          ),
          ...[491, 478, 435].map((id) => ({ id, quantity: 1 })),
        ],
      },
    }),
  );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerClicks(3)
    .withRunnerCredits(15)
    .withRezzedCorpIceOnServer("hq", ice);

  return { state, builder };
}

function decisionInput(state: ReturnType<typeof position>["state"]) {
  const raw = nativeRunnerAuditInput(state, runnerDeck);
  return { ...raw, ...buildAiDecisionInputDto(raw) };
}

it.each(roles)(
  "assigns only the $covered install to Coverage and keeps the two other offers under Development in either order",
  ({ ice, covered }) => {
    const { state, builder } = position(ice);
    for (const id of [233, 266, 150, 257, 356])
      builder.withRunnerCardInGrip(id);
    const input = decisionInput(state);
    const offers = input.legalActions.filter(
      (a) => a.type === "install_card" && a.payload?.selectedSubtype,
    );
    expect(offers.map((a) => a.payload?.selectedSubtype).sort()).toEqual([
      "code_gate",
      "sentry",
      "wall",
    ]);
    expect(new Set(offers.map((a) => a.source)).size).toBe(1);
    function compare(current: typeof input) {
      const decision = chooseAiAction(current);
      const planner = decision.decisionDebug!.planFirstDecision!.turnPlanning!;
      const heads = planner.heads.filter((h) =>
        offers.some((o) => o.actionId === h.actionId),
      );
      expect(new Set(heads.map((h) => h.invocationKey)).size).toBe(3);
      expect(new Set(heads.map((h) => h.candidateId)).size).toBe(3);
      for (const offer of offers) {
        if (offer.payload?.selectedSubtype !== covered) {
          expect(
            planner.consideredLines?.some(
              (line) => line.firstActionId === offer.actionId,
            ),
          ).toBe(true);
        }
        expect(
          heads
            .filter((h) => h.actionId === offer.actionId)
            .map((h) => h.moduleId),
        ).toEqual([
          offer.payload?.selectedSubtype === covered
            ? "runner.rig_and_coverage"
            : "runner.develop_board_and_hand",
        ]);
      }
      return decision.actionId;
    }
    const selected = compare(input);
    releaseAiMatchRuntime(state.matchId);
    const reversed = structuredClone(input);
    reversed.legalActions = [...input.legalActions].reverse();
    reversed.playerView.legalActions = [
      ...input.playerView.legalActions,
    ].reverse();
    expect(compare(reversed)).toBe(selected);
  },
);

it.each(roles)(
  "compares all three installs as distinct lines and selects the answer to $covered",
  ({ ice, covered }) => {
    const { state, builder } = position(ice);
    builder.withRunnerCardInGrip(150);
    const input = decisionInput(state);
    const decision = chooseAiAction(input);
    const plan = decision.decisionDebug!.planFirstDecision!;
    const planner = plan.turnPlanning!;
    const offers = input.legalActions.filter(
      (a) => a.type === "install_card" && a.payload?.selectedSubtype,
    );
    const source = state.runner.grip.find(
      (id) => state.cardInstances[id]?.definitionId === 150,
    );
    expect(
      offers
        .map((offer) => [offer.source, offer.payload?.selectedSubtype])
        .sort(),
    ).toEqual(
      ["code_gate", "sentry", "wall"].map((subtype) => [source, subtype]),
    );
    for (const offer of offers) {
      const head = planner.heads.find((h) => h.actionId === offer.actionId)!;
      expect(
        planner.consideredLines?.some(
          (line) =>
            line.firstActionId === offer.actionId &&
            line.rootPlanInstanceId === head.rootPlanInstanceId &&
            line.steps[0]?.candidateId === head.candidateId,
        ),
      ).toBe(true);
    }
    const chosen = offers.find((a) => a.actionId === decision.actionId)!;
    expect(chosen.payload?.selectedSubtype).toBe(covered);
    expect(plan.selectedPlan?.moduleId).toBe("runner.rig_and_coverage");
    expect(plan.route).toMatchObject({
      planInstanceId: plan.leafExecutorInstanceId,
      stepId: plan.selectedStep.stepId,
      actionId: chosen.actionId,
      stateVersion: state.stateVersion,
    });
    const after = applyNativeAuditAction(
      state,
      chosen,
      decision.selectedChoices,
    );
    expect(after.cardInstances[chosen.source]?.selectedSubtype).toBe(covered);
    expect(
      after.runner.rig.programs.filter((id) => id === chosen.source),
    ).toHaveLength(1);
    expect(after.runner.grip).not.toContain(chosen.source);
    expect(after.eventLog.at(-1)?.privatePayload?.runner).toMatchObject({
      actorReferences: {
        source: chosen.source,
        executionParameters: { selectedSubtype: covered },
      },
    });
    expect(after.runner).toMatchObject({ credits: 5, clicks: 2 });
  },
);

it("retains subtype and payment independently through both projections and the paid install", () => {
  const { state, builder } = position(491);
  builder
    .withRunnerCredits(23)
    .withRunnerCardInGrip(150)
    .withRunnerCardInGrip(287);
  const grant = getLegalActions(state, "runner").find(
    (a) =>
      a.type === "install_card" &&
      state.cardInstances[a.source]?.definitionId === 287,
  )!;
  const funded = applyNativeAuditAction(state, grant);
  const input = decisionInput(funded);
  for (const actions of [input.legalActions, input.playerView.legalActions]) {
    const offers = actions.filter(
      (a) => a.type === "install_card" && a.payload?.selectedSubtype,
    );
    expect(offers).toHaveLength(18);
    const bindings = new Set<string>();
    for (const a of offers) {
      expect(a.executionParameters?.selectedSubtype).toBe(
        a.payload?.selectedSubtype,
      );
      bindings.add(JSON.stringify(bindTurnPlanChoices(a, undefined)));
    }
    // Three subtypes, three payment amounts, with and without program replacement.
    expect(bindings.size).toBe(18);
  }
  const decision = chooseAiAction(input);
  const plan = decision.decisionDebug!.planFirstDecision!;
  const chosen = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(chosen.payload).toMatchObject({
    selectedSubtype: "wall",
    runnerInstallPaymentSourceIds: grant.source,
    runnerInstallPaymentSourceAmounts: "2",
  });
  const heads = plan.turnPlanning!.heads.filter((h) =>
    input.legalActions.some(
      (a) => a.actionId === h.actionId && a.source === chosen.source,
    ),
  );
  expect(heads).toHaveLength(9);
  expect(new Set(heads.map((h) => h.candidateId)).size).toBe(9);
  expect(new Set(heads.map((h) => h.invocationKey)).size).toBe(9);
  const installed = applyNativeAuditAction(
    funded,
    chosen,
    decision.selectedChoices,
  );
  expect(installed.runner.credits).toBe(funded.runner.credits - 8);
  expect(installed.cardInstances[grant.source]?.counters?.bit ?? 0).toBe(0);
  expect(installed.cardInstances[chosen.source]?.selectedSubtype).toBe("wall");
});

it("keeps the selected subtype across a mandatory program replacement and charges once on completion", () => {
  const { state, builder } = position(491);
  builder
    .withRunnerCardInGrip(150)
    .withRunnerProgramInstalled(228)
    .withRunnerProgramInstalled(235);
  state.runner.memoryLimit = 2;
  state.runner.memoryUsed = 2;
  const input = decisionInput(state);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.payload).toMatchObject({
    runnerProgramTrashBeforeInstall: true,
    selectedSubtype: "wall",
  });
  expect(action.executionParameters?.selectedSubtype).toBe("wall");
  const pending = applyNativeAuditAction(
    state,
    action,
    decision.selectedChoices,
  );
  expect(pending.runner).toMatchObject({ credits: 15, clicks: 3 });
  expect(pending.pendingChoice?.source).toContain(
    "runner_program_trash_before_install",
  );
  const next = decisionInput(pending);
  const resolve = chooseAiAction(next);
  const root = decision.decisionDebug!.planFirstDecision!.rootPlanInstanceId;
  expect(resolve.decisionDebug!.planFirstDecision!.rootPlanInstanceId).toBe(
    root,
  );
  const choice = next.legalActions.find(
    (a) => a.actionId === resolve.actionId,
  )!;
  expect(choice.type).toBe("resolve_choice");
  const installed = applyNativeAuditAction(
    pending,
    choice,
    resolve.selectedChoices,
  );
  expect(installed.pendingChoice).toBeUndefined();
  expect(installed.runner).toMatchObject({ credits: 5, clicks: 2 });
  expect(
    installed.runner.rig.programs.filter((id) => id === action.source),
  ).toHaveLength(1);
  expect(installed.cardInstances[action.source]?.selectedSubtype).toBe("wall");
});
