import { DEMO_DECKS, type DeckDefinition } from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../ai-decision-input";
import { conditionalBreakerStrengthsForIce } from "../../actions/conditional-icebreaker-strength-quote";
import { knownCorpRdDefinitionCounts } from "../../corp/defense/corp-central-defense-facts-adapter";
import { type AiDecisionInput, type VisibleCard } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";

import {
  corpMissingConcreteDefenseDrawNeed,
  corpMissingConcreteScoreDefenseDrawNeed,
  corpOptionalDrawCapacity,
} from "./corp-defensive-draw";
import type {
  CorpFundedRemoteAccessRiskNeed,
  KnownCorpFundedScoreProtectionAssessment,
} from "../corp-funded-score-protection";
import type { CorpCentralDefenseAllocation } from "../../corp/defense/corp-central-defense-allocation";
import {
  corpAction,
  corpCard,
  corpInputWithHqCardsAndServers,
} from "./corp-defensive-draw.test-support";

const draw = corpAction("c8", "draw_card", {}, "basic_action");
draw.costs = [{ clicks: 1 }];

describe("Corp defensive draw context", () => {
  it("uses the current maximum hand size and reserves every drawn card", () => {
    expect(corpOptionalDrawCapacity(drawInput(5, 4), draw)).toMatchObject({
      eligible: true,
      maxHandSize: 5,
      projectedDrawCount: 1,
      freeSlotsAfter: 0,
    });
    expect(corpOptionalDrawCapacity(drawInput(2, 1), draw).eligible).toBe(
      false,
    );
    const drawTwo = corpAction(
      "corp.draw_two",
      "draw_card",
      { drawCardsAmount: 2 },
      "card",
    );
    expect(corpOptionalDrawCapacity(drawInput(5, 4), drawTwo).eligible).toBe(
      false,
    );
    expect(corpOptionalDrawCapacity(drawInput(5, 3), drawTwo).eligible).toBe(
      true,
    );
  });

  it("requires an exact draw quote for card abilities", () => {
    const drawWithoutQuote = corpAction(
      "corp.draw_unknown",
      "draw_card",
      {},
      "card",
    );
    expect(
      corpOptionalDrawCapacity(drawInput(5, 0), drawWithoutQuote),
    ).toMatchObject({
      eligible: false,
      projectedDrawCount: 0,
    });
    const malformedDraw = corpAction(
      "corp.draw_invalid",
      "draw_card",
      { drawCardsAmount: 1.5 },
      "card",
    );
    expect(
      corpOptionalDrawCapacity(drawInput(5, 0), malformedDraw).eligible,
    ).toBe(false);
  });

  it("does not invent defense pressure from an empty central alone", () => {
    const input = drawInput(5, 3);

    expect(corpMissingConcreteDefenseDrawNeed(input, draw)).toBeUndefined();
  });

  it("binds the generic defense draw only to active visible pressure", () => {
    const input = drawInput(5, 3);
    input.playerView.own.gripOrHq.push(corpCard("hq-agenda", "agenda"));

    expect(
      corpMissingConcreteDefenseDrawNeed(
        input,
        draw,
        undefined,
        knownCentralAllocation("hq"),
        { knowledge: "known", disposition: "effect_missing" },
      ),
    ).toMatchObject({
      serverId: "hq",
      evidence: expect.arrayContaining([
        "central_defense_allocation_known:true",
        "central_defense_selected_server:hq",
      ]),
    });
  });

  it("permits one bounded overflow draw to search for the selected central defense", () => {
    const input = drawInput(5, 6);
    input.playerView.own.gripOrHq[0] = corpCard("hq-agenda", "agenda");

    expect(
      corpMissingConcreteDefenseDrawNeed(
        input,
        draw,
        undefined,
        knownCentralAllocation("hq"),
        { knowledge: "known", disposition: "effect_missing" },
      ),
    ).toMatchObject({
      serverId: "hq",
      evidence: expect.arrayContaining([
        "central_defense_bounded_overflow_search:true",
        "central_defense_selected_server:hq",
      ]),
    });
  });

  it("does not draw into agenda overflow when a meaningful central ICE conversion is already legal", () => {
    const input = drawInput(5, 5);
    input.playerView.stateVersion = 5;
    input.playerView.own.gripOrHq[0] = corpCard("hq-agenda", "agenda");
    input.playerView.own.gripOrHq[1] = centralIce("hq-defense-ice");
    const install = corpAction(
      "corp.install.hq-defense-ice.hq",
      "install_card",
      { placement: "ice", serverId: "hq" },
      "hq-defense-ice",
    );
    install.costs = [{ clicks: 1 }];
    install.expiresAtStateVersion = 5;
    input.legalActions.push(install);
    input.playerView.legalActions.push(install);

    expect(
      corpMissingConcreteDefenseDrawNeed(
        input,
        draw,
        undefined,
        knownCentralAllocation("hq"),
        { knowledge: "known", disposition: "effect_capable" },
      ),
    ).toBeUndefined();
  });

  it("never re-ranks the known global central-defense selection for generic draw", () => {
    const input = drawInput(5, 3);
    input.playerView.own.gripOrHq.push(corpCard("hq-agenda", "agenda"));

    expect(
      corpMissingConcreteDefenseDrawNeed(
        input,
        draw,
        undefined,
        knownCentralAllocation("rd"),
        { knowledge: "known", disposition: "effect_missing" },
      ),
    ).toMatchObject({
      serverId: "rd",
      evidence: expect.arrayContaining(["central_defense_selected_server:rd"]),
    });
  });

  it("treats an existing terminal central layer with unchanged access probability as an urgent effect gap", () => {
    const input = terminalRdEffectGapInput(3);

    expect(
      corpMissingConcreteDefenseDrawNeed(
        input,
        draw,
        undefined,
        knownCentralAllocation("rd", "terminal"),
        { knowledge: "known", disposition: "effect_missing" },
      ),
    ).toMatchObject({
      serverId: "rd",
      urgent: true,
      centralPressure: "terminal",
      evidence: expect.arrayContaining([
        "target_ice_count:1",
        "current_central_protection_effect:access_probability_unchanged",
        "central_defense_current_access_probability:1/1",
        "central_defense_direct_install_disposition:effect_missing",
        "central_defense_draw_click_cost:1",
        "central_defense_post_draw_action_capacity:2",
        "central_defense_required_followup_action_capacity:1",
      ]),
    });
  });

  it("rejects a terminal central defense draw without post-draw action capacity", () => {
    const input = terminalRdEffectGapInput(1);

    expect(
      corpMissingConcreteDefenseDrawNeed(
        input,
        draw,
        undefined,
        knownCentralAllocation("rd", "terminal"),
        { knowledge: "known", disposition: "effect_missing" },
      ),
    ).toBeUndefined();
  });

  it("keeps an unknown direct-install assessment fail-closed", () => {
    const input = drawInput(5, 3);

    expect(
      corpMissingConcreteDefenseDrawNeed(
        input,
        draw,
        undefined,
        knownCentralAllocation("rd", "terminal"),
        { knowledge: "unknown" },
      ),
    ).toBeUndefined();
  });

  it("admits a targeted score-defense draw only from the exact unprotected effect need", () => {
    const setup = targetedScoreDefenseDrawSetup();

    expect(corpMissingConcreteScoreDefenseDrawNeed(setup.args)).toMatchObject({
      needId: `score-defense-draw:${setup.need.needId}:${draw.actionId}`,
      parentProjectId: setup.need.parentProjectId,
      serverId: "r1",
      cleanupReplacementDraw: false,
      evidence: expect.arrayContaining([
        "funded_protection_baseline:known_unprotected",
        "direct_install_route_disposition:effect_missing",
        "remaining_score_defense_effect_suitable_ice_count:2",
      ]),
    });
  });

  it("keeps an unknown install branch fail-closed instead of turning it into a draw effect gap", () => {
    const setup = targetedScoreDefenseDrawSetup();

    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        directInstallRouteState: { knowledge: "unknown" },
      }),
    ).toBeUndefined();
  });

  it("fails closed when a productive direct install route is already known", () => {
    const setup = targetedScoreDefenseDrawSetup();

    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        directInstallRouteState: {
          knowledge: "known",
          disposition: "productive",
        },
      }),
    ).toBeUndefined();
  });

  it("does not draw for ICE when the protection effect exists and only funding is missing", () => {
    const setup = targetedScoreDefenseDrawSetup();

    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        directInstallRouteState: {
          knowledge: "known",
          disposition: "funding_only",
        },
      }),
    ).toBeUndefined();
  });

  it("fails closed unless the current unsatisfied baseline is known", () => {
    const setup = targetedScoreDefenseDrawSetup();
    const protectedBaseline: KnownCorpFundedScoreProtectionAssessment = {
      ...setup.need.baseline,
      fundedProtection: true,
      protection: {
        ...setup.need.baseline.protection,
        protectsScore: true,
        runnerAccessSuccessProbability: { numerator: 1, denominator: 4 },
      },
    };

    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        protectionNeed: {
          ...setup.need,
          baseline: protectedBaseline,
        },
      }),
    ).toBeUndefined();
    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        protectionNeed: {
          ...setup.need,
          observedAtStateVersion: setup.input.playerView.stateVersion - 1,
        },
      }),
    ).toBeUndefined();
    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        protectionNeed: {
          ...setup.need,
          baseline: {
            knowledge: "unknown",
            fundedProtection: false,
            unknownReason: "missing_rez_cost_quote",
            availableCorpCredits: 13,
            availableCorpClicks: 2,
            availableCorpAgendaPoints: 0,
            totalScoreReserveCredits: 0,
            hardClickReserve: 0,
            evidence: [],
          },
        },
      }),
    ).toBeUndefined();
    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        protectionNeed: {
          ...setup.need,
          baseline: {
            knowledge: "unknown",
            fundedProtection: false,
            unknownReason: "subset_assessment_unknown",
            availableCorpCredits: 13,
            availableCorpClicks: 2,
            availableCorpAgendaPoints: 0,
            totalScoreReserveCredits: 0,
            hardClickReserve: 0,
            evidence: [],
          },
        },
      }),
    ).toBeUndefined();
  });

  it("requires an identity-bound exact draw projection", () => {
    const setup = targetedScoreDefenseDrawSetup();

    for (const drawActionProjection of [
      { knowledge: "unknown" as const },
      {
        ...setup.args.drawActionProjection,
        actionId: "different-action",
      },
      {
        ...setup.args.drawActionProjection,
        observedAtStateVersion: setup.input.playerView.stateVersion - 1,
      },
      { ...setup.args.drawActionProjection, clickCost: 2 },
      { ...setup.args.drawActionProjection, cardsDrawn: 2 },
      { ...setup.args.drawActionProjection, netHandDelta: -1 },
    ]) {
      expect(
        corpMissingConcreteScoreDefenseDrawNeed({
          ...setup.args,
          drawActionProjection,
        }),
      ).toBeUndefined();
    }
  });

  it("admits a card-consuming replacement draw with exact zero net hand delta", () => {
    const setup = targetedScoreDefenseDrawSetup();
    const replacementDraw = corpAction(
      "corp.play_replacement_draw",
      "play_operation",
      { drawCardsAmount: 1 },
      "card",
    );
    replacementDraw.costs = [{ clicks: 1 }];
    replacementDraw.expiresAtStateVersion = setup.input.playerView.stateVersion;
    setup.input.legalActions = [replacementDraw];

    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        action: replacementDraw,
        drawActionProjection: {
          knowledge: "known",
          actionId: replacementDraw.actionId,
          observedAtStateVersion: setup.input.playerView.stateVersion,
          clickCost: 1,
          cardsDrawn: 1,
          netHandDelta: 0,
        },
      }),
    ).toMatchObject({
      cleanupReplacementDraw: false,
      evidence: expect.arrayContaining(["score_defense_draw_net_hand_delta:0"]),
    });
  });

  it("rejects a last-click draw for an exposed agenda but keeps safe pre-install multi-turn discovery", () => {
    const setup = targetedScoreDefenseDrawSetup();
    setup.input.playerView.own.clicks = 1;
    const lastClickNeed: CorpFundedRemoteAccessRiskNeed = {
      ...setup.need,
      baseline: {
        ...setup.need.baseline,
        availableCorpClicks: 1,
      },
    };
    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        protectionNeed: lastClickNeed,
      }),
    ).toBeUndefined();

    const preInstallSetup = targetedScoreDefenseDrawSetup();
    preInstallSetup.input.playerView.own.clicks = 1;
    preInstallSetup.input.playerView.servers[0]!.root = [];
    const preInstallNeed: CorpFundedRemoteAccessRiskNeed = {
      ...preInstallSetup.need,
      baseline: {
        ...preInstallSetup.need.baseline,
        availableCorpClicks: 1,
      },
    };
    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...preInstallSetup.args,
        protectionNeed: preInstallNeed,
      }),
    ).toMatchObject({
      cleanupReplacementDraw: false,
      evidence: expect.arrayContaining([
        "score_defense_exposed_agenda_parent:false",
        "score_defense_draw_followup_horizon:multi_turn_progress",
      ]),
    });

    const unfundedPreInstallNeed: CorpFundedRemoteAccessRiskNeed = {
      ...preInstallNeed,
      baseline: {
        ...preInstallNeed.baseline,
        totalScoreReserveCredits: 14,
      },
    };
    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...preInstallSetup.args,
        protectionNeed: unfundedPreInstallNeed,
      }),
    ).toBeUndefined();

    const reservedNeed: CorpFundedRemoteAccessRiskNeed = {
      ...lastClickNeed,
      scoreReserve: {
        ...lastClickNeed.scoreReserve,
        hardClickReserve: 1,
      },
      baseline: {
        ...lastClickNeed.baseline,
        hardClickReserve: 1,
      },
    };
    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        protectionNeed: reservedNeed,
      }),
    ).toBeUndefined();

    const fullHandSetup = targetedScoreDefenseDrawSetup(5);
    fullHandSetup.input.playerView.own.clicks = 1;
    const fullHandLastClickNeed: CorpFundedRemoteAccessRiskNeed = {
      ...fullHandSetup.need,
      baseline: {
        ...fullHandSetup.need.baseline,
        availableCorpClicks: 1,
      },
    };
    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...fullHandSetup.args,
        protectionNeed: fullHandLastClickNeed,
      }),
    ).toBeUndefined();
  });

  it("preserves the hard-click reserve and permits only capacity-safe draw-plus-install sequences", () => {
    const setup = targetedScoreDefenseDrawSetup(5);
    const reserveNeed: CorpFundedRemoteAccessRiskNeed = {
      ...setup.need,
      scoreReserve: {
        ...setup.need.scoreReserve,
        hardClickReserve: 1,
      },
      baseline: {
        ...setup.need.baseline,
        hardClickReserve: 1,
      },
    };

    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        protectionNeed: reserveNeed,
      }),
    ).toBeUndefined();

    setup.input.playerView.own.clicks = 3;
    const enoughClicksNeed: CorpFundedRemoteAccessRiskNeed = {
      ...reserveNeed,
      baseline: {
        ...reserveNeed.baseline,
        availableCorpClicks: 3,
      },
    };
    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        protectionNeed: enoughClicksNeed,
      }),
    ).toMatchObject({ cleanupReplacementDraw: true });

    const drawTwo = corpAction(
      "corp.draw_two",
      "draw_card",
      { drawCardsAmount: 2 },
      "card",
    );
    drawTwo.costs = [{ clicks: 1 }];
    setup.input.legalActions = [drawTwo];
    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        action: drawTwo,
        drawActionProjection: {
          knowledge: "known",
          actionId: drawTwo.actionId,
          observedAtStateVersion: setup.input.playerView.stateVersion,
          clickCost: 1,
          cardsDrawn: 2,
          netHandDelta: 2,
        },
      }),
    ).toBeUndefined();
  });

  it("does not use a targeted cleanup draw to displace a known agenda when meaningful ICE is already installable", () => {
    const setup = targetedScoreDefenseDrawSetup(5);
    setup.input.playerView.own.gripOrHq[0] = corpCard("hq-agenda", "agenda");
    setup.input.playerView.own.gripOrHq[1] = centralIce("remote-defense-ice");
    setup.input.playerView.own.clicks = 3;
    const install = corpAction(
      "corp.install.remote-defense-ice.remote-1",
      "install_card",
      { placement: "ice", serverId: "r1" },
      "remote-defense-ice",
    );
    install.costs = [{ clicks: 1 }];
    install.expiresAtStateVersion = 13;
    setup.input.legalActions.push(install);
    setup.input.playerView.legalActions.push(install);
    const need = {
      ...setup.need,
      baseline: {
        ...setup.need.baseline,
        availableCorpClicks: 3,
      },
    };

    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        protectionNeed: need,
        agendaCapacityDefenseConversionAvailable: true,
      }),
    ).toBeUndefined();
  });

  it("requires an unused exact attempt state and verifies the event-tail fact", () => {
    const setup = targetedScoreDefenseDrawSetup();

    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        attemptState: {
          residentAttemptedThisTurn: true,
          eventTailAttemptedThisTurn: false,
        },
      }),
    ).toBeUndefined();
    expect(
      corpMissingConcreteScoreDefenseDrawNeed({
        ...setup.args,
        attemptState: {
          residentAttemptedThisTurn: false,
          eventTailAttemptedThisTurn: true,
        },
      }),
    ).toBeUndefined();

    setup.input.eventTail = [
      {
        eventId: 3,
        type: "mandatory_draw",
        stateVersionBefore: 1,
        stateVersionAfter: 2,
        visibilityClass: "private_to_side",
        publicPayload: {
          actor: "corp",
          actionType: "mandatory_draw",
          label: "Mandatory draw",
        },
      },
      {
        eventId: 4,
        type: "draw_card",
        stateVersionBefore: 2,
        stateVersionAfter: 3,
        visibilityClass: "private_to_side",
        publicPayload: {
          actor: "corp",
          actionType: "draw_card",
          label: "Draw",
        },
      },
    ];
    expect(corpMissingConcreteScoreDefenseDrawNeed(setup.args)).toBeUndefined();
  });

  it("excludes set-aside and removed ICE from remote defense draw prospects", () => {
    const setup = targetedScoreDefenseDrawSetup();
    const filter = (id: string) => corpCard(id, "ice", { definitionId: 456 });
    setup.input.playerView.specialZones = {
      setAside: [filter("set-aside-filter")],
      removedFromGame: [filter("removed-filter")],
      setAsideCount: 1,
      removedFromGameCount: 1,
    };
    expect(corpMissingConcreteScoreDefenseDrawNeed(setup.args)).toBeUndefined();
  });

  it("requires a positive exact target-server ICE density from the deck snapshot", () => {
    const setup = targetedScoreDefenseDrawSetup();
    delete setup.input.ownDeckSnapshot;

    expect(corpMissingConcreteScoreDefenseDrawNeed(setup.args)).toBeUndefined();

    setup.input.ownDeckSnapshot = {
      deckSnapshotId: "only-zero-effect-ice-remains",
      side: "corp",
      cards: [],
    };
    expect(corpMissingConcreteScoreDefenseDrawNeed(setup.args)).toBeUndefined();
  });
});

