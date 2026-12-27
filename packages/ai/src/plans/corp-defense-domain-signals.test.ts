import { fixedSourceRezBranchFixture } from "../test-fixtures/fixed-source-rez-branch.test-support";
import type { VisibleCorpIcePostInstallFortRunQuote } from "@netgrid/shared";
import type { CorpCorePlanDomain } from "./corp-core-plan-contracts";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { describe, expect, it, vi } from "vitest";

import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

import {
  assessBestFundedCorpScoreProtection,
  projectCorpFundedIceInstallRoute,
  type KnownCorpFundedIceInstallRouteProjection,
  type KnownCorpFundedScoreProtectionAssessment,
} from "../runtime/corp-funded-score-protection";
import {
  corpGlobalDefenseInstallRouteAssessment,
  corpQualitativeIceStagingSignal,
  type CorpDefenseDomainSignalFacts,
} from "../corp/defense/corp-defense-domain-signals";
import { corpIceInstallHasCurrentCompleteRezQuote } from "../corp/defense/ice-install-facts";

vi.mock("../runtime/corp-funded-score-protection", async () => {
  const actual = await vi.importActual<
    typeof import("../runtime/corp-funded-score-protection")
  >("../runtime/corp-funded-score-protection");
  return {
    ...actual,
    assessBestFundedCorpScoreProtection: vi.fn(
      actual.assessBestFundedCorpScoreProtection,
    ),
    projectCorpFundedIceInstallRoute: vi.fn(
      actual.projectCorpFundedIceInstallRoute,
    ),
  };
});

