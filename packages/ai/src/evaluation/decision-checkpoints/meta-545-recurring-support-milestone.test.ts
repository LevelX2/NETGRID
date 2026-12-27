import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import type { AiDecisionInput } from "@netgrid/shared";
import { aiLiveRuntimeDependencies } from "../../ai-runtime-public-entrypoints";
import { createAiLiveRuntimeComposition } from "../../runtime/ai-live-runtime-composition";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { buildRunnerRigDemandProjectionForCoverage } from "../../runtime/runner-rig-demand-adapter";
import { evaluateRunnerHandDevelopment } from "../../runner/hand-development/hand-development-evaluation";
import {
  cumulativeNeedLevel,
  persistentFunctionalProfileForCard,
  signalsForCard,
} from "../../runner/hand-development/runner-persistent-install-evaluation";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);
type HandParams = Parameters<typeof evaluateRunnerHandDevelopment>[0];
type Decision = ReturnType<
  ReturnType<typeof createAiLiveRuntimeComposition>["chooseAiAction"]
>;
const supportId = "c1qy";
function fixture(name: string) {
  const f = currentStoredAiInputs(
    JSON.parse(
      readFileSync(
        new URL("./fixtures/meta-ten-repairs/" + name, import.meta.url),
        "utf8",
      ),
    ),
  );
  expect(Object.values(f.validation)).toEqual(Array(9).fill(true));
  return f;
}
function recordingRuntime() {
  const records: {
    params: HandParams;
    evaluations: ReturnType<typeof evaluateRunnerHandDevelopment>;
  }[] = [];
  const runtime = createAiLiveRuntimeComposition({
    ...aiLiveRuntimeDependencies,
    evaluateRunnerHandDevelopment: (params) => {
      const evaluations =
        aiLiveRuntimeDependencies.evaluateRunnerHandDevelopment(params);
      records.push({ params, evaluations });
      return evaluations;
    },
  });
  return { runtime, records };
}
function expectBoundRoute(input: AiDecisionInput, result: Decision) {
  expect(result.fallbackUsed).toBe(false);
  expect(result.timeoutUsed).toBe(false);
  const pf = result.decisionDebug!.planFirstDecision!;
  expect(pf.route).toMatchObject({
    actionId: result.actionId,
    stateVersion: input.playerView.stateVersion,
    planInstanceId: pf.selectedStep!.planInstanceId,
    stepId: pf.selectedStep!.stepId,
  });
  expect(
    input.legalActions.find((a) => a.actionId === result.actionId)!
      .expiresAtStateVersion,
  ).toBe(input.playerView.stateVersion);
  return pf;
}
// Constructed credit-boundary cases retain the native costs, source and hints;
// they are not claimed to be historical checkpoint replays.
function supportAtCredits(credits: number) {
  const input = fixture("545-r2-g16-d325.json").input;
  input.playerView.own.credits = credits;
  const projection = buildRunnerRigDemandProjectionForCoverage({
    input,
    strategicIntent: input.ownRunnerStrategicIntent,
    deckCapabilities: input.ownDeckCapabilities,
    coverageGaps: [],
    rolesForDefinitionId: rolesForDeckDoctrineCard,
  });
  const params: HandParams = {
    input,
    strategicIntent: input.ownRunnerStrategicIntent,
    deckCapabilities: input.ownDeckCapabilities,
    rigDemandProjection: projection,
  };
  const evaluation = evaluateRunnerHandDevelopment(params).find(
    (e) => e.cardInstanceId === supportId,
  )!;
  return { input, params, projection, evaluation };
}