function targetedScoreDefenseDrawSetup(handCount = 3): {
  input: AiDecisionInput & {
    ownDeckSnapshot?: AiDeckStrategyDeckSnapshot;
  };
  need: CorpFundedRemoteAccessRiskNeed & {
    baseline: KnownCorpFundedScoreProtectionAssessment;
  };
  args: Parameters<typeof corpMissingConcreteScoreDefenseDrawNeed>[0];
} {
  const exactDraw = {
    ...draw,
    costs: [{ clicks: 1 }],
    expiresAtStateVersion: 13,
  };
  const input: AiDecisionInput & {
    ownDeckSnapshot?: AiDeckStrategyDeckSnapshot;
  } = corpInputWithHqCardsAndServers(
    13,
    Array.from({ length: handCount }, (_, index) =>
      corpCard(`operation-${index}`, "operation"),
    ),
    [
      {
        id: "r1",
        label: "Remote 1",
        ice: [centralIce("remote-existing")],
        root: [corpCard("score-agenda", "agenda")],
      },
    ],
    [exactDraw],
  );
  input.playerView.stateVersion = 13;
  input.playerView.own.maxHandSize = 5;
  input.playerView.own.clicks = 2;
  input.playerView.own.stackOrRdCount = 20;
  input.ownDeckSnapshot = {
    deckSnapshotId: "targeted-score-defense-draw",
    side: "corp",
    cards: [{ cardId: 456, quantity: 2 }],
  };
  const baseline: KnownCorpFundedScoreProtectionAssessment = {
    knowledge: "known",
    availableCorpCredits: 13,
    availableCorpClicks: 2,
    availableCorpAgendaPoints: 0,
    totalScoreReserveCredits: 0,
    hardClickReserve: 0,
    fundedProtection: false,
    scoreReserveFingerprint: "test-score-reserve",
    protection: {
      knowledge: "known",
      maximumRunnerAccessSuccessProbability: {
        numerator: 1,
        denominator: 4,
      },
      runnerAccessSuccessProbability: {
        numerator: 1,
        denominator: 1,
      },
      protectsScore: false,
      requiredRandomBreakSuccesses: 1,
      randomBreaks: [],
      runnerCreditsRemainingOnBestAccessPath: 0,
      evidence: [],
    },
    selectedRezCosts: [],
    totalSelectedRezCost: 0,
    totalSelectedAgendaPointCost: 0,
    creditsAfterDefense: 13,
    agendaPointsAfterDefense: 0,
    clicksAfterDefense: 2,
    preservesScoreCreditReserve: true,
    preservesHardClickReserve: true,
    evidence: [],
  };
  const need = {
    needId: "need:r1",
    parentProjectId: "score-project:r1",
    targetServerId: "r1",
    observedAtStateVersion: 13,
    objective: {
      kind: "funded_remote_access_risk",
      maximumRunnerAccessSuccessProbability: {
        numerator: 1,
        denominator: 4,
      },
      policySource: "test",
    },
    scoreReserve: {
      creditBreakdown: [],
      hardClickReserve: 0,
    },
    baseline,
  } satisfies CorpFundedRemoteAccessRiskNeed;
  return {
    input,
    need,
    args: {
      input,
      action: exactDraw,
      protectionNeed: need,
      directInstallRouteState: {
        knowledge: "known",
        disposition: "effect_missing",
      },
      drawActionProjection: {
        knowledge: "known",
        actionId: exactDraw.actionId,
        observedAtStateVersion: 13,
        clickCost: 1,
        cardsDrawn: 1,
        netHandDelta: 1,
      },
      attemptState: {
        residentAttemptedThisTurn: false,
        eventTailAttemptedThisTurn: false,
      },
    },
  };
}

