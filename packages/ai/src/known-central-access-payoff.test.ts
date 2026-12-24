import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import type {
  AiDecisionInput,
  LegalAction,
  PlayerView,
  PublicGameEvent,
  VisibleCard,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import type { BeliefState, RunnerOpponentModel } from "./belief-state";
import {
  evaluateKnownCentralAccessPayoff,
  knownCentralAccessCreditAlternativeFacts,
  hqMemoryInvalidationReasonMatches,
} from "./known-central-access-payoff";

describe("known central access payoff HQ knownness", () => {
  it.each([
    { credits: 3, known: true, hasKnownAccessPayoff: true },
    { credits: 2, known: true, hasKnownAccessPayoff: false },
    { credits: 3, known: false, hasKnownAccessPayoff: false },
  ])(
    "keeps visible root value at the actual trash-money boundary ($credits, $known)",
    ({ credits, known, hasKnownAccessPayoff }) => {
      const root: VisibleCard = known
        ? {
            instanceId: "visible-floodgate",
            definitionId: 626,
            title: "Floodgate",
            type: "upgrade",
            owner: "corp",
            controller: "corp",
            known: true,
            trashCost: 3,
          }
        : { instanceId: "hidden-upgrade", known: false };
      const input = aiInput({
        handCount: 0,
        credits,
        servers: [{ id: "hq", label: "HQ", ice: [], root: [root] }],
      });

      expect(
        knownCentralAccessCreditAlternativeFacts(input, "hq"),
      ).toMatchObject({
        hasKnownAccessPayoff,
      });
    },
  );

  it("suppresses HQ access when the visible HQ count is zero", () => {
    const payoff = evaluateKnownCentralAccessPayoff(
      aiInput({ handCount: 0 }),
      "hq",
      beliefWithHqMemory({
        handCount: 0,
        knownDefinitions: [],
        unknownRestCount: 0,
      }),
    );

    expect(payoff).toMatchObject({
      payoff: "known_low_value",
      knownNoCurrentPayoff: true,
      penalty: 900,
    });
    expect(payoff.reasons).toEqual(
      expect.arrayContaining([
        "hq_empty_no_access_payoff",
        "central_known_no_current_payoff",
      ]),
    );
    expect(payoff.evidence).toEqual(
      expect.arrayContaining([
        "hq_hand_count:0",
        "hq_empty_no_access_payoff:true",
        "hq_run_suppressed_by_empty_hq:true",
      ]),
    );
  });

  it("does not treat ledger-only hidden install candidates as missing HQ memory", () => {
    const payoff = evaluateKnownCentralAccessPayoff(
      aiInput({ handCount: 1 }),
      "hq",
      beliefWithHqMemory({
        handCount: 1,
        knownDefinitions: [],
        unknownRestCount: 0,
        candidateGroups: [
          {
            groupId: "candidate-hidden-ice",
            reason: "hidden_ice_install_candidates",
            sourceEventId: 3,
            serverId: "r1",
            installPlacement: "ice",
            candidateDefinitions: [
              { definitionId: 442, count: 1 },
              { definitionId: 449, count: 1 },
            ],
            candidateCount: 2,
            unknownCandidateCount: 0,
            departureCount: 1,
            basis: ["install_placement:ice"],
          },
        ],
      }),
    );

    expect(payoff.payoff).toBe("unknown");
    expect(payoff.penalty).toBeGreaterThan(0);
    expect(payoff.evidence).not.toContain("hq_hand_memory:none");
    expect(payoff.evidence).toEqual(
      expect.arrayContaining([
        "hq_candidate_group_count:1",
        "hq_unknown_rest_count:0",
        "hq_knownness_payoff:mostly_known_low_value",
      ]),
    );
  });

  it("keeps a high-known low-value HQ hand unknown but penalized", () => {
    const payoff = evaluateKnownCentralAccessPayoff(
      aiInput({ handCount: 5 }),
      "hq",
      beliefWithHqMemory({
        handCount: 5,
        knownDefinitions: [442, 449, 493, 596],
        unknownRestCount: 1,
      }),
    );

    expect(payoff).toMatchObject({
      payoff: "unknown",
      knownNoCurrentPayoff: false,
    });
    expect(payoff.penalty).toBeGreaterThan(0);
    expect(payoff.reasons).toContain("hq_mostly_known_low_value");
    expect(payoff.evidence).toEqual(
      expect.arrayContaining([
        "hq_hand_known_count:4",
        "hq_hand_count:5",
        "hq_known_fraction:0.8",
        "hq_unknown_access_chance_estimate:0.2",
        "hq_knownness_payoff:mostly_known_low_value",
      ]),
    );
  });

  it("shifts unknown central pressure to R&D when HQ is mostly known low-value", () => {
    const input = aiInput({ handCount: 5 });
    const belief = beliefWithHqMemory({
      handCount: 5,
      knownDefinitions: [442, 449, 493, 596],
      unknownRestCount: 1,
    });

    const payoff = evaluateKnownCentralAccessPayoff(input, "rd", belief);

    expect(payoff).toMatchObject({
      payoff: "unknown",
      knownNoCurrentPayoff: false,
      bonus: 260,
    });
    expect(payoff.evidence).toEqual(
      expect.arrayContaining([
        "central_distribution_shift:hq_known_low_value_to_rd",
        "rd_pressure_hq_known_fraction:0.8",
        "corp_visible_fast_advance_support:false",
        "rd_run_boosted_by_hq_knownness_distribution:true",
      ]),
    );
  });

  it("adds visible fast-advance pressure to the R&D distribution signal", () => {
    const input = aiInput({
      handCount: 5,
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        { id: "rd", label: "R&D", ice: [], root: [] },
        {
          id: "r1",
          label: "Remote 1",
          ice: [],
          root: [
            {
              instanceId: "chicago-branch",
              definitionId: 524,
              title: "Chicago Branch",
              owner: "corp",
              controller: "corp",
              type: "asset",
              known: true,
              rezzed: true,
            },
          ],
        },
      ],
    });
    const belief = beliefWithHqMemory({
      handCount: 5,
      knownDefinitions: [442, 449, 493, 596],
      unknownRestCount: 1,
    });

    const payoff = evaluateKnownCentralAccessPayoff(input, "rd", belief);

    expect(payoff.bonus).toBe(360);
    expect(payoff.evidence).toEqual(
      expect.arrayContaining([
        "corp_visible_fast_advance_support:true",
        "rd_distribution_pressure_bonus:360",
      ]),
    );
  });

  it("does not apply the low-value penalty when candidate groups may contain an agenda", () => {
    const payoff = evaluateKnownCentralAccessPayoff(
      aiInput({ handCount: 2 }),
      "hq",
      beliefWithHqMemory({
        handCount: 2,
        knownDefinitions: [596],
        unknownRestCount: 0,
        candidateGroups: [
          {
            groupId: "candidate-hidden-root",
            reason: "hidden_root_install_candidates",
            sourceEventId: 3,
            serverId: "r1",
            installPlacement: "root",
            candidateDefinitions: [
              { definitionId: 588, count: 1 },
              { definitionId: 594, count: 1 },
            ],
            candidateCount: 2,
            unknownCandidateCount: 0,
            departureCount: 1,
            basis: ["install_placement:root"],
          },
        ],
      }),
    );

    expect(payoff).toMatchObject({
      payoff: "unknown",
      penalty: 0,
    });
    expect(payoff.evidence).toContain(
      "hq_knownness_payoff:candidate_possible_payoff",
    );
  });

  it("suppresses a repeated HQ run after the only current HQ card was accessed", () => {
    const hqLook = publicEvent("evt_hq_look", "resolve_choice", 1, {
      actor: "runner",
      actionType: "resolve_choice",
      hiddenZoneAction: "p3_33_private_look",
      privateLookZone: "hq",
      privateLookCount: 2,
      knownHqDefinitionIds: [594, 606],
    });
    const hiddenRootInstall = publicEvent(
      "evt_hidden_install",
      "install_card",
      2,
      {
        actor: "corp",
        actionType: "install_card",
        serverId: "r1",
        installPlacement: "root",
      },
    );
    const currentHqAccess = publicEvent("evt_hq_access", "access_card", 3, {
      actor: "runner",
      actionType: "access_card",
      serverLabel: "HQ",
      cardDefinitionId: 509,
      title: "Overtime Incentives",
    });
    const input = aiInput({
      handCount: 1,
      publicEvents: [hqLook, hiddenRootInstall, currentHqAccess],
    });

    const payoff = evaluateKnownCentralAccessPayoff(input, "hq");

    expect(payoff).toMatchObject({
      payoff: "known_low_value",
      knownNoCurrentPayoff: true,
      penalty: 640,
    });
    expect(payoff.reasons).toEqual(
      expect.arrayContaining([
        "known_hq_hand_low_value",
        "central_known_no_current_payoff",
      ]),
    );
    expect(payoff.evidence).toEqual(
      expect.arrayContaining([
        "central_memory_payoff:known",
        "hq_hand_known_count:1",
        "hq_hand_count:1",
        "hq_all_cards_known:true",
        "hq_unknown_rest_count:0",
        "hq_knownness_payoff:mostly_known_low_value",
        "hq_run_suppressed_by_fully_known_low_value_hand:true",
      ]),
    );
  });

  it("does not keep trashed HQ assets or upgrades as affordable trash payoff", () => {
    const hqLook = publicEvent("evt_hq_look", "resolve_choice", 1, {
      actor: "runner",
      actionType: "resolve_choice",
      hiddenZoneAction: "p3_33_private_look",
      privateLookZone: "hq",
      privateLookCount: 3,
      knownHqDefinitionIds: [120, 509, 552],
    });
    const trashLesley = publicEvent(
      "evt_trash_lesley",
      "trash_accessed_card",
      2,
      {
        actor: "runner",
        actionType: "trash_accessed_card",
        serverLabel: "HQ",
        cardDefinitionId: 120,
        title: "Lesley Major",
      },
    );
    const trashSetup = publicEvent(
      "evt_trash_setup",
      "trash_accessed_card",
      3,
      {
        actor: "runner",
        actionType: "trash_accessed_card",
        serverLabel: "HQ",
        cardDefinitionId: 552,
        title: "Setup!",
      },
    );
    const input = aiInput({
      credits: 6,
      handCount: 1,
      publicEvents: [hqLook, trashLesley, trashSetup],
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        { id: "rd", label: "R&D", ice: [], root: [] },
      ],
      legalActions: [runAction("run-hq", "hq")],
    });

    const payoff = evaluateKnownCentralAccessPayoff(input, "hq");

    expect(payoff).toMatchObject({
      payoff: "known_low_value",
      knownNoCurrentPayoff: true,
    });
    expect(payoff.reasons).toEqual(
      expect.arrayContaining([
        "known_hq_hand_low_value",
        "central_known_no_current_payoff",
      ]),
    );
    expect(payoff.evidence).toEqual(
      expect.arrayContaining([
        "hq_hand_known_count:1",
        "hq_hand_count:1",
        "hq_known_trash_payoff_count:0",
        "central_memory_payoff:known_low_value",
      ]),
    );
    expect(payoff.evidence).not.toContain(
      "central_memory_payoff:trash_affordable",
    );
  });

  it("binds an affordable known HQ trash payoff to its definition and cost", () => {
    const payoff = evaluateKnownCentralAccessPayoff(
      aiInput({ handCount: 2, credits: 4 }),
      "hq",
      beliefWithHqMemory({
        handCount: 2,
        knownDefinitions: [493, 542],
        unknownRestCount: 0,
      }),
    );

    expect(payoff).toMatchObject({
      payoff: "trash_affordable",
      accessFacts: {
        knownTargetDefinitionIds: [542],
        trashBudget: 2,
      },
      knownNoCurrentPayoff: false,
    });
    expect(payoff.evidence).toEqual(
      expect.arrayContaining([
        "hq_known_trash_definition:542",
        "hq_known_trash_cost:2",
        "hq_trash_hit_chance_lower_estimate:0.5",
      ]),
    );
  });

  it.each([
    { alternative: "draw_card", credits: 12, outcome: "known_low_value" },
    { alternative: "gain_credit", credits: 13, outcome: "trash_affordable" },
  ])(
    "prices the same HQ trash again only when a relevant fact changes",
    ({ alternative, credits, outcome }) => {
      const access = publicEvent("hq-dreff-access", "access_card", 2, {
        actor: "runner",
        actionType: "access_card",
        serverId: "hq",
        cardDefinitionId: 570,
      });
      const decline = publicEvent("hq-dreff-decline", "decline_trash", 3, {
        actor: "runner",
        actionType: "decline_trash",
        serverId: "hq",
      });
      const subsequent = publicEvent("runner-action", alternative, 4, {
        actor: "runner",
        actionType: alternative,
      });
      const input = aiInput({
        handCount: 2,
        credits,
        publicEvents: [access, decline, subsequent],
      });
      const belief = beliefWithHqMemory({
        handCount: 2,
        knownDefinitions: [493, 570],
        unknownRestCount: 0,
      });
      const payoff = evaluateKnownCentralAccessPayoff(input, "hq", belief, {
        creditsAfterPath: credits,
        visibleBreakCost: 0,
        economyReserve: 10,
        minimumCreditFloor: 2,
      });
      expect(payoff.payoff).toBe(outcome);
      expect(payoff.evidence).toContain("runner_access_trash_target:570");
      if (outcome === "known_low_value") {
        expect(payoff.reasons).toContain(
          "known_hq_trash_payoff_already_declined",
        );
        expect(payoff.evidence).toContain("runner_access_trash_margin:0");
      } else {
        expect(payoff.evidence).toContain("runner_access_trash_margin:180");
        expect(payoff.evidence).toContain(
          "hq_trash_hit_chance_lower_estimate:0.5",
        );
      }
    },
  );

  it("prices the treasury left by the quoted HQ route rather than the starting pool", () => {
    const input = aiInput({ handCount: 1, credits: 14 });
    const belief = beliefWithHqMemory({
      handCount: 1,
      knownDefinitions: [570],
      unknownRestCount: 0,
    });
    const budget = { economyReserve: 10, minimumCreditFloor: 2 };
    expect(
      evaluateKnownCentralAccessPayoff(input, "hq", belief, {
        ...budget,
        creditsAfterPath: 12,
        visibleBreakCost: 2,
      }).payoff,
    ).toBe("known_low_value");
    expect(
      evaluateKnownCentralAccessPayoff(input, "hq", belief, {
        ...budget,
        creditsAfterPath: 13,
        visibleBreakCost: 1,
      }).payoff,
    ).toBe("trash_affordable");
  });

  it("increases the lower target-hit estimate only with greater access depth", () => {
    const input = aiInput({ handCount: 4, credits: 13 });
    const belief = beliefWithHqMemory({
      handCount: 4,
      knownDefinitions: [493, 570],
      unknownRestCount: 2,
    });
    const budget = {
      creditsAfterPath: 13,
      visibleBreakCost: 0,
      economyReserve: 10,
      minimumCreditFloor: 2,
    };
    expect(
      evaluateKnownCentralAccessPayoff(input, "hq", belief, budget).evidence,
    ).toContain("hq_trash_hit_chance_lower_estimate:0.25");
    expect(
      evaluateKnownCentralAccessPayoff(input, "hq", belief, {
        ...budget,
        baseAccessDepth: 3,
      }).evidence,
    ).toContain("hq_trash_hit_chance_lower_estimate:0.75");
  });

  it("suppresses a repeated R&D run after the Runner declined the known top trash", () => {
    const rdAccess = publicEvent("evt_rd_bbs_access", "access_card", 1, {
      actor: "runner",
      actionType: "access_card",
      serverLabel: "R&D",
      targets: { serverLabel: "R&D" },
      cardDefinitionId: 521,
      title: "BBS Whispering Campaign",
    });
    const declineTrash = publicEvent("evt_rd_bbs_decline", "decline_trash", 2, {
      actor: "runner",
      actionType: "decline_trash",
    });
    const input = aiInput({
      handCount: 1,
      publicEvents: [rdAccess, declineTrash],
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        { id: "rd", label: "R&D", ice: [], root: [] },
      ],
      legalActions: [runAction("run-rd", "rd")],
    });

    const payoff = evaluateKnownCentralAccessPayoff(input, "rd");

    expect(payoff).toMatchObject({
      payoff: "known_low_value",
      knownNoCurrentPayoff: true,
      penalty: 700,
    });
    expect(payoff.reasons).toEqual(
      expect.arrayContaining([
        "known_rnd_top_declined_trash_same_top",
        "central_known_no_current_payoff",
      ]),
    );
    expect(payoff.evidence).toEqual(
      expect.arrayContaining([
        "rnd_freshness:stale_known_same_top",
        "rnd_known_top_definition:521",
        "rnd_known_top_trash_affordable:true",
        "rd_run_suppressed_by_recent_declined_trash:true",
        "central_memory_payoff:known_low_value",
      ]),
    );
  });

  it("does not attribute a later HQ decline to the known R&D top card", () => {
    const input = aiInput({
      handCount: 2,
      credits: 10,
      publicEvents: [
        publicEvent("rd-access", "access_card", 1, {
          actor: "runner",
          actionType: "access_card",
          serverId: "rd",
          cardDefinitionId: 521,
        }),
        publicEvent("hq-access", "access_card", 2, {
          actor: "runner",
          actionType: "access_card",
          serverId: "hq",
          cardDefinitionId: 530,
        }),
        publicEvent("hq-decline", "decline_trash", 3, {
          actor: "runner",
          actionType: "decline_trash",
          serverId: "hq",
        }),
      ],
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        { id: "rd", label: "R&D", ice: [], root: [] },
      ],
      legalActions: [runAction("run-rd", "rd")],
    });
    expect(evaluateKnownCentralAccessPayoff(input, "rd").payoff).toBe(
      "trash_affordable",
    );
  });

  it("suppresses a repeated R&D run when trashing the known top would drain the reserve", () => {
    const rdAccess = publicEvent("evt_rd_bbs_access", "access_card", 1, {
      actor: "runner",
      actionType: "access_card",
      serverLabel: "R&D",
      targets: { serverLabel: "R&D" },
      cardDefinitionId: 521,
      title: "BBS Whispering Campaign",
    });
    const input = aiInput({
      handCount: 1,
      credits: 4,
      publicEvents: [rdAccess],
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        { id: "rd", label: "R&D", ice: [], root: [] },
      ],
      legalActions: [runAction("run-rd", "rd")],
    });

    const payoff = evaluateKnownCentralAccessPayoff(input, "rd");

    expect(payoff).toMatchObject({
      payoff: "trash_unaffordable",
      knownNoCurrentPayoff: true,
      penalty: 700,
    });
    expect(payoff.reasons).toEqual(
      expect.arrayContaining([
        "known_rnd_top_trash_reserve_unsafe",
        "central_known_no_current_payoff",
      ]),
    );
    expect(payoff.evidence).toEqual(
      expect.arrayContaining([
        "rnd_known_top_trash_affordable:true",
        "rnd_known_top_credits_after_trash:0",
        "rnd_known_top_trash_reserve_floor:2",
        "rd_run_suppressed_by_known_trash_reserve:true",
        "central_memory_payoff:trash_unaffordable",
      ]),
    );
  });

  it("suppresses an R&D multiaccess plan when every known accessible card has no payoff", () => {
    const input = aiInput({
      handCount: 1,
      rig: [visibleInstalledRunnerCard(351, "hardware")],
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        { id: "rd", label: "R&D", ice: [], root: [] },
      ],
      legalActions: [runAction("run-rd", "rd")],
    });

    const payoff = evaluateKnownCentralAccessPayoff(
      input,
      "rd",
      beliefWithRndMemory({
        lastKnownAccessEventId: 2,
        knownToRunner: true,
        freshness: "stale_known_same_top",
        knownTopDefinitionId: 596,
        knownTopIsAgenda: false,
        knownSequenceDefinitionIds: [596, 589],
        freshenedByRunnerAccess: false,
        invalidationReasons: [],
      }),
    );

    expect(payoff).toMatchObject({
      payoff: "known_low_value",
      knownNoCurrentPayoff: true,
      penalty: 760,
    });
    expect(payoff.reasons).toEqual(
      expect.arrayContaining([
        "known_rnd_access_sequence_low_value_stale",
        "central_known_no_current_payoff",
      ]),
    );
    expect(payoff.evidence).toEqual(
      expect.arrayContaining([
        "rnd_known_access_depth_estimate:2",
        "rnd_known_sequence_evaluated_count:2",
        "central_memory_payoff:known_low_value",
        "rd_run_suppressed_by_known_sequence_no_payoff:true",
      ]),
    );
    expect(payoff.evidence).not.toContain("central_memory_payoff:access_bonus");
  });

  it("suppresses the match-like repeat run from reconstructed multiaccess memory", () => {
    const accessedDefinitions = [596, 588, 90, 599, 507];
    const publicEvents: PublicGameEvent[] = [];
    let stateVersion = 0;
    for (const [
      accessIndex,
      cardDefinitionId,
    ] of accessedDefinitions.entries()) {
      publicEvents.push(
        publicEvent(`evt_access_${accessIndex}`, "access_card", stateVersion, {
          actor: "runner",
          actionType: "access_card",
          serverId: "rd",
          cardDefinitionId,
          accessIndex,
          effectiveAccessCount: accessedDefinitions.length,
        }),
      );
      stateVersion += 1;
      if (accessIndex === 1 || accessIndex === 3) {
        publicEvents.push(
          publicEvent(
            `evt_steal_${accessIndex}`,
            "steal_agenda",
            stateVersion,
            {
              actor: "runner",
              actionType: "steal_agenda",
              serverId: "rd",
              cardDefinitionId,
              accessIndex,
            },
          ),
        );
        stateVersion += 1;
      }
    }
    publicEvents.push(
      publicEvent("evt_corp_draw", "mandatory_draw", stateVersion, {
        actor: "corp",
        actionType: "mandatory_draw",
        corpRdDrawnToHqCount: 1,
      }),
    );
    const input = aiInput({
      handCount: 1,
      publicEvents,
      rig: [visibleInstalledRunnerCard(351, "hardware")],
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        { id: "rd", label: "R&D", ice: [], root: [] },
      ],
      legalActions: [runAction("run-rd", "rd")],
    });

    const payoff = evaluateKnownCentralAccessPayoff(input, "rd");

    expect(payoff).toMatchObject({
      payoff: "known_low_value",
      knownNoCurrentPayoff: true,
      penalty: 760,
    });
    expect(payoff.evidence).toEqual(
      expect.arrayContaining([
        "rnd_known_access_depth_estimate:2",
        "rnd_known_sequence_evaluated_count:2",
        "central_memory_payoff:known_low_value",
        "rd_run_suppressed_by_known_sequence_no_payoff:true",
      ]),
    );
  });

  it.each([false, true])(
    "publishes the known R&D trash target and cost for multiaccess=%s",
    (multiaccess) => {
      const target = 542;
      const input = aiInput({
        handCount: 1,
        credits: 10,
        rig: multiaccess ? [visibleInstalledRunnerCard(351, "hardware")] : [],
        servers: [{ id: "rd", label: "R&D", ice: [], root: [] }],
        legalActions: [runAction("run-rd", "rd")],
      });
      const payoff = evaluateKnownCentralAccessPayoff(
        input,
        "rd",
        beliefWithRndMemory({
          lastKnownAccessEventId: 2,
          knownToRunner: true,
          freshness: "stale_known_same_top",
          knownTopDefinitionId: multiaccess ? 596 : target,
          knownTopIsAgenda: false,
          knownSequenceDefinitionIds: multiaccess ? [596, target] : [target],
          freshenedByRunnerAccess: false,
          invalidationReasons: [],
        }),
      );
      expect(payoff).toMatchObject({
        payoff: "trash_affordable",
        accessFacts: {
          knownTargetDefinitionIds: [target],
          trashBudget: 2,
        },
      });
    },
  );

  it("keeps R&D multiaccess pressure when the known accessible sequence contains an agenda", () => {
    const input = aiInput({
      handCount: 1,
      rig: [visibleInstalledRunnerCard(351, "hardware")],
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        { id: "rd", label: "R&D", ice: [], root: [] },
      ],
      legalActions: [runAction("run-rd", "rd")],
    });

    const payoff = evaluateKnownCentralAccessPayoff(
      input,
      "rd",
      beliefWithRndMemory({
        lastKnownAccessEventId: 2,
        knownToRunner: true,
        freshness: "stale_known_same_top",
        knownTopDefinitionId: 596,
        knownTopIsAgenda: false,
        knownSequenceDefinitionIds: [596, 588],
        freshenedByRunnerAccess: false,
        invalidationReasons: [],
      }),
    );

    expect(payoff).toMatchObject({
      payoff: "agenda",
      accessFacts: { knownTargetDefinitionIds: [588], trashBudget: "not_applicable" },
      knownNoCurrentPayoff: false,
      score: 520,
      penalty: 0,
    });
    expect(payoff.evidence).toEqual(
      expect.arrayContaining([
        "rnd_known_access_depth_estimate:2",
        "rnd_known_sequence_evaluated_count:2",
        "rnd_known_sequence_agenda_definition:588",
        "central_memory_payoff:agenda",
        "rd_run_boosted_by_known_sequence_agenda:true",
      ]),
    );
  });

  it("does not treat R&D information tools as installed R&D multiaccess", () => {
    const input = aiInput({
      handCount: 1,
      rig: [visibleInstalledRunnerCard(236, "program")],
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        { id: "rd", label: "R&D", ice: [], root: [] },
      ],
      legalActions: [runAction("run-rd", "rd")],
    });

    const payoff = evaluateKnownCentralAccessPayoff(
      input,
      "rd",
      beliefWithRndMemory({
        lastKnownAccessEventId: 2,
        knownToRunner: true,
        freshness: "stale_known_same_top",
        knownTopDefinitionId: 596,
        knownTopIsAgenda: false,
        knownSequenceDefinitionIds: [596, 588],
        freshenedByRunnerAccess: false,
        invalidationReasons: [],
      }),
    );

    expect(payoff).toMatchObject({
      payoff: "known_low_value",
      knownNoCurrentPayoff: true,
      penalty: 640,
    });
    expect(payoff.reasons).toEqual(
      expect.arrayContaining([
        "known_rnd_top_low_value_stale",
        "central_known_no_current_payoff",
      ]),
    );
    expect(payoff.evidence).not.toEqual(
      expect.arrayContaining([
        "rnd_known_access_depth_estimate:2",
        "rnd_known_sequence_agenda_definition:588",
      ]),
    );
  });

  it("matches HQ memory invalidation reasons by exact reason code", () => {
    expect(
      hqMemoryInvalidationReasonMatches(
        "corp_draw_added_unknown_hq_card:evt_1",
        ["corp_draw_added_unknown_hq_card"],
      ),
    ).toBe(true);
    expect(
      hqMemoryInvalidationReasonMatches("shuffle_changed_hq_hand", [
        "shuffle_changed_hq_hand",
      ]),
    ).toBe(true);
    expect(
      [
        "corp_draw_added_unknown_hq_cardish_noise:evt_1",
        "not_corp_installed_hidden_hq_card_noise",
        "shuffle_changed_hq_handish_noise",
      ].some((reason) =>
        hqMemoryInvalidationReasonMatches(reason, [
          "corp_draw_added_unknown_hq_card",
          "corp_installed_hidden_hq_card",
          "shuffle_changed_hq_hand",
        ]),
      ),
    ).toBe(false);
  });
});