describe("corp defense domain signals", () => {
  it("requires the exact current complete post-install rez quote", () => {
    const input = {
      playerView: { stateVersion: 12 },
    } as unknown as AiDecisionInput;
    const action = {
      payload: {
        postInstallRezQuoteComplete: true,
        postInstallRezQuoteCardId: "ice-1",
        postInstallRezQuoteTargetServerId: "hq",
        postInstallRezQuoteProjectedServerId: "hq",
        postInstallRezQuoteExpiresAtStateVersion: 12,
        postInstallRezQuoteFinalCredits: 4,
      },
    } as unknown as LegalAction;

    expect(
      corpIceInstallHasCurrentCompleteRezQuote(input, action, "ice-1", "hq"),
    ).toBe(true);
    expect(
      corpIceInstallHasCurrentCompleteRezQuote(
        input,
        {
          ...action,
          payload: { ...action.payload, postInstallRezQuoteProjectedServerId: "rd" },
        },
        "ice-1",
        "hq",
      ),
    ).toBe(false);
    expect(
      corpIceInstallHasCurrentCompleteRezQuote(
        {
          ...input,
          playerView: { ...input.playerView, stateVersion: 13 },
        },
        action,
        "ice-1",
        "hq",
      ),
    ).toBe(false);
  });

  it("keeps an unbound new remote outside global defense ownership", () => {
    const facts = unusedFacts();

    expect(
      corpGlobalDefenseInstallRouteAssessment(
        {} as AiDecisionInput,
        {} as ActionSemanticCandidate,
        "new_remote",
        undefined,
        facts,
      ),
    ).toEqual({
      knowledge: "known",
      disposition: "effect_missing",
      evidenceCode:
        "corp_global_defense_cannot_invent_an_unbound_new_remote_objective",
    });
    expect(facts.hasExactNonNegativeCostProfile).not.toHaveBeenCalled();
    expect(facts.archivesHasVisibleKnownAgenda).not.toHaveBeenCalled();
  });

  it("allows one exact parent-bound new-remote ICE route without opening generic ownership", () => {
    const { input, candidate, facts } = layeredRemoteFixture(0, 2, 4);
    input.playerView.opponent = { credits: 4, rig: [] } as never;
    const action = input.legalActions[0]!;
    const effectiveRunQuote = {
      iceInstanceId: "candidate-ice",
      iceDefinitionId: 449,
      effectiveStrength: 0,
      encounterStrength: 0,
      subroutines: [{ id: "sub-1", type: "end_the_run" as const }],
    };
    action.payload = {
      ...action.payload,
      cardId: "candidate-ice",
      serverId: "new_remote",
      postInstallRezQuoteTargetServerId: "new_remote",
      postInstallRezQuoteProjectedServerId: "r2",
      postInstallEffectiveRunQuoteJson: JSON.stringify(effectiveRunQuote),
      postInstallFortRunQuoteJson: JSON.stringify({
        schemaVersion: 1,
        context: "post_install_fort",
        actionId: action.actionId,
        cardId: "candidate-ice",
        iceDefinitionId: 449,
        targetServerId: "new_remote",
        projectedServerId: "r2",
        expiresAtStateVersion: input.playerView.stateVersion,
        iceOrder: ["candidate-ice"],
        complete: true,
        rezComposition: { status: "independent_fixed_branches" },
        ice: [
          {
            instanceId: "candidate-ice",
            definitionId: 449,
            known: true,
            type: "ice",
            owner: "corp",
            rezzed: false,
            strength: 0,
            subtypes: ["wall"],
            effectivePostRezRunQuote: {
              context: "installed_post_rez",
              cardId: "candidate-ice",
              iceDefinitionId: 449,
              targetServerId: "r2",
              projectedServerId: "r2",
              expiresAtStateVersion: input.playerView.stateVersion,
              complete: true,
              effectiveRunQuote,
            },
            effectiveRezCostQuote: {
              context: "installed",
              cardId: "candidate-ice",
              targetServerId: "r2",
              projectedServerId: "r2",
              expiresAtStateVersion: input.playerView.stateVersion,
              complete: true,
              costKind: "fixed",
              baseCredits: 2,
              finalCredits: 2,
              mandatoryAdditionalCosts: { agendaPoints: 0 },
            },
          },
        ],
      }),
    };

    action.payload.postInstallRezQuoteDomain = "single_source_rez";
    action.payload.postInstallRezQuoteCostKind = "fixed";
    action.payload.postInstallRezQuoteBaseCredits = 2;
    action.payload.postInstallRezQuoteMandatoryAgendaPointCost = 0;
    const fort = JSON.parse(
      action.payload.postInstallFortRunQuoteJson as string,
    ) as Extract<VisibleCorpIcePostInstallFortRunQuote, { complete: true }>;
    const {
      context: _context,
      complete: _complete,
      ice: _ice,
      rezComposition: _composition,
      ...binding
    } = fort;
    action.payload.postInstallSourceRezBranchesQuoteJson = JSON.stringify(
      fixedSourceRezBranchFixture({
        binding,
        installedIce: fort.ice,
        // This unit scene authors an invariant zero-strength Data Wall.
        afterSourceRezIce: fort.ice.map((card) => ({
          ...card,
          rezzed: true,
          effectiveRunQuote,
        })),
        availableCreditsAfterInstall: 3,
        sourceRezCredits: 2,
      }),
    );

    expect(
      corpQualitativeIceStagingSignal(
        input,
        candidate,
        "new_remote",
        undefined,
        facts,
        {
          kind: "remote",
          parentProjectId: "strategic-score-remote",
          parentNeedId: "remote-hardening:strategic-score-remote:0",
          targetRecoveryTurns: 2,
        },
      ),
    ).toMatchObject({
      kind: "generic",
      serverId: "new_remote",
      parentKind: "remote",
      parentProjectId: "strategic-score-remote",
      parentNeedId: "remote-hardening:strategic-score-remote:0",
    });
  });

  it("does not create qualitative staging outside an existing server", () => {
    const facts = unusedFacts();

    expect(
      corpQualitativeIceStagingSignal(
        {} as AiDecisionInput,
        {} as ActionSemanticCandidate,
        "new_remote",
        undefined,
        facts,
      ),
    ).toBeUndefined();
    expect(facts.hasExactNonNegativeCostProfile).not.toHaveBeenCalled();
  });

  it.each(["unknown_quote", "no_current_effect", "install_unfunded", "funding_horizon"] as const)(
    "reports %s at the staging decision without creating a service",
    (reason) => {
      const { input, candidate, facts } = layeredRemoteFixture(
        1, reason === "funding_horizon" ? 8 : 1, reason === "install_unfunded" ? 0 : 2,
      );
      const payload = input.legalActions[0]!.payload!;
      if (reason === "unknown_quote") payload.postInstallRezQuoteProjectedServerId = "r2";
      if (reason === "no_current_effect") {
        const quote = JSON.parse(String(payload.postInstallEffectiveRunQuoteJson));
        quote.subroutines = [];
        payload.postInstallEffectiveRunQuoteJson = JSON.stringify(quote);
      }
      const observe = vi.fn();
      expect(corpQualitativeIceStagingSignal(
        input, candidate, "r1", undefined, facts,
        { kind: "score", parentProjectId: "score-project-1" }, { observe },
      )).toBeUndefined();
      expect(observe).toHaveBeenCalledExactlyOnceWith({
        status: "declined", reason,
        ...(reason === "funding_horizon"
          ? { budget: { install: 1, remaining: 1, clicksLeft: 2, rez: 8, gap: 7 } }
          : {}),
      });
    },
  );

  it("admits a useful second or third unrezzed layer for a bound score remote", () => {
    const { input, candidate, facts } = layeredRemoteFixture(2, 1, 8);

    const signal = corpQualitativeIceStagingSignal(
      input,
      candidate,
      "r1",
      undefined,
      facts,
      { kind: "score", parentProjectId: "score-project-1" },
    );

    expect(signal).toMatchObject({
      kind: "generic",
      serverId: "r1",
      phase: "install_defense_support",
      sourceDefinitionIds: [449],
    });
    expect(signal?.evidenceCode).toContain(
      "corp_layered_remote_ice_staging:score:score-project-1",
    );
  });

  it("keeps an already funded central rez route ahead of an additional ICE install", () => {
    const { input, candidate, facts } = layeredRemoteFixture(1, 3, 1);
    input.playerView.side = "corp";
    input.playerView.own.agendaPoints = 0;
    input.playerView.own.gripOrHq.push({
      instanceId: "hq-agenda",
      definitionId: 408,
      known: true,
      type: "agenda",
      agendaPoints: 2,
    } as AiDecisionInput["playerView"]["own"]["gripOrHq"][number]);
    input.playerView.corpCentralAccessQuotes = (["hq", "rd"] as const).map((serverId) => ({
      serverId,
      stateVersion: input.playerView.stateVersion,
      complete: true,
      effectiveAccessCount: 1,
      isMultiaccess: false,
      sourceDefinitionIds: [],
      serverBoundEffects: [],
    }));
    const remoteAction = input.legalActions[0]!;
    input.playerView.servers[0]!.ice = [
      {
        instanceId: "hq-data-wall",
        definitionId: 449,
        owner: "corp",
        side: "corp",
        known: true,
        type: "ice",
        rezzed: false,
        strength: 0,
        subtypes: ["wall"],
        effectiveRezCostQuote: {
          context: "installed",
          cardId: "hq-data-wall",
          targetServerId: "hq",
          projectedServerId: "hq",
          expiresAtStateVersion: input.playerView.stateVersion,
          complete: true,
          costKind: "fixed",
          baseCredits: 1,
          finalCredits: 1,
          mandatoryAdditionalCosts: { agendaPoints: 0 },
        },
      },
    ];
    const centralAllocation = {
      status: "known",
      selectedServerId: "hq",
      evidence: {
        hq: { threat: "material" },
        rd: { threat: "none" },
      },
      canonicalNearTieCandidateServerIds: ["hq"],
      hqHold: { status: "ineligible" },
    } as unknown as CorpCorePlanDomain["centralDefenseAllocation"];

    expect(
      corpQualitativeIceStagingSignal(
        input,
        candidate,
        "r1",
        centralAllocation,
        facts,
        { kind: "score", parentProjectId: "score-project-1" },
      ),
    ).toBeUndefined();

    const hqCandidate = {
      ...candidate,
      actionId: "install-candidate-ice-hq",
    } as ActionSemanticCandidate;
    input.legalActions = [
      {
        ...input.legalActions[0]!,
        actionId: hqCandidate.actionId,
        payload: {
          ...input.legalActions[0]!.payload,
          serverId: "hq",
          postInstallRezQuoteTargetServerId: "hq",
          postInstallRezQuoteProjectedServerId: "hq",
        },
      },
    ];
    expect(
      corpQualitativeIceStagingSignal(
        input,
        hqCandidate,
        "hq",
        centralAllocation,
        facts,
      ),
    ).toBeUndefined();
    expect(
      corpGlobalDefenseInstallRouteAssessment(
        input,
        hqCandidate,
        "hq",
        centralAllocation,
        facts,
      ),
    ).toEqual({
      knowledge: "known",
      disposition: "effect_missing",
      evidenceCode:
        "corp_additional_ice_install_consumes_known_central_rez_reserve:hq",
    });

    input.playerView.own.credits = 2;
    input.legalActions = [remoteAction];
    expect(
      corpQualitativeIceStagingSignal(
        input,
        candidate,
        "r1",
        centralAllocation,
        facts,
        { kind: "score", parentProjectId: "score-project-1" },
      ),
    ).toMatchObject({
      kind: "generic",
      serverId: "r1",
      phase: "install_defense_support",
    });
  });

  it("rejects a low-marginal extra layer without imposing a fixed layer cap", () => {
    const { input, candidate, facts } = layeredRemoteFixture(4, 8, 6);

    expect(
      corpQualitativeIceStagingSignal(
        input,
        candidate,
        "r1",
        undefined,
        facts,
        { kind: "remote", parentProjectId: "remote-project-1" },
      ),
    ).toBeUndefined();
  });

  it("keeps a qualitative known route's source rez funding gap numeric", () => {
    const { input, candidate, action } = qualitativeCentralRouteFixture();
    const baseline = knownFundedAssessment();
    vi.mocked(assessBestFundedCorpScoreProtection).mockReturnValueOnce(
      baseline,
    );
    vi.mocked(projectCorpFundedIceInstallRoute).mockReturnValueOnce({
      knowledge: "known",
      actionId: action.actionId,
      sourceCardInstanceId: action.source,
      sourceDefinitionId: candidate.sourceDefinitionId!,
      targetServerId: "hq",
      before: baseline,
      after: { ...baseline },
      effect: "no_progress",
      evidence: [],
      installCredits: 1,
      installClicks: 1,
      installCostSource: "legal_action_agreed_projection",
      selectedRezCosts: [],
      creditsAfterDefense: 4,
      clicksAfterDefense: 2,
      preservesScoreCreditReserve: true,
      preservesHardClickReserve: true,
      preservesReserves: true,
      funded: false,
    } as unknown as KnownCorpFundedIceInstallRouteProjection);

    expect(
      corpGlobalDefenseInstallRouteAssessment(
        input,
        candidate,
        "hq",
        undefined,
        {
          hasExactNonNegativeCostProfile: vi.fn(() => true),
          archivesHasVisibleKnownAgenda: vi.fn(() => false),
        },
      ),
    ).toMatchObject({
      knowledge: "known",
      disposition: "productive",
      progressKind: "funded_structured_central_defense",
      rezFundingGap: 0,
    });
  });
});