function drawInput(
  maxHandSize: number,
  handCount: number,
  centralIce: VisibleCard[] = [],
): AiDecisionInput {
  const hq = Array.from({ length: handCount }, (_, index) =>
    corpCard(`hq-${index}`, "operation"),
  );
  const input = corpInputWithHqCardsAndServers(
    5,
    hq,
    [
      {
        id: "hq",
        label: "HQ",
        ice: centralIce.filter((card) => card.instanceId.startsWith("hq")),
        root: [],
      },
      {
        id: "rd",
        label: "R&D",
        ice: centralIce.filter((card) => card.instanceId.startsWith("rd")),
        root: [],
      },
    ],
    [draw],
  );
  input.playerView.own.maxHandSize = maxHandSize;
  input.playerView.own.stackOrRdCount = 20;
  Object.assign(input, {
    ownDeckSnapshot: {
      deckSnapshotId: "generic-central-defense-draw",
      side: "corp",
      cards: [
        { cardId: 475, quantity: 3 },
        { cardId: 596, quantity: 37 },
      ],
    },
  });
  return input;
}

function centralIce(instanceId: string): VisibleCard {
  return corpCard(instanceId, "ice", {
    definitionId: 475,
    title: "Reinforced Wall",
    subtypes: ["Wall"],
  });
}