function aiInput(params: {
  handCount: number;
  credits?: number;
  rig?: VisibleCard[];
  publicEvents?: PublicGameEvent[];
  legalActions?: LegalAction[];
  servers?: PlayerView["servers"];
}): AiDecisionInput {
  const legalActions = params.legalActions ?? [runAction("run-hq", "hq")];
  const playerView: PlayerView = {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 1,
    side: "runner",
    activeSide: "runner",
    phase: "runner_action_phase",
    timingPoint: "runner_action.main",
    own: {
      identity: visibleIdentity("runner"),
      credits: params.credits ?? 6,
      clicks: 3,
      agendaPoints: 0,
      gripOrHq: [],
      stackOrRdCount: 20,
      heapOrArchives: [],
      scoreArea: [],
      rig: params.rig ?? [],
      maxHandSize: 5,
      tags: 0,
    },
    opponent: {
      identity: visibleIdentity("corp"),
      credits: 5,
      clicks: 3,
      agendaPoints: 0,
      tags: 0,
      handCount: params.handCount,
      maxHandSize: 5,
      deckCount: 20,
      discardCount: 0,
      scoreArea: [],
    },
    servers: params.servers ?? [{ id: "hq", label: "HQ", ice: [], root: [] }],
    publicEvents: params.publicEvents ?? [],
    legalActions,
    winner: null,
    agendaPointsToWin: 7,
  };
  return {
    side: "runner",
    playerView,
    eventTail: params.publicEvents ?? [],
    legalActions,
    difficulty: "normal",
    variationKey: "known-central-hq-knownness-test",
    decisionId: "known-central-hq-knownness-test:runner",
    actionNumber: 1,
    profileId: "runner-ai-test",
  };
}