function qualitativeCentralRouteFixture(): {
  input: AiDecisionInput;
  candidate: ActionSemanticCandidate;
  action: LegalAction;
} {
  const stateVersion = 29;
  const source = {
    instanceId: "neural-blade",
    definitionId: 470,
    owner: "corp",
    side: "corp",
    known: true,
    type: "ice",
    rezzed: false,
    strength: 4,
    subtypes: ["sentry"],
    effectiveRunQuote: {
      iceInstanceId: "neural-blade",
      iceDefinitionId: 470,
      effectiveStrength: 4,
      subroutines: [
        {
          id: "neural-blade-damage",
          type: "do_damage",
          damageType: "net",
          amount: 1,
        },
        {
          id: "neural-blade-lock",
          type: "set_next_encounter_no_break_subroutines",
        },
      ],
    },
  };
  const action = {
    actionId: "install-neural-blade-hq",
    side: "corp",
    type: "install_card",
    timingPoint: "corp_action.main",
    source: source.instanceId,
    costs: [{ clicks: 1, credits: 1 }],
    targetRequirements: [],
    choiceRequirements: [],
    expiresAtStateVersion: stateVersion,
    payload: {
      cardId: source.instanceId,
      sourceDefinitionId: source.definitionId,
      placement: "ice",
      serverId: "hq",
      postInstallRezQuoteComplete: true,
      postInstallRezQuoteCardId: source.instanceId,
      postInstallRezQuoteTargetServerId: "hq",
      postInstallRezQuoteProjectedServerId: "hq",
      postInstallRezQuoteExpiresAtStateVersion: stateVersion,
      postInstallRezQuoteFinalCredits: 4,
      postInstallEffectiveRunQuoteJson: JSON.stringify(
        source.effectiveRunQuote,
      ),
    },
  } as unknown as LegalAction;
  return {
    action,
    input: {
      side: "corp",
      legalActions: [action],
      playerView: {
        rulesFormatId: "unlimited",
        rulesFormatRevision: "classic-2026-12-06",
        stateVersion,
        timingPoint: "corp_action.main",
        turnSerial: 1,
        own: {
          credits: 5,
          clicks: 3,
          agendaPoints: 0,
          gripOrHq: [source],
          heapOrArchives: [],
          maxHandSize: 5,
        },
        opponent: { credits: 5, rig: [] },
        servers: [
          { id: "hq", ice: [], root: [] },
          { id: "rd", ice: [], root: [] },
          { id: "archives", ice: [], root: [] },
        ],
      },
    } as unknown as AiDecisionInput,
    candidate: {
      actionId: action.actionId,
      sourceCardInstanceId: source.instanceId,
      sourceDefinitionId: source.definitionId,
      semanticActionType: "install.card",
      costProfile: {
        clickCost: 1,
        creditCost: 1,
        costKnownStatus: "known",
        additionalCosts: [],
      },
    } as unknown as ActionSemanticCandidate,
  };
}