function terminalRdEffectGapInput(clicks: number): AiDecisionInput {
  const input = drawInput(5, 6, [
    {
      ...centralIce("rd-keeper"),
      definitionId: 464,
      title: "Keeper",
      subtypes: ["code_gate"],
      strength: 4,
      rezzed: true,
    },
  ]);
  input.playerView.own.clicks = clicks;
  input.playerView.opponent.credits = 8;
  input.playerView.opponent.rig = [
    corpCard("runner-codecracker", "program", {
      owner: "runner",
      side: "runner",
      definitionId: 226,
      title: "Codecracker",
      subtypes: ["icebreaker"],
      rulesText:
        "0 credits: Break code gate subroutine. 1 credit: +1 strength.",
      strength: 0,
      rezzed: true,
    }),
  ];
  return input;
}

function knownCentralAllocation(
  selectedServerId: "hq" | "rd",
  threat: "none" | "material" | "acute" | "terminal" = "material",
): CorpCentralDefenseAllocation {
  const evidence = {
    threat,
    installedIceCount: 0,
    expectedAgendaLoss: { numerator: 1, denominator: 5 },
    expectedTrashableLoss: { numerator: 0, denominator: 1 },
    accessibleCardCount: 1,
    isMultiaccess: false,
    recentRunOrAccessEvents: 0,
    recentSuccessfulAccessRunnerTurns: 0,
    serverBoundEffectIds: [],
  };
  return {
    status: "known",
    selectedServerId,
    evidence: { hq: evidence, rd: evidence },
    canonicalNearTieCandidateServerIds: [],
    hqHold: { status: "ineligible" },
  };
}