function publicEvent(
  eventLabel: string,
  type: string,
  stateVersionBefore: number,
  publicPayload: Record<string, unknown>,
): PublicGameEvent {
  return {
    eventId: stateVersionBefore + 2,
    type,
    stateVersionBefore,
    stateVersionAfter: stateVersionBefore + 1,
    stateHashAfter: `hash_${eventLabel}`,
    visibilityClass: "hidden_info_barrier",
    publicPayload,
  } as PublicGameEvent;
}

function beliefWithHqMemory(params: {
  handCount: number;
  knownDefinitions: number[];
  unknownRestCount: number;
  candidateGroups?: RunnerOpponentModel["hqHandMemory"]["ledger"]["candidateGroups"];
}): BeliefState {
  const rndTopFreshness: RunnerOpponentModel["rndTopFreshness"] = {
    knownToRunner: false,
    freshness: "invalidated",
    invalidationReasons: [],
  };
  const safeDefinitions = params.knownDefinitions.map((definitionId) => ({
    definitionId,
    count: 1,
    sourceEventIds: [2],
  }));
  return {
    side: "runner",
    version: "belief-test",
    entries: [],
    assumptions: [],
    uncertainty: [],
    invalidationLog: [],
    eventClassifications: [],
    runnerOpponentModel: {
      corpPlanEstimate: {
        scoring: 0,
        economy: 0,
        protection: 0,
      },
      remoteCardBelief: [],
      unrezzedIceRiskModel: [],
      hqAgendaDensityEstimate: 0,
      rndValueEstimate: 0,
      corpCreditReserveInterpretation: "medium",
      rndTopFreshness,
      knownPositionMemory: [],
      hqHandMemory: {
        handCount: params.handCount,
        knownDefinitions: params.knownDefinitions,
        knownCount: params.knownDefinitions.length,
        allCardsKnown:
          params.knownDefinitions.length === params.handCount &&
          params.unknownRestCount === 0 &&
          (params.candidateGroups?.length ?? 0) === 0,
        sourceEventIds: [2],
        invalidationReasons: [],
        ledger: {
          safeDefinitions,
          possibleDefinitions: [
            ...safeDefinitions,
            ...(params.candidateGroups?.flatMap(
              (group) => group.candidateDefinitions,
            ) ?? []),
          ],
          minimumUnknownCount: params.unknownRestCount,
          informativeAccessEvents: [],
          unknownRestCount: params.unknownRestCount,
          candidateGroups: params.candidateGroups ?? [],
          sourceEventIds: [2],
          invalidationReasons: [],
        },
      },
      hiddenRemoteCandidateMemory: [],
    },
    rndTopFreshness,
    knownPositionMemory: [],
  };
}

