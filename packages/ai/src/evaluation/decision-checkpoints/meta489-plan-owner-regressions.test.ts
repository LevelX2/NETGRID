import { withApproachedInstallations } from "../../test-fixtures/recorded-approach-window.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import type { AiDecisionInput } from "@netgrid/shared";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreResidentPlanPortfolioMemorySnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";

function checkpoint(name: "g10-d129" | "g27-d112") {
  const fixture = withApproachedInstallations(JSON.parse(
    readFileSync(
      new URL(`./fixtures/meta489-${name}.json`, import.meta.url),
      "utf8",
    ),
  ));
  assertReplayFacts(fixture.validation);
  const input = {
    ...fixture.input,
    ...buildAiDecisionInputDto(fixture.input),
  } as AiDecisionInput;
  // A historical in-flight window requires its captured lease. The ordinary
  // checkpoint restart API deliberately invalidates leases for new planning.
  restoreResidentPlanPortfolioMemorySnapshot(
    input,
    structuredClone(fixture.runtime.residentPlanPortfolio),
  );
  return input;
}

describe("meta489 native plan-owner regressions", () => {
  beforeEach(resetResidentPlanPortfolioMemory);

  it("keeps the exact scoring agenda and executes its cheaper current-turn route", () => {
    const input = checkpoint("g10-d129");
    const agenda = input.playerView.servers.find(s => s.id === "r1")!.root
      .find(c => c.definitionId === 408)!.instanceId;
    const parent = planInstanceIdForProposal({ moduleId: "corp.score_agenda", dedupeKey: `agenda:${agenda}:r1` });
    expect(
      corpSameTurnScoreConversionPaths(input).find(
        (path) => path.agendaCardId === agenda,
      ),
    ).toMatchObject({
      creditsRequired: 2,
      clicksRequired: 2,
      sameTurnGuaranteed: true,
    });
    const selected = chooseAiAction(input);
    expect(selected.actionId).toBe(input.legalActions.find(a => a.type === "advance_card" && a.source === agenda)!.actionId);
    expect(
      input.legalActions.find(
        (action) => action.actionId === selected.actionId,
      ),
    ).toMatchObject({
      side: "corp",
      type: "advance_card",
      expiresAtStateVersion: input.playerView.stateVersion,
      costs: [{ clicks: 1, credits: 1 }],
    });
    expect(selected.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: parent,
      leafExecutorInstanceId: parent,
      executionOrigin: {
        rootPlanInstanceId: parent,
        leafPlanInstanceId: parent,
        stateVersion: input.playerView.stateVersion,
      },
    });
  });

  it("retains the exact run parent through two root rezzes before exposing ICE", () => {
    const input = checkpoint("g27-d112");
    const selected = chooseAiAction(input);
    // The approach position is deliberately redacted (hhq.i0); retain the
    // exact historical actor-visible offer target, not a reconstructed hidden ID.
    const smarteye = input.playerView.own.rig!.find(c => c.definitionId === 277)!;
    const expose = input.legalActions.find(
      (action) => action.payload?.approachIceExposeDecision === "expose",
    );
    expect(selected.actionId).toBe(expose?.actionId);
    expect(selected.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: expectedPlanId("runner.pressure_central", "central:hq"),
      leafExecutorInstanceId:
        expectedPlanId("runner.expose_information", "ice:cgv"),
      executionOrigin: {
        rootPlanInstanceId: expectedPlanId("runner.pressure_central", "central:hq"),
        stateVersion: input.playerView.stateVersion,
      },
    });
    expect(expose).toMatchObject({
      side: "runner",
      expiresAtStateVersion: input.playerView.stateVersion,
      payload: {
        cardId: smarteye.instanceId,
        iceId: "cgv",
      },
    });
  });

  it.each(["gap", "actor", "server"] as const)(
    "rejects a root-rez continuation with the wrong %s",
    (defect) => {
      const input = checkpoint("g27-d112");
      const event = input.eventTail.find(
        (item) => item.stateVersionBefore === input.playerView.stateVersion - 2,
      )!;
      if (defect === "gap") event.stateVersionBefore = input.playerView.stateVersion - 3;
      if (defect === "actor") event.publicPayload.actor = "runner";
      if (defect === "server") event.publicPayload.serverId = "rd";
      expect(() => chooseAiAction(input)).toThrow(/window_origin_missing/);
    },
  );
});