// Controlled native Engine setup. The only synthetic fact passed to the
// producer is the selected HQ Defense allocation; its cards, draw offer,
// visible rig, R&D population and current encounter quotes are native.
function lateHqDrawWithConditionalBreaker(includeSource: boolean) {
  const extend = (deck: DeckDefinition, additions: number[]) => {
    const counts = new Map(
      deck.cards.map(({ id, quantity }) => [id, quantity]),
    );
    for (const id of additions) counts.set(id, (counts.get(id) ?? 0) + 1);
    return {
      ...deck,
      cards: [...counts].map(([id, quantity]) => ({ id, quantity })),
    };
  };
  const corpDeck = extend(DEMO_DECKS.demo_corp_001, [473, 473, 573, 62]);
  const runnerDeck = extend(DEMO_DECKS.demo_runner_001, [711, 713]);
  let state = createGameAfterSetup({
    seed: "late-hq-draw-conditional-breaker",
    corpDeck,
    runnerDeck,
  });
  const mandatory = getLegalActions(state, "corp").find(
    (a) => a.type === "mandatory_draw",
  )!;
  const start = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: mandatory.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!start.ok) throw Error(start.error.message);
  state = start.state;
  const f = RealEngineFixtureBuilder.forState(state);
  f.withCorpHqSize(0)
    .withCorpCardInHq(62)
    .withRezzedCorpIceOnServer("hq", 473)
    .withRunnerProgramInstalled(711)
    .withRunnerCredits(46)
    .withCorpCredits(15);
  if (includeSource) f.withRunnerProgramInstalled(713);
  state.runner.memoryUsed = includeSource ? 2 : 1;
  const installed = state.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
  state.cardInstances[installed]!.counters = {
    ...state.cardInstances[installed]!.counters,
    strain: 1,
  };
  const remaining = [473, 573].map(
    (definitionId) =>
      state.corp.rd.find(
        (id) => state.cardInstances[id]!.definitionId === definitionId,
      )!,
  );
  expect(remaining.every(Boolean)).toBe(true);
  const toArchive = state.corp.rd.filter((id) => !remaining.includes(id));
  state.corp.rd = remaining;
  state.corp.archives.push(...toArchive);
  for (const id of toArchive) {
    const card = state.cardInstances[id]!;
    card.zone = { side: "corp", zone: "archives" };
    card.faceup = true;
    card.rezzed = true;
  }
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "corp",
      deckSnapshotId: "late-hq-draw",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  expect([...knownCorpRdDefinitionCounts(input)!].filter(([, n]) => n)).toEqual(
    expect.arrayContaining([
      [473, 1],
      [573, 1],
    ]),
  );
  expect(input.playerView.own.stackOrRdCount).toBe(2);
  const action = input.legalActions.find(
    (a) => a.type === "draw_card" && a.source === "basic_action",
  )!;
  expect(action.costs).toEqual([{ clicks: 1 }]);
  const need = () =>
    corpMissingConcreteDefenseDrawNeed(
      input,
      action,
      undefined,
      knownCentralAllocation("hq", "terminal"),
      { knowledge: "known", disposition: "effect_missing" },
    );
  return {
    state,
    input,
    action,
    need,
    ice: input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!,
  };
}