function knownFundedAssessment(): KnownCorpFundedScoreProtectionAssessment {
  return {
    knowledge: "known",
    availableCorpCredits: 5,
    availableCorpClicks: 3,
    availableCorpAgendaPoints: 0,
    totalScoreReserveCredits: 0,
    hardClickReserve: 0,
    fundedProtection: false,
    scoreReserveFingerprint: "none",
    protection: {
      knowledge: "known",
      protectsScore: false,
      maximumRunnerAccessSuccessProbability: { numerator: 1, denominator: 2 },
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
      runnerCreditsRemainingOnBestAccessPath: 5,
      evidence: [],
    },
    selectedRezCosts: [],
    totalSelectedRezCost: 0,
    totalSelectedAgendaPointCost: 0,
    creditsAfterDefense: 5,
    agendaPointsAfterDefense: 0,
    clicksAfterDefense: 3,
    preservesScoreCreditReserve: true,
    preservesHardClickReserve: true,
    evidence: [],
  } as unknown as KnownCorpFundedScoreProtectionAssessment;
}

function layeredRemoteFixture(
  existingUnrezzedLayers: number,
  rezCredits: number,
  corpCredits: number,
): {
  input: AiDecisionInput;
  candidate: ActionSemanticCandidate;
  facts: CorpDefenseDomainSignalFacts;
} {
  const stateVersion = 17;
  const source = {
    instanceId: "candidate-ice",
    definitionId: 449,
    owner: "corp",
    side: "corp",
    known: true,
    type: "ice",
    rezzed: false,
    strength: 0,
    subtypes: ["wall"],
  };
  const action = {
    actionId: "install-candidate-ice",
    side: "corp",
    type: "install_card",
    timingPoint: "corp_action.main",
    source: source.instanceId,
    costs: [{ clicks: 1, credits: 1 }],
    targetRequirements: [],
    choiceRequirements: [],
    expiresAtStateVersion: stateVersion,
    payload: {
      placement: "ice",
      serverId: "r1",
      postInstallRezQuoteComplete: true,
      postInstallRezQuoteCardId: source.instanceId,
      postInstallRezQuoteTargetServerId: "r1",
      postInstallRezQuoteProjectedServerId: "r1",
      postInstallRezQuoteExpiresAtStateVersion: stateVersion,
      postInstallRezQuoteFinalCredits: rezCredits,
      postInstallEffectiveRunQuoteJson: JSON.stringify({
        iceInstanceId: source.instanceId,
        iceDefinitionId: source.definitionId,
        effectiveStrength: source.strength,
        subroutines: [{ id: "printed-etr", type: "end_the_run" }],
      }),
    },
  } as unknown as LegalAction;
  const input = {
    side: "corp",
    legalActions: [action],
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      stateVersion,
      timingPoint: "corp_action.main",
      agendaPointsToWin: 7,
      opponent: { agendaPoints: 0, credits: 5, rig: [] },
      own: {
        credits: corpCredits,
        clicks: 3,
        gripOrHq: [source],
        maxHandSize: 5,
      },
      servers: [
        { id: "hq", ice: [], root: [] },
        { id: "rd", ice: [], root: [] },
        { id: "archives", ice: [], root: [] },
        {
          id: "r1",
          root: [],
          ice: Array.from({ length: existingUnrezzedLayers }, (_, index) => ({
            ...source,
            instanceId: `existing-ice-${index + 1}`,
          })),
        },
      ],
    },
  } as unknown as AiDecisionInput;
  const candidate = {
    actionId: action.actionId,
    sourceDefinitionId: source.definitionId,
    semanticActionType: "install.card",
    costProfile: {
      clickCost: 1,
      creditCost: 1,
      additionalCosts: [],
    },
  } as unknown as ActionSemanticCandidate;
  return {
    input,
    candidate,
    facts: {
      hasExactNonNegativeCostProfile: vi.fn(() => true),
      archivesHasVisibleKnownAgenda: vi.fn(() => false),
    },
  };
}

function unusedFacts(): CorpDefenseDomainSignalFacts {
  return {
    hasExactNonNegativeCostProfile: vi.fn(),
    archivesHasVisibleKnownAgenda: vi.fn(),
  };
}