function beliefWithRndMemory(
  rndTopFreshness: RunnerOpponentModel["rndTopFreshness"],
): BeliefState {
  const base = beliefWithHqMemory({
    handCount: 0,
    knownDefinitions: [],
    unknownRestCount: 0,
  });
  return {
    ...base,
    runnerOpponentModel: {
      ...base.runnerOpponentModel!,
      rndTopFreshness,
    },
    rndTopFreshness,
  };
}

function runAction(actionId: string, serverId: string): LegalAction {
  return {
    actionId,
    side: "runner",
    type: "start_run",
    label: `Run ${serverId}`,
    source: "basic_action",
    timingPoint: "runner_action.main",
    costs: [{ clicks: 1 }],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 2,
    payload: { serverId },
  };
}

function visibleInstalledRunnerCard(
  definitionId: number,
  type: NonNullable<VisibleCard["type"]>,
): VisibleCard {
  return {
    instanceId: `${definitionId}_installed`,
    definitionId,
    title: String(definitionId),
    owner: "runner",
    controller: "runner",
    type,
    known: true,
  };
}

function visibleIdentity(side: "runner" | "corp"): VisibleCard {
  return {
    instanceId: `${side}-identity`,
    definitionId: ORIGINALSET_DEFAULT_DECKS[side].identity,
    title: `${side} identity`,
    owner: side,
    controller: side,
    type: "identity",
    known: true,
  };
}