it("does not certify a hypothetical late HQ draw with a missing conditional strength quote", () => {
  const f = lateHqDrawWithConditionalBreaker(true);
  const rig = f.input.playerView.opponent.rig!;
  const source = rig.find((c) => c.definitionId === 713)!;
  const breaker = rig.find((c) => c.definitionId === 711)!;
  expect(f.ice.effectiveRunQuote?.conditionalIcebreakerStrength).toMatchObject({
    sourceCardInstanceIds: [source.instanceId],
    contributions: [
      {
        sourceCardInstanceId: source.instanceId,
        targetCardInstanceId: breaker.instanceId,
        amount: 2,
      },
    ],
  });
  expect(
    conditionalBreakerStrengthsForIce(f.ice, rig).get(breaker.instanceId),
  ).toBe(4);
  const withoutQuote = structuredClone(f.ice);
  delete withoutQuote.effectiveRunQuote!.conditionalIcebreakerStrength;
  expect(() => conditionalBreakerStrengthsForIce(withoutQuote, rig)).toThrow(
    "conditional_icebreaker_strength_quote_missing",
  );
  expect(f.need()).toMatchObject({ serverId: "hq" });
  // The actual draw still uses the real Engine offer, not the hypothetical ICE.
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "corp",
    actionId: f.action.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(result.state.corp.rd).toHaveLength(1);
  const replay = replayEvents(f.state, [result.event]);
  expect(replay.ok).toBe(true);
  expect(hashGameState(replay.state)).toBe(hashGameState(result.state));
  const noSource = lateHqDrawWithConditionalBreaker(false);
  expect(noSource.need()).toBeUndefined();
});
