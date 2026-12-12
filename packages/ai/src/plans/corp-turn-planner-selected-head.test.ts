import { planInstanceIdForProposal } from "./plan-instance";
import type { CorpPlanDomain } from "./corp-tactical-plan-contracts";
import { afterEach, describe, expect, it } from "vitest";
import { agendaRiskFixture } from "../corp/score/agenda-risk.native.test-support";
import { residentPlanPortfolioSnapshot, resetResidentPlanPortfolioMemory } from "./resident-plan-portfolio-memory";
import {
  corpPlanProgressRoots,
  corpDefensePlanningLineMatchesRoute,
  corpPlanningHeadContinuationScope,
  corpPlanningHeadPriorityCoverage,
  specializedPlanningLineMatchesRoute,
} from "./corp-turn-planner-shadow";
import type { CorpAgendaTurnPlanningSlice } from "../corp/score/corp-agenda-turn-planning";

import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";
import { planningHeadMatchesCommittedPhaseRoot } from "./corp-turn-planner-cutover";

afterEach(resetResidentPlanPortfolioMemory);

function scorePlanId(projectId: string) {
  return planInstanceIdForProposal({
    moduleId: "corp.score_agenda",
    dedupeKey: projectId,
  });
}

describe("Corp TurnPlanner selected-head binding", () => {
  it("keeps a full-turn draw-saving purge ahead of other P2 heads", () => {
    const defenseHead = {
      rootPlanInstanceId: "defense",
      rootPlanModuleId: "corp.defend_servers",
      moduleId: "corp.defend_servers",
      executorPlanInstanceId: "defense",
      priorityClass: "P2",
    } as const;
    const purgeHead = {
      rootPlanInstanceId: "purge",
      rootPlanModuleId: "corp.respond_to_virus_pressure",
      moduleId: "corp.respond_to_virus_pressure",
      executorPlanInstanceId: "purge",
      priorityClass: "P2",
    } as const;

    expect(
      corpPlanningHeadPriorityCoverage({
        urgentPriorityClass: "P2",
        urgentExactScoreRootAvailable: false,
        head: purgeHead,
        ownsMandatoryDrawPurge: true,
      }),
    ).toMatchObject({
      requiredObligationIds: ["priority-band:P2", "corp-mandatory-draw-purge"],
      satisfiedObligationIds: ["priority-band:P2", "corp-mandatory-draw-purge"],
      violatedObligationIds: [],
    });
    expect(
      corpPlanningHeadPriorityCoverage({
        urgentPriorityClass: "P2",
        urgentExactScoreRootAvailable: false,
        head: defenseHead,
        ownsMandatoryDrawPurge: false,
      }),
    ).toMatchObject({
      satisfiedObligationIds: ["priority-band:P2"],
      violatedObligationIds: ["corp-mandatory-draw-purge"],
    });
    expect(
      corpPlanningHeadPriorityCoverage({
        urgentPriorityClass: "P1",
        urgentExactScoreRootAvailable: false,
        head: { ...defenseHead, priorityClass: "P1" },
        ownsMandatoryDrawPurge: false,
      }),
    ).toMatchObject({
      requiredObligationIds: ["priority-band:P1"],
      violatedObligationIds: [],
    });
  });

  it("uses a blocked score route's explicit replan witness before its stale self head", () => {
    const projectId = "agenda:project-babylon:r4";
    const planInstanceId = scorePlanId(projectId);
    const actionId = "cc.project-babylon.r4";
    const needId = "score-protection:project-babylon:r4";
    const roots = corpPlanProgressRoots({
      domain: {
        scoreProjects: [
          {
            projectId,
            feasible: false,
            evidenceCode: "corp_score_protection_funding_gap:r4:1",
            protectionNeed: { needId },
          },
        ],
        remoteProjects: [],
        defenseNeeds: [],
        economyNeeds: [],
        virusPressure: [],
        punishCampaigns: [],
        ambushes: [],
        handManagement: [],
      } as unknown as CorpPlanDomain,
      agendaSlices: [
        {
          projectId,
          slice: {
            selectedLineId: "install-project-babylon",
            selectionReason: "best_expected_value",
            campaignDisposition: "blocked_replan",
            lines: [
              {
                lineId: "install-project-babylon",
                family: "pure_rush",
                currentActionId: actionId,
              },
            ],
          } as CorpAgendaTurnPlanningSlice,
        },
      ],
      heads: [
        {
          rootPlanInstanceId: planInstanceId,
          executorPlanInstanceId: planInstanceId,
          moduleId: "corp.score_agenda",
          currentBinding: { actionId },
        } as unknown as TurnPlanningHeadCandidate,
      ],
      foregroundPlanInstanceId: planInstanceId,
    });

    expect(roots).toEqual([
      expect.objectContaining({
        moduleId: "corp.score_agenda",
        planInstanceId,
        blocked: true,
        blockerCode: "corp_score_protection_funding_gap:r4:1",
        requiredNeedId: needId,
        campaignDisposition: "blocked_replan",
        witness: {
          kind: "replan",
          reasonCode: "score_campaign_has_no_complete_current_line",
        },
      }),
    ]);
  });

  it.each([false, true])(
    "replans a score line without an executable provider even when project feasible=%s",
    (feasible) => {
      const projectId = "agenda:priority-requisition:new_remote";
      const planInstanceId = scorePlanId(projectId);
      const actionId = "cc.priority-requisition.new_remote";
      const needId = "score-protection:priority-requisition:new_remote";
      const roots = corpPlanProgressRoots({
        domain: {
          scoreProjects: [
            {
              projectId,
              feasible,
              evidenceCode: "corp_score_protection_required:new_remote",
              protectionNeed: { needId },
            },
          ],
          remoteProjects: [],
          defenseNeeds: [],
          economyNeeds: [],
          virusPressure: [],
          punishCampaigns: [],
          ambushes: [],
          handManagement: [],
        } as unknown as CorpPlanDomain,
        agendaSlices: [
          {
            projectId,
            slice: {
              selectedLineId: "install-priority-requisition",
              selectionReason: "best_expected_value",
              campaignDisposition: "continue",
              lines: [
                {
                  lineId: "install-priority-requisition",
                  family: "pure_rush",
                  currentActionId: actionId,
                },
              ],
            } as CorpAgendaTurnPlanningSlice,
          },
        ],
        heads: [],
        foregroundPlanInstanceId: planInstanceId,
      });

      expect(roots).toEqual([
        expect.objectContaining({
          moduleId: "corp.score_agenda",
          planInstanceId,
          blocked: true,
          blockerCode: "selected_line_without_executable_provider",
          requiredNeedId: needId,
          campaignDisposition: "blocked_replan",
          witness: {
            kind: "replan",
            reasonCode: "score_campaign_has_no_complete_current_line",
          },
        }),
      ]);
    },
  );

  it.each(["same_turn_closeout", "current_turn_budget"] as const)("keeps an urgent %s head inside its exact agenda root", (binding) => {
    const scoreRoot = scorePlanId("agenda:hostile-takeover:r1");
    const scoreHead = {
      rootPlanInstanceId: scoreRoot,
      rootPlanModuleId: "corp.score_agenda" as const,
      moduleId: "corp.score_agenda" as const,
      executorPlanInstanceId: scoreRoot,
      priorityClass: "P3" as const,
      scoreWindow: binding === "same_turn_closeout"
        ? "same_turn_closeout" as const : "after_runner_response" as const,
      ...(binding === "current_turn_budget" ? { ownsCurrentTurnScoreBudget: true as const } : {}),
      nextMilestoneId: "advance_score_agenda",
    };

    expect(corpPlanningHeadContinuationScope(scoreHead)).toBe("same_root");
    expect(
      corpPlanningHeadContinuationScope({
        ...scoreHead,
        priorityClass: "P4",
      }),
    ).toBeUndefined();
    const otherScoreHead = {
      ...scoreHead,
      executorPlanInstanceId: scorePlanId("agenda:hostile-takeover:r2"),
    };
    expect(corpPlanningHeadContinuationScope(otherScoreHead)).toBeUndefined();
    expect(corpPlanningHeadPriorityCoverage({
      urgentPriorityClass: "P3",
      urgentExactScoreRootAvailable: true,
      head: otherScoreHead,
    }).violatedObligationIds).toEqual(["urgent-exact-score-owner:P3"]);

    const exactCoverage = corpPlanningHeadPriorityCoverage({
      urgentPriorityClass: "P3",
      urgentExactScoreRootAvailable: true,
      head: scoreHead,
    });
    const siblingCoverage = corpPlanningHeadPriorityCoverage({
      urgentPriorityClass: "P3",
      urgentExactScoreRootAvailable: true,
      head: {
        ...scoreHead,
        moduleId: "corp.economy",
        executorPlanInstanceId: planInstanceIdForProposal({
          moduleId: "corp.economy",
          dedupeKey: "score-support:agenda:tycho:r1",
        }),
      },
    });

    expect(exactCoverage).toMatchObject({
      requiredObligationIds: [
        "priority-band:P3",
        "urgent-exact-score-owner:P3",
      ],
      satisfiedObligationIds: [
        "priority-band:P3",
        "urgent-exact-score-owner:P3",
      ],
      violatedObligationIds: [],
    });
    expect(siblingCoverage).toMatchObject({
      requiredObligationIds: [
        "priority-band:P3",
        "urgent-exact-score-owner:P3",
      ],
      satisfiedObligationIds: ["priority-band:P3"],
      violatedObligationIds: ["urgent-exact-score-owner:P3"],
    });
  });

  it("returns from an exact defense support leaf to its score root", () => {
    const scoreRoot = scorePlanId("agenda:agenda-1:r2");
    const protectionNeed = "score-protection:agenda-1:r2";
    const supportHead = {
      rootPlanInstanceId: scoreRoot,
      rootPlanModuleId: "corp.score_agenda" as const,
      moduleId: "corp.defend_servers" as const,
      executorPlanInstanceId: planInstanceIdForProposal({
        moduleId: "corp.defend_servers",
        dedupeKey: protectionNeed,
      }),
      executorParentPlanInstanceId: scoreRoot,
      executorParentNeedId: protectionNeed,
      priorityClass: "P4" as const,
      nextMilestoneId: "score_server_protected",
    };

    expect(corpPlanningHeadContinuationScope(supportHead)).toBe("same_root");
    expect(
      planningHeadMatchesCommittedPhaseRoot(supportHead, {
        planInstanceId: scorePlanId("agenda:agenda-1:r1"),
        moduleId: "corp.score_agenda",
        milestoneId: "score_server_protected",
        provenance: "admitted_support",
      }),
    ).toBe(false);
    expect(
      planningHeadMatchesCommittedPhaseRoot(supportHead, {
        planInstanceId: scoreRoot,
        moduleId: "corp.score_agenda",
        milestoneId: "score_server_protected",
        provenance: "admitted_support",
      }),
    ).toBe(true);
    expect(
      planningHeadMatchesCommittedPhaseRoot(supportHead, {
        planInstanceId: scoreRoot,
        moduleId: "corp.defend_servers",
        milestoneId: "score_server_protected",
        provenance: "admitted_support",
      }),
    ).toBe(false);
  });

  it("does not let a sibling specialized line suppress an exact funding provider that shares its action", () => {
    const provider = {
      moduleId: "corp.economy",
      dedupeKey: "defense-reserve:rd:ice-1",
    } as const;
    const shared = {
      routeActionId: "play-accounts",
      routeModuleId: provider.moduleId,
      routePlanInstanceId: planInstanceIdForProposal(provider),
      routeDedupeKey: provider.dedupeKey,
      lineActionId: "play-accounts",
      lineOwnerModuleId: "corp.economy" as const,
    };

    expect(
      specializedPlanningLineMatchesRoute({
        ...shared,
        linePlanInstanceId: planInstanceIdForProposal({
          ...provider,
          dedupeKey: "defense-reserve:r1:ice-1",
        }),
      }),
    ).toBe(false);
    expect(
      specializedPlanningLineMatchesRoute({
        ...shared,
        linePlanInstanceId: shared.routePlanInstanceId,
      }),
    ).toBe(true);
  });

  it("keeps the native module's selected current head bound through commitment and lease", () => {
    const game = agendaRiskFixture({ name: "selected-head-native-binding", credits: 20, handIceCount: 0 });
    game.installIce();
    const result = game.decide();
    const planning =
      result.decision?.decisionDebug?.planFirstDecision?.turnPlanning;
    const portfolio = residentPlanPortfolioSnapshot(result.input);

    expect(result.decision.fallbackUsed).toBe(false);
    const actionId = result.action.actionId;
    const root = result.trace.rootPlanInstanceId;
    const executor = result.trace.leafExecutorInstanceId;
    const owner = portfolio!.instances.find((p) => p.instanceId === root)!;
    expect(planInstanceIdForProposal(owner)).toBe(root);
    expect(result.trace.route).toMatchObject({
      planInstanceId: executor,
      actionId,
      stateVersion: result.input.playerView.stateVersion,
      stepId: result.trace.selectedStep!.stepId,
    });
    expect(planning).toMatchObject({
      mode: "cutover",
      shadowComparison: {
        liveActionId: actionId,
        shadowActionId: actionId,
        shadowRootPlanInstanceId: root,
        agreement: true,
      },
      commitment: {
        status: "active",
        rematerialization: {
          status: "executable",
          actionId,
        },
      },
    });
    expect(portfolio).toMatchObject({
      executorInstanceId: executor,
      turnPlanCommitment: {
        status: "active",
      },
      turnPlanExecutionLease: {
        currentBinding: {
          actionId,
        },
      },
    });
    expect(portfolio?.turnPlanCommitment?.commitmentId).toBeDefined();
    expect(portfolio?.turnPlanExecutionLease?.commitmentId).toBe(
      portfolio?.turnPlanCommitment?.commitmentId,
    );
    const cursor = portfolio?.turnPlanCommitment?.cursor;
    const committedNode = cursor
      ? portfolio?.turnPlanCommitment?.phases[cursor.phaseIndex]?.nodes[
          cursor.nodeIndex
        ]
      : undefined;
    expect(committedNode?.invocation.routeKey).toBeDefined();
    expect(portfolio?.turnPlanExecutionLease?.routeKey).toBe(
      committedNode?.invocation.routeKey,
    );
  });
});

