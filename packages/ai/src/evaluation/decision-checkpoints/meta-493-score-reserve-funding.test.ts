import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { withCorpSameTurnScoreDefenseReserve } from "../../corp/score/score-reserve-restoration";
import { corpFundedCentralProtectionReserve } from "../../corp/defense/corp-server-protection-reserve";
import {
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);
function checkpoint(runnerCredits = 0) {
  const cp = readCompactReplay(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-493-r6-g8-d86.json",
      import.meta.url,
    ),
  );
  // Synthetic reserve contrast: with the native two credits plus three
  // preparation clicks the Runner can now pay In the Face. Zero current
  // credits leaves that exact five-credit protection route meaningful.
  cp.input.playerView.opponent.credits = runnerCredits;
  return cp;
}
function advanceCoup({ input }: ReturnType<typeof checkpoint>) {
  const agenda = input.playerView.servers.find((server) => server.id === "r1")!
    .root.filter((card) => card.definitionId === 405);
  expect(agenda).toHaveLength(1);
  const advance = currentOffer({
    ...input,
    legalActions: input.legalActions.filter((action) => action.source === agenda[0]!.instanceId),
  }, "advance_card");
  expect(advance.costs).toEqual([{ clicks: 1, credits: 1 }]);
  return advance;
}

function decide(cp: ReturnType<typeof checkpoint>) {
  restoreAiRuntimeCheckpoint(
    cp.input,
    cp.input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const before = JSON.stringify([cp.input.playerView, cp.input.legalActions]);
  const result = chooseAiAction(cp.input);
  expect(result.fallbackUsed).toBe(false);
  expect(
    cp.input.legalActions.some(
      (a) =>
        a.actionId === result.actionId &&
        a.expiresAtStateVersion === cp.input.playerView.stateVersion,
    ),
  ).toBe(true);
  expect(JSON.stringify([cp.input.playerView, cp.input.legalActions])).toBe(
    before,
  );
  return result;
}
it("does not reserve an unaffordable central route after the native Runner preparation pays HQ", () => {
  const cp = checkpoint(2);
  expect(corpFundedCentralProtectionReserve(cp.input)).toBe(0);
  expect(decide(cp).actionId).toBe(
    advanceCoup(cp).actionId,
  );
});
it("funds the installed same-turn score and funded central reserve jointly under the same Score parent", () => {
  const cp = checkpoint();
  expect(cp.input.playerView.own).toMatchObject({ credits: 6, clicks: 3 });
  const r = decide(cp);
  expect(r.actionId).toBe(currentOffer(cp.input, "gain_credit").actionId);
  const p = r.decisionDebug!.planFirstDecision!;
  expect(p.selectedPlan?.moduleId).toBe("corp.economy");
  expect(
    p?.portfolio.find(
      (instance) => instance.instanceId === p.rootPlanInstanceId,
    ),
  ).toMatchObject({
    moduleId: "corp.score_agenda",
    dedupeKey: expect.stringContaining(`agenda:${advanceCoup(cp).source}:r1`),
  });
  expect(p.selectedStep?.planInstanceId).toBe(p.leafExecutorInstanceId);
});
it("keeps the current advance when the entire score already leaves the funded reserve", () => {
  const cp = checkpoint();
  cp.input.playerView.own.credits = 7;
  const r = decide(cp);
  expect(r.actionId).toBe(
    advanceCoup(cp).actionId,
  );
  expect(r.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId).toBe(
    "corp.score_agenda",
  );
});
it("does not promise joint funding when there is no spare current click", () => {
  const cp = checkpoint();
  cp.input.playerView.own.clicks = 2;
  decide(cp);
  const score = residentPlanPortfolioSnapshot(cp.input)!.instances.find(
    (p) =>
      p.moduleId === "corp.score_agenda" &&
      (p.moduleState as { signal: CorpScoreProjectSignal }).signal
        .agendaDefinitionId === 405,
  )!;
  expect(
    (score.moduleState as { signal: CorpScoreProjectSignal }).signal,
  ).toMatchObject({
    feasible: false,
    routeAssessment: "corp_same_turn_score_consumes_funded_defense_reserve",
  });
});
it("keeps the terminal own score ahead of the joint reserve funding", () => {
  const cp = checkpoint();
  cp.input.playerView.own.agendaPoints = 5;
  const r = decide(cp);
  expect(r.actionId).toBe(
    advanceCoup(cp).actionId,
  );
  expect(r.decisionDebug!.planFirstDecision!.priority?.effectiveClass).toBe(
    "P1",
  );
});
it.each(["missing", "stale", "zero_click"] as const)(
  "does not certify a %s basic-credit prefix",
  (variant) => {
    const cp = checkpoint();
    const basic = currentOffer(cp.input, "gain_credit");
    if (variant === "missing")
      cp.input.legalActions = cp.input.legalActions.filter(
        (a) => a.actionId !== basic.actionId,
      );
    else {
      if (variant === "stale") basic.expiresAtStateVersion--;
      else basic.costs = [{ clicks: 0 }];
    }
    const signal: CorpScoreProjectSignal = {
      projectId: `agenda:${advanceCoup(cp).source}:r1`,
      agendaDefinitionId: 405,
      agendaInstanceId: advanceCoup(cp).source,
      agendaPoints: 2,
      serverId: "r1",
      phase: "advance_agenda",
      feasible: true,
      terminalScore: false,
      sameTurnCloseout: true,
      sameTurnConversionProof: "engine_quoted_path",
      sameTurnConversionResourceCost: {
        stateVersion: cp.input.playerView.stateVersion,
        credits: 2,
        clicks: 2,
      },
      evidenceCode: "native_installed_coup_cost",
    };
    expect(withCorpSameTurnScoreDefenseReserve(cp.input, signal)).toMatchObject(
      {
        feasible: false,
        routeAssessment: "corp_same_turn_score_consumes_funded_defense_reserve",
      },
    );
  },
);