describe("known Archives access payoff", () => {
  const operation: VisibleCard = {
    instanceId: "visible-operation",
    known: true,
    definitionId: 514,
    title: "Scorched Earth",
    type: "operation",
    owner: "corp",
    controller: "corp",
  };
  const agenda: VisibleCard = {
    instanceId: "visible-agenda",
    known: true,
    definitionId: 424,
    title: "Priority Requisition",
    type: "agenda",
    owner: "corp",
    controller: "corp",
  };

  it.each([
    { total: 0, revealed: [], payoff: "known_low_value", knownEmpty: true },
    {
      total: 1,
      revealed: [operation],
      payoff: "known_low_value",
      knownEmpty: true,
    },
    { total: 2, revealed: [operation], payoff: "unknown", knownEmpty: false },
    { total: 2, revealed: [agenda], payoff: "agenda", knownEmpty: false },
  ])(
    "keeps the visible result separate from the unseen discard count ($total, $payoff)",
    ({ total, revealed, payoff, knownEmpty }) => {
      const input = aiInput({
        handCount: 4,
        servers: [
          { id: "archives", label: "Archives", ice: [], root: revealed },
        ],
      });
      input.playerView.opponent.discardCount = total;

      const output = evaluateKnownCentralAccessPayoff(input, "archives");

      expect(output).toMatchObject({
        payoff,
        knownNoCurrentPayoff: knownEmpty,
      });
      expect(output.accessFacts).toMatchObject({
        knownTargetDefinitionIds: payoff === "agenda" ? [agenda.definitionId] : [],
        trashBudget: payoff === "unknown" ? "unknown" : "not_applicable",
      });
      if (knownEmpty) expect(output.accessNoveltyRatio).toBe(0);
    },
  );
});