describe("Corp defense provider authority", () => {
  const binding = {
    parentPlanInstanceId: scorePlanId("agenda:one:r1"),
    parentNeedId: "score-protection:one:r1",
  };
  const route = {
    instance: {
      parentInstanceId: binding.parentPlanInstanceId,
      parentNeedId: binding.parentNeedId,
    },
    step: { target: { kind: "server", id: "r1" } },
  } as never;
  it("keeps exact parent, need and server support and rejects unrelated projected siblings", () => {
    const line = { targetServerId: "r1", supportBinding: binding };
    expect(corpDefensePlanningLineMatchesRoute(line, route)).toBe(true);
    expect(
      corpDefensePlanningLineMatchesRoute(
        { ...line, targetServerId: "hq" },
        route,
      ),
    ).toBe(false);
    expect(
      corpDefensePlanningLineMatchesRoute(
        { targetServerId: line.targetServerId },
        route,
      ),
    ).toBe(false);
    expect(
      corpDefensePlanningLineMatchesRoute(
        {
          ...line,
          supportBinding: {
            ...binding,
            parentPlanInstanceId: "different-score-parent",
          },
        },
        route,
      ),
    ).toBe(false);
    expect(
      corpDefensePlanningLineMatchesRoute(
        {
          ...line,
          supportBinding: { ...binding, parentNeedId: "different-need" },
        },
        route,
      ),
    ).toBe(false);
  });
  it("keeps independent global defense and prevents bound lines from borrowing its authority", () => {
    const general = { instance: {}, step: {} } as never;
    expect(
      corpDefensePlanningLineMatchesRoute({ targetServerId: "hq" }, general),
    ).toBe(true);
    expect(
      corpDefensePlanningLineMatchesRoute(
        { targetServerId: "r1", supportBinding: binding },
        general,
      ),
    ).toBe(false);
  });
});