describe("admitted recurring support milestone", () => {
  it("keeps exact memory preparation available alongside the native HQ run", () => {
    const first = fixture("545-r2-g16-d324.json");
    const before = JSON.stringify(first.input);
    const { runtime } = recordingRuntime();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      first.input,
      first.input.ownDeckSnapshot.deckSnapshotId,
      first.runtime,
    );
    const setup = runtime.chooseAiAction(first.input);
    expect(setup.actionId).toBe(currentOffer(first.input, "start_run", "hq").actionId);
    expectBoundRoute(first.input, setup);
    expect(setup.decisionDebug?.actionAlternatives).toContainEqual(
      expect.objectContaining({
        actionId: "rc.c27l.c27l",
        whyNot: expect.arrayContaining([
          expect.toBeOneOf(
            setup.decisionDebug?.planFirstDecision?.portfolio
              .filter((instance) => instance.dedupeKey.includes("card:c27l"))
              .map((instance) => `candidate_plan:${instance.instanceId}:ready`) ?? [],
          ),
        ]),
      }),
    );
    expect(JSON.stringify(first.input)).toBe(before);
  });

  it("retains the actual native matchpoint hold instead of buying another recurring pool", () => {
    const f = fixture("545-r1-g23-d268.json");
    const before = JSON.stringify(f.input);
    const { runtime, records } = recordingRuntime();
    expect(f.input.playerView.own.agendaPoints).toBe(6);
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      f.input,
      f.input.ownDeckSnapshot.deckSnapshotId,
      f.runtime,
    );
    const result = runtime.chooseAiAction(f.input);
    expectBoundRoute(f.input, result);
    const boundInput: AiDecisionInput = f.input;
    const recurringSources = boundInput.playerView.own.gripOrHq
      .filter((card) => card.definitionId === 283)
      .map((card) => card.instanceId);
    const recurringOffers = boundInput.legalActions
      .filter((action) => action.type === "install_card" && recurringSources.includes(action.source))
      .map((action) => action.actionId);
    expect(recurringOffers.length).toBeGreaterThan(0);
    expect(recurringOffers).not.toContain(result.actionId);
    const observed = records
      .filter((r) => r.params.rigDemandProjection)
      .at(-1)!
      .evaluations.find(
        (e) => e.definitionId === 283,
      )!;
    expect(observed.rigDemandBinding?.boundDemandIds).toEqual([]);
    expect(JSON.stringify(f.input)).toBe(before);
  });

  it.each([5, 6, 7, 8])(
    "checks preparation and current reserve at %i credits",
    (credits) => {
      const { input, evaluation, projection } = supportAtCredits(credits);
      const card = input.playerView.own.gripOrHq.find(
        (c: { instanceId: string }) => c.instanceId === supportId,
      )!;
      expect(card.installCost).toBe(4);
      expect(
        projection.roleDemands.some(
          (d) =>
            d.capabilityId === "strategic_support:recurring_breaker_credits",
        ),
      ).toBe(credits >= 6);
      if (credits >= 6) {
        expect(evaluation).toMatchObject({
          currentNeed: "useful_now",
          deferReason: credits >= 8 ? "none" : "stronger_override",
          persistentInstallEvaluation: { duplicateRole: "useful_backup" },
        });
      } else {
        expect(evaluation.deferReason).not.toBe("none");
        expect(evaluation.currentNeed).toBe("none");
      }
    },
  );

  it("does not borrow the admitted purpose from a different provider instance", () => {
    const { input, params, projection } = supportAtCredits(10);
    const card = input.playerView.own.gripOrHq.find(
      (c: { instanceId: string }) => c.instanceId === supportId,
    )!;
    const mismatched = {
      ...projection,
      roleDemands: projection.roleDemands.map((demand) => ({
        ...demand,
        providers: demand.providers.map((provider) => ({
          ...provider,
          cardInstanceId: input.playerView.own.rig[0].instanceId,
        })),
      })),
    };
    const profile = persistentFunctionalProfileForCard(
      card,
      signalsForCard(card, []).text,
    );
    expect(
      cumulativeNeedLevel(
        { ...params, rigDemandProjection: mismatched },
        profile,
      ),
    ).toBe("low");
  });
});
