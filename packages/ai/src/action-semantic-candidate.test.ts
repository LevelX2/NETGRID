import { canonicalCapabilityId, capabilityKey } from "@netgrid/cards";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import type { LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import { buildActionSemanticCandidates } from "./action-semantic-candidate";
import { actionProvidesCredits } from "./actions/action-effect-classification";
import type { AiHintStructuredEffect } from "./hint-ontology";

const droppBreakKey = "icebreaker_abilities_break_subroutine";
const droppBreakId = canonicalCapabilityId(231, capabilityKey(droppBreakKey));
const brokerStoreId = canonicalCapabilityId(366, capabilityKey("store_credits"));
const brokerWithdrawId = canonicalCapabilityId(366, capabilityKey("withdraw_credits"));

const ALL_ACTION_TYPES = [
  "mandatory_draw",
  "gain_credit",
  "draw_card",
  "activated_card_ability",
  "install_card",
  "play_event",
  "play_operation",
  "advance_card",
  "score_agenda",
  "start_run",
  "jack_out",
  "rez_ice",
  "decline_rez",
  "pump_breaker",
  "break_subroutine",
  "continue_run",
  "access_card",
  "steal_agenda",
  "trash_accessed_card",
  "trash_resource",
  "decline_trash",
  "remove_tag",
  "purge_virus_counters",
  "purge_runner_virus_counters",
  "forgo_action",
  "move_to_set_aside",
  "move_to_removed_from_game",
  "return_from_set_aside",
  "change_card_control",
  "stop_restricted_action_sequence",
  "resolve_choice",
  "trigger_ability",
  "end_turn",
] as const satisfies readonly LegalAction["type"][];

describe("buildActionSemanticCandidates", () => {
  it("retains functional effects with distinct counter removal payments", () => {
    const cardId = syntheticCardDefinitionId("hazard-operation");
    const action = legalAction("play_operation", 1, {
      side: "corp",
      source: "hazard-1",
    });
    const effect: AiHintStructuredEffect = {
      kind: "tag",
      timing: "action",
      scope: "runner",
      target: "counter.corporate_hazard",
      counterRemoval: { counterType: "trace_tag_counter", credits: 2, clicks: 1, amount: 1 },
    };
    const moreExpensive = { ...effect, counterRemoval: { ...effect.counterRemoval!, credits: 4 } };
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [action],
      observerSide: "corp",
      stateVersion: 42,
      visibleSourceDefinitionsByInstanceId: { [action.source]: cardId },
      cardSemanticProfilesByDefinitionId: {
        [cardId]: {
          cardId,
          tacticSignals: [],
          functionalEffects: [effect, effect, moreExpensive],
        },
      },
    });
    expect(candidate?.cardContextFunctionalEffects).toEqual([
      effect,
      moreExpensive,
    ]);
  });

  it("refuses to project an actor-private action for the other player", () => {
    const action = legalAction("resolve_choice", 1, {
      side: "corp",
      visibility: "private_to_actor",
    });
    expect(() =>
      buildActionSemanticCandidates({
        legalActions: [action],
        observerSide: "runner",
      }),
    ).toThrow("actor_private_legal_action_projected_for_other_side");
  });

  it("projects Corp board recycling as a targeted non-credit action", () => {
    const action = legalAction("gain_credit", 1, {
      actionId: "corp.recycle.target",
      side: "corp",
      source: "recycler-1",
      payload: {
        cardId: "recycler-1",
        v1951CorpUtilityAbility: "corp_installed_card_to_hq",
        targetCardId: "ambush-1",
      },
    });
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [action],
      observerSide: "corp",
      stateVersion: 42,
      visibleSourceDefinitionsByInstanceId: {
        "recycler-1": syntheticCardDefinitionId("generic-recycler-definition"),
      },
    });

    expect(actionProvidesCredits(action)).toBe(false);
    expect(candidate).toMatchObject({
      semanticActionType: "corp_board.return_installed_card_to_hq",
      sourceCardInstanceId: "recycler-1",
      sourceDefinitionId: syntheticCardDefinitionId("generic-recycler-definition"),
    });
    expect(candidate?.actionTacticSignals).toEqual([
      "board.recycling",
      "hq.corp_installed_card_bounce",
    ]);
    expect(candidate?.actionTacticSignals).not.toContain("economy.gain_credit");
    expect(candidate?.targetContext?.selectedTargets).toContainEqual(
      expect.objectContaining({
        targetId: "ambush-1",
        targetKind: "card",
        targetSide: "corp",
      }),
    );
  });

  it("neutral-projects every LegalAction in the AI036 scenario fixture", () => {
    const actions = ALL_ACTION_TYPES.map((type, index) =>
      legalAction(type, index),
    );

    const candidates = buildActionSemanticCandidates({
      legalActions: actions,
      observerSide: "system",
      stateVersion: 42,
      projectionMode: "neutral_only",
    });

    expect(candidates).toHaveLength(actions.length);
    expect(
      new Set(candidates.map((candidate) => candidate.actionId)).size,
    ).toBe(actions.length);

    for (const [index, candidate] of candidates.entries()) {
      const action = actions[index];
      if (!action) throw new Error(`Missing fixture action at index ${index}`);
      expect(candidate.actionId).toBe(action.actionId);
      expect(candidate.actionType).toBe(action.type);
      expect(candidate.actorSide).toBe(action.side);
      expect(candidate.observerSide).toBe("system");
      expect(candidate.stateVersion).toBe(42);
      expect(candidate.semanticActionType).toBe("unknown");
      expect(candidate.sourceKind).toBe("unknown");
      expect(candidate.abilityBindingMethod).toBe("unresolved");
      expect(candidate.primaryProjectionStatus).toBe("neutral_projected");
      expect(candidate.projectionIssues).toEqual([]);
      expect(candidate.confidence).toBe("none");
      expect(candidate.cardContextSignals).toEqual([]);
      expect(candidate.actionTacticSignals).toEqual([]);
      expect(candidate.strategySupport).toEqual([]);
      expect(candidate.boardContext).toMatchObject({
        source: "ai_decision_input",
        sideSafe: true,
        stateVersion: 42,
        timingPoint: action.timingPoint,
      });
      expect(candidate.boardContext.notes).toEqual(
        expect.arrayContaining([
          "AI036 side-safe decision context projection",
          `action_side:${action.side}`,
          `action_visibility:${action.visibility}`,
        ]),
      );
      expect(candidate.hardGates).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            gateId: "engine_legal_action",
            status: "pass",
          }),
          expect.objectContaining({
            gateId: "hidden_info",
            status: "pass",
          }),
          expect.objectContaining({
            gateId: "runtime_no_effect",
            status: "pass",
          }),
        ]),
      );
    }
  });

  it("keeps LegalAction payload values out of the neutral candidate", () => {
    const [action] = [
      legalAction("play_event", 0, {
        payload: {
          serverId: "hq",
          targetCardId: "secret-unseen-card",
        },
      }),
    ];

    const [candidate] = buildActionSemanticCandidates({
      legalActions: [action],
      projectionMode: "neutral_only",
    });
    if (!candidate) throw new Error("Expected one neutral candidate");

    expect(candidate.legalActionRef.originalPayloadKeys).toEqual([
      "serverId",
      "targetCardId",
    ]);
    expect(candidate.boardContext.source).toBe("not_projected");
    expect(candidate.boardContext.notes).toContain(
      "payload_keys:serverId,targetCardId",
    );
    expect(JSON.stringify(candidate)).not.toContain("secret-unseen-card");
  });

  it("requires canonical structured server ids for run target context", () => {
    const candidates = buildActionSemanticCandidates({
      legalActions: [
        legalAction("start_run", 0, {
          payload: { serverId: "R&D" },
        }),
        legalAction("start_run", 1, {
          payload: { serverId: "rd" },
        }),
      ],
    });

    expect(candidates[0]?.runProjectionSummary).toBeUndefined();
    expect(candidates[0]?.targetContext?.availableTargets).toBeUndefined();
    expect(candidates[1]?.runProjectionSummary).toMatchObject({
      serverId: "rd",
      serverKind: "rd",
    });
    expect(candidates[1]?.targetContext?.selectedTargets).toEqual([
      expect.objectContaining({
        targetId: "rd",
        targetKind: "server",
      }),
    ]);
  });

  it("keeps all legal server options without inventing a selected run target", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("start_run", 0, {
          targetRequirements: [
            {
              id: "server",
              kind: "server",
              side: "corp",
              visibility: "public",
              allowedServers: ["hq", "rd"],
            },
          ],
        }),
      ],
    });

    expect(candidate?.runProjectionSummary).toBeUndefined();
    expect(candidate?.targetContext?.availableTargets?.map(
      ({ targetId }) => targetId,
    )).toEqual(["hq", "rd"]);
  });

  it("preserves each exact target of a multi-subroutine break", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("break_subroutine", 0, {
          payload: {iceId: "visible-ice"}, subroutineIndexes: [0,2],
        }),
      ],
    });

    expect(candidate?.targetContext?.selectedTargets.map(({ targetId }) => targetId))
      .toEqual(["visible-ice:subroutine:0", "visible-ice:subroutine:2"]);
  });

  it("adds controlled basic action semantics without card hints", () => {
    const candidates = buildActionSemanticCandidates({
      legalActions: [
        legalAction("gain_credit", 0, { source: "basic_action" }),
        legalAction("resolve_choice", 1, { source: "game_rule" }),
        legalAction("install_card", 2, {
          source: "card-install-source",
          payload: { placement: "remote" },
        }),
        legalAction("break_subroutine", 3, {
          source: "breaker-source",
          payload: { iceId: "ice-1", subroutineIndex: 0 },
        }),
      ],
    });

    const gainCredit = candidates[0];
    const choice = candidates[1];
    const install = candidates[2];
    const breakSubroutine = candidates[3];
    if (!gainCredit || !choice || !install || !breakSubroutine) {
      throw new Error("Expected four AI037 candidates");
    }

    expect(gainCredit.semanticActionType).toBe("economy.gain_credit");
    expect(gainCredit.sourceKind).toBe("basic_action");
    expect(gainCredit.primaryProjectionStatus).toBe("projected");
    expect(gainCredit.projectionIssues).toEqual([]);

    expect(choice.semanticActionType).toBe("choice.resolve");
    expect(choice.sourceKind).toBe("choice");
    expect(choice.primaryProjectionStatus).toBe("partial_projected");
    expect(choice.projectionIssues).toEqual(["target_context_unavailable"]);

    expect(install.semanticActionType).toBe("install.card");
    expect(install.sourceKind).toBe("card");
    expect(install.sourceCardId).toBe("card-install-source");
    expect(install.primaryProjectionStatus).toBe("partial_projected");
    expect(install.projectionIssues).toEqual(["target_context_unavailable"]);

    expect(breakSubroutine.semanticActionType).toBe("breaker.break_subroutine");
    expect(breakSubroutine.sourceKind).toBe("card");
    expect(breakSubroutine.sourceCardId).toBe("breaker-source");
    expect(breakSubroutine.targetContext?.targetKind).toBe("subroutine");
    expect(breakSubroutine.targetContext?.selectedTargets).toEqual([
      expect.objectContaining({
        targetId: "ice-1:subroutine:0",
        targetKind: "subroutine",
      }),
    ]);
    expect(breakSubroutine.projectionIssues).toEqual(["ability_unresolved"]);
  });

  it("classifies a card action with an explicit immediate general credit gain as economy", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("play_event", 0, {
          source: "livewire",
          payload: {
            cardId: "livewire",
            gainCreditsAmount: 3,
          },
        }),
      ],
    });

    expect(candidate?.semanticActionType).toBe("economy.gain_credit");
    expect(candidate?.economyProjection).toMatchObject({
      kind: "immediate_liquid",
      timing: "immediate",
      creditRestriction: "general",
      netLiquidCreditGain: 3,
    });
  });

  it("does not classify scored shuffle-draw agenda actions as credit economy", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("gain_credit", 1, {
          side: "corp",
          source: "scored-ai-cfo",
          payload: {
            cardId: "scored-ai-cfo",
            agendaAbility: "hq_archives_shuffle_draw",
            drawCardsAmount: 5,
          },
        }),
      ],
    });

    if (!candidate) throw new Error("Expected AI CFO action candidate");
    expect(candidate.semanticActionType).toBe("draw.card");
    expect(candidate.actionTacticSignals).toEqual(
      expect.arrayContaining(["draw.card", "setup.draw", "zone.shuffle_draw"]),
    );
    expect(candidate.actionTacticSignals).not.toContain("economy.basic");
    expect(candidate.actionTacticSignals).not.toContain("economy.recover");
  });

  it("projects the structured Armageddon replacement as a side-safe R&D access decision", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("trigger_ability", 1, {
          side: "runner",
          source: "armageddon-instance",
          timingPoint: "access.resolve_card",
          payload: {
            cardId: "armageddon-instance",
            serverId: "rd",
            successfulRunAccessReplacement:
              "skip_access_add_purgeable_runner_virus_counter",
            counterSide: "corp",
            counterType: "doom",
            counterDelta: 1,
          },
        }),
      ],
      observerSide: "runner",
      stateVersion: 8,
      visibleSourceDefinitionsByInstanceId: {
        "armageddon-instance": 136,
      },
    });

    expect(candidate).toMatchObject({
      semanticActionType: "runner.access_replacement_counter",
      actionTacticSignals: expect.arrayContaining([
        "access_replacement",
        "successful_run",
        "virus.counter_engine",
        "corp.install_punish",
        "virus.purge_tax",
      ]),
      runAccessDecisionModel: {
        serverId: "rd",
        modifiers: expect.arrayContaining([
          "access_replacement",
          "post_run_followup",
        ]),
        hiddenInfoPolicy: "side_safe_visible_only",
      },
    });
    expect(JSON.stringify(candidate)).not.toContain("hidden_rnd_card");
  });

  it("projects the same structured counter access replacement without a known card definition", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("trigger_ability", 1, {
          side: "runner",
          source: "generic-counter-source",
          timingPoint: "access.resolve_card",
          payload: {
            cardId: "generic-counter-source",
            serverId: "rd",
            successfulRunAccessReplacement:
              "skip_access_add_purgeable_runner_virus_counter",
            counterSide: "corp",
            counterType: "pressure",
            counterDelta: 1,
          },
        }),
      ],
      observerSide: "runner",
      stateVersion: 8,
    });

    expect(candidate).toMatchObject({
      sourceCardInstanceId: "generic-counter-source",
      semanticActionType: "runner.access_replacement_counter",
      runAccessDecisionModel: {
        serverId: "rd",
        modifiers: expect.arrayContaining(["access_replacement"]),
      },
    });
  });

  it("does not infer a counter access replacement from ordinary counter fields", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("trigger_ability", 1, {
          side: "runner",
          source: "ordinary-counter-source",
          payload: {
            cardId: "ordinary-counter-source",
            serverId: "rd",
            counterSide: "corp",
            counterType: "doom",
            counterDelta: 1,
          },
        }),
      ],
    });

    expect(candidate?.semanticActionType).not.toBe(
      "runner.access_replacement_counter",
    );
  });

  it("does not classify scored hidden-zone reveal agenda actions as credit economy", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("gain_credit", 1, {
          side: "corp",
          source: "scored-security-directors",
          payload: {
            cardId: "scored-security-directors",
            abilityFamily: "hidden-zone",
            effectKind: "hidden_zone",
            agendaAbility: "v1919_scored_agenda_reveal_rd_top",
          },
        }),
      ],
    });

    if (!candidate) throw new Error("Expected reveal action candidate");
    expect(candidate.semanticActionType).toBe("card_ability.trigger");
    expect(candidate.actionTacticSignals).toEqual(
      expect.arrayContaining(["card_ability.trigger", "zone.reveal"]),
    );
    expect(candidate.actionTacticSignals).not.toContain("economy.basic");
    expect(candidate.actionTacticSignals).not.toContain("economy.recover");
  });

  it.each([
    [
      "move_advancement",
      "score_conversion.move_advancement",
      "corp_counter_transfer",
    ],
    [
      "place_advancement",
      "score_conversion.place_advancement",
      "corp_counter_placement",
    ],
    [
      "gain_action_capacity",
      "score_conversion.gain_action_capacity",
      "corp_extra_action_burst",
    ],
  ] as const)(
    "projects the exact %s LegalAction capability into score-conversion semantics",
    (capability, semanticActionType, tacticSignal) => {
      const [candidate] = buildActionSemanticCandidates({
        legalActions: [
          legalAction("activated_card_ability", 1, {
            side: "corp",
            source: "generic-conversion-source",
            payload: { scoreConversionCapability: capability },
          }),
        ],
      });

      expect(candidate).toMatchObject({
        semanticActionType,
        primaryProjectionStatus: "projected",
        confidence: "high",
      });
      expect(candidate?.actionTacticSignals).toContain(tacticSignal);
      expect(candidate?.actionTacticSignals).toContain("score_window_support");
    },
  );

  it("covers the minimal runtime bridge action families", () => {
    const candidates = buildActionSemanticCandidates({
      legalActions: [
        legalAction("gain_credit", 0, { source: "basic_action" }),
        legalAction("draw_card", 1, { source: "basic_action" }),
        legalAction("start_run", 2, {
          source: "basic_action",
          payload: { serverId: "rd" },
        }),
        legalAction("continue_run", 3, { source: "game_rule" }),
        legalAction("rez_ice", 4, {
          side: "corp",
          source: "game_rule",
          payload: { serverId: "rd" },
        }),
        legalAction("advance_card", 5, {
          side: "corp",
          source: "basic_action",
          payload: { cardId: "installed-agenda" },
        }),
        legalAction("score_agenda", 6, {
          side: "corp",
          source: "game_rule",
          payload: { cardId: "installed-agenda" },
        }),
      ],
    });

    expect(
      candidates.map((candidate) => [
        candidate.actionType,
        candidate.semanticActionType,
        candidate.primaryProjectionStatus,
      ]),
    ).toEqual([
      ["gain_credit", "economy.gain_credit", "projected"],
      ["draw_card", "draw.card", "projected"],
      ["start_run", "run.start", "projected"],
      ["continue_run", "run.continue", "projected"],
      ["rez_ice", "corp_window.rez", "projected"],
      ["advance_card", "score.advance_card", "projected"],
      ["score_agenda", "score.agenda", "projected"],
    ]);

    expect(
      candidates.find((candidate) => candidate.actionType === "start_run")
        ?.targetContext?.selectedTargets,
    ).toEqual([expect.objectContaining({ targetId: "rd" })]);
    expect(
      candidates.find((candidate) => candidate.actionType === "rez_ice")
        ?.targetContext?.selectedTargets,
    ).toEqual([expect.objectContaining({ targetId: "rd" })]);
    expect(
      candidates.find((candidate) => candidate.actionType === "advance_card")
        ?.targetContext?.selectedTargets,
    ).toEqual([expect.objectContaining({ targetId: "installed-agenda" })]);
    expect(
      candidates.find((candidate) => candidate.actionType === "score_agenda")
        ?.targetContext?.selectedTargets,
    ).toEqual([
      expect.objectContaining({
        targetId: "installed-agenda",
        targetKind: "agenda",
      }),
    ]);
    for (const candidate of candidates.slice(2)) {
      expect(candidate.projectionIssues).not.toContain(
        "target_context_unavailable",
      );
    }
  });

  it("classifies every current LegalAction type without strategy or scoring anchors", () => {
    const candidates = buildActionSemanticCandidates({
      legalActions: ALL_ACTION_TYPES.map((type, index) =>
        legalAction(type, index),
      ),
      observerSide: "system",
    });

    expect(candidates).toHaveLength(ALL_ACTION_TYPES.length);
    for (const candidate of candidates) {
      expect(candidate.semanticActionType).not.toBe("unknown");
      expect(candidate.confidence).not.toBe("none");
      expect(candidate.strategySupport).toEqual([]);
      expect(candidate.actionTacticSignals).not.toEqual(
        expect.arrayContaining([
          expect.stringContaining("planWeight"),
          expect.stringContaining("strategy_anchor"),
        ]),
      );
      expect(candidate.cardContextSignals).toEqual([]);
      expect(candidate.hardGates).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            gateId: "runtime_no_effect",
            status: "pass",
          }),
        ]),
      );
    }

    const serialized = JSON.stringify(candidates);
    expect(serialized).not.toContain("planWeight");
    expect(serialized).not.toContain("scoringWeight");
    expect(serialized).not.toContain("selectedActionId");
    expect(
      candidates.find((candidate) => candidate.actionType === "gain_credit")
        ?.actionTacticSignals,
    ).toEqual(expect.arrayContaining(["economy.basic"]));
    expect(
      candidates.find((candidate) => candidate.actionType === "score_agenda")
        ?.actionTacticSignals,
    ).toEqual(expect.arrayContaining(["corp.score_closeout"]));
  });

  it("binds card source and ability only from side-safe LegalAction evidence", () => {
    const candidates = buildActionSemanticCandidates({
      legalActions: [
        legalAction("break_subroutine", 0, {
          source: "breaker-1",
          abilityRef: {
            sourceCardInstanceId: "breaker-1",
            sourceAbilityId: droppBreakId,
          },
          payload: {
            cardId: "breaker-1",
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityId: droppBreakId,
            cardImplementationAbilityKey: droppBreakKey,
          },
        }),
        legalAction("trigger_ability", 1, {
          source: "scored-agenda-1",
          payload: { abilityId: "agenda.when_scored" },
        }),
        legalAction("activated_card_ability", 2, {
          source: "single-ability-card",
        }),
        legalAction("activated_card_ability", 3, {
          source: "ambiguous-card",
          payload: {
            cardImplementationAbility: "activated",
            cardImplementationAbilityIndex: 0,
          },
        }),
      ],
      sideSafeAbilityBindings: [
        {
          actionId: "ai036-2-activated_card_ability",
          sourceCardId: "single-ability-card",
          abilityId: "single.legal.ability",
          method: "single_legal_ability_inferred",
          evidence: ["AI038 test side-safe single legal ability"],
        },
      ],
    });

    const explicit = candidates[0];
    const payload = candidates[1];
    const inferred = candidates[2];
    const unresolved = candidates[3];
    if (!explicit || !payload || !inferred || !unresolved) {
      throw new Error("Expected four AI038 candidates");
    }

    expect(explicit.sourceCardId).toBe("breaker-1");
    expect(explicit.abilityId).toBe(droppBreakId);
    expect(explicit.abilityBindingMethod).toBe("canonical_capability_id");
    expect(explicit.projectionIssues).not.toContain("ability_unresolved");

    expect(payload.sourceCardId).toBe("scored-agenda-1");
    expect(payload.abilityId).toBe("agenda.when_scored");
    expect(payload.abilityBindingMethod).toBe("engine_payload");

    expect(inferred.sourceCardId).toBe("single-ability-card");
    expect(inferred.abilityId).toBe("single.legal.ability");
    expect(inferred.abilityBindingMethod).toBe("single_legal_ability_inferred");

    expect(unresolved.sourceCardId).toBe("ambiguous-card");
    expect(unresolved.abilityId).toBeUndefined();
    expect(unresolved.abilityBindingMethod).toBe("unresolved");
    expect(unresolved.projectionIssues).toContain("ability_unresolved");
  });

  it("projects card implementation primitive payload fields read-only", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("resolve_choice", 0, {
          source: "game_rule",
          visibility: "private_to_actor",
          payload: {
            sourceCardId: "runner-resource-1",
            sourceDefinitionId: 194,
            cardImplementationAbilityId:
              "194:successful_run_before_access:0",
            cardImplementationAbilityKey: "successful_run_before_access:0",
            cardImplementationPrimitiveKind:
              "successful_run_before_access_effect",
            cardImplementationEffectKind: "corp_lose_credits",
          },
        }),
      ],
      observerSide: "runner",
    });
    if (!candidate) throw new Error("Expected primitive payload candidate");

    expect(candidate.sourceKind).toBe("card");
    expect(candidate.sourceCardId).toBe("runner-resource-1");
    expect(candidate.sourceCardInstanceId).toBe("runner-resource-1");
    expect(candidate.sourceDefinitionId).toBe(
      194,
    );
    expect(candidate.abilityId).toBe(
      "194:successful_run_before_access:0",
    );
    expect(candidate.abilityKey).toBe("successful_run_before_access:0");
    expect(candidate.primitiveKind).toBe("successful_run_before_access_effect");
    expect(candidate.effectKind).toBe("corp_lose_credits");
    expect(candidate.abilityBindingMethod).toBe("engine_payload");
    expect(candidate.observerSide).toBe("runner");
    expect(candidate.visibilityScope).toBe("actor_private");
    expect(candidate.actionTacticSignals).toEqual([]);
    expect(candidate.strategySupport).toEqual([]);
    expect(candidate.evidence).toEqual(
      expect.arrayContaining([
        "AI038 source instance bound from LegalAction: runner-resource-1",
        "AI038 source definition bound from LegalAction: 194",
        "AI038 payload cardImplementationAbilityId: 194:successful_run_before_access:0",
        "AI038 payload cardImplementationAbilityKey: successful_run_before_access:0",
        "AI038 payload cardImplementationPrimitiveKind: successful_run_before_access_effect",
        "AI038 payload cardImplementationEffectKind: corp_lose_credits",
      ]),
    );

    const serialized = JSON.stringify(candidate);
    for (const hiddenInfoField of [
      "corpHiddenRndOrder",
      "runnerHiddenStackOrder",
      "hiddenHqCards",
      "actualDeckOrder",
      "actualStackOrder",
      "cardInstances",
      "fullGameState",
      "privatePayload",
    ]) {
      expect(serialized).not.toContain(hiddenInfoField);
    }
    expect(serialized).not.toContain("planWeight");
    expect(serialized).not.toContain("scoringWeight");
  });

  it("projects a declarative program tutor as an exact search action", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("activated_card_ability", 0, {
          source: "short-circuit",
          payload: {
            cardId: "short-circuit",
            sourceDefinitionId: 389,
            cardImplementationEffectKind: "search_stack_to_grip",
            cardImplementationSearchFilter: "program",
          },
        }),
      ],
      observerSide: "runner",
    });

    expect(candidate).toMatchObject({
      semanticActionType: "search.program_to_grip",
      primaryProjectionStatus: "projected",
      confidence: "high",
      actionTacticSignals: ["setup.search"],
      effectTargets: ["setup.program_search"],
    });
    expect(candidate?.projectionIssues).not.toContain("ability_unresolved");
  });

  it("derives card implementation ability binding from source definition and ability key", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("resolve_choice", 0, {
          source: "game_rule",
          payload: {
            sourceCardId: "runner-resource-1",
            sourceDefinitionId: 194,
            cardImplementationAbilityKey: "successful_run_before_access:0",
            cardImplementationPrimitiveKind:
              "successful_run_before_access_effect",
            cardImplementationEffectKind: "corp_lose_credits",
          },
        }),
      ],
      cardSemanticProfilesByDefinitionId: {
        194: {
          cardId: 194,
          tacticSignals: ["card.context.credit_subversion"],
          abilitySemantics: [
            {
              abilityId:
                "194:successful_run_before_access:0",
              tacticSignals: ["economy.corp_credit_denial"],
            },
          ],
        },
      },
    });
    if (!candidate) throw new Error("Expected key-derived ability candidate");

    expect(candidate.sourceKind).toBe("card");
    expect(candidate.sourceDefinitionId).toBe(
      194,
    );
    expect(candidate.abilityId).toBe(
      "194:successful_run_before_access:0",
    );
    expect(candidate.abilityKey).toBe("successful_run_before_access:0");
    expect(candidate.abilityBindingMethod).toBe("engine_payload");
    expect(candidate.cardContextSignals).toEqual([
      "card.context.credit_subversion",
    ]);
    expect(candidate.actionTacticSignals).toContain(
      "economy.corp_credit_denial",
    );
    expect(candidate.evidence).toContain(
      "AI038 payload cardImplementationAbilityKey-derived abilityId: 194:successful_run_before_access:0",
    );
  });

  it("retains typed functional effects when joining card semantics", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("play_event", 0, {
          source: "structured-economy-event",
          payload: {
            sourceDefinitionId: syntheticCardDefinitionId("structured-economy-event"),
          },
        }),
      ],
      cardSemanticProfilesByDefinitionId: {
        [syntheticCardDefinitionId("structured-economy-event")]: {
          cardId: syntheticCardDefinitionId("structured-economy-event"),
          tacticSignals: ["economy.card"],
          functionalEffects: [
            {
              kind: "finite_economy_pool",
              timing: "action",
              scope: "runner",
              resource: "credits",
              amountKind: "all_available",
              economyMode: "fixed_pool",
              finite: true,
              repeatable: true,
            },
          ],
        },
      },
    });

    expect(candidate?.functionalEffects).toEqual([
      {
        kind: "finite_economy_pool",
        timing: "action",
        scope: "runner",
        resource: "credits",
        amountKind: "all_available",
        economyMode: "fixed_pool",
        finite: true,
        repeatable: true,
      },
    ]);
    expect(candidate?.cardContextFunctionalEffects).toEqual(
      candidate?.functionalEffects,
    );
  });

  it("binds delayed effects caused by a played event to that play action", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("play_event", 0, {
          source: "generic-bypass-event-instance",
          payload: { sourceDefinitionId: syntheticCardDefinitionId("generic-bypass-event") },
        }),
      ],
      cardSemanticProfilesByDefinitionId: {
        [syntheticCardDefinitionId("generic-bypass-event")]: {
          cardId: syntheticCardDefinitionId("generic-bypass-event"),
          tacticSignals: [],
          functionalEffects: [
            {
              kind: "future_run_effect",
              timing: "action",
              scope: "server",
              target: "make_run",
            },
            {
              kind: "future_encounter_effect",
              timing: "during_run",
              scope: "ice",
              target: "bypass_chosen_ice",
            },
          ],
        },
      },
    });

    expect(candidate?.functionalEffects).toEqual([
      {
        kind: "future_run_effect",
        timing: "action",
        scope: "server",
        target: "make_run",
      },
      {
        kind: "future_encounter_effect",
        timing: "during_run",
        scope: "ice",
        target: "bypass_chosen_ice",
      },
    ]);
  });

  it("projects a complete Engine fort-run follow-up quote onto the exact action", () => {
    const action = legalAction("rez_card", 1, {
      actionId: "rez-generic-fort-support",
      source: "generic-fort-support-instance",
      costs: [{ credits: 1 }],
      payload: {
        sourceDefinitionId: syntheticCardDefinitionId("generic-fort-support"),
        cardImplementationFortRunRezSupportQuoteSchemaVersion:
          "corp-fort-run-rez-support-quote-v1",
        cardImplementationFortRunRezSupportQuoteKind:
          "install_hq_ice_innermost_after_successful_run",
        cardImplementationFortRunRezSupportQuoteComplete: true,
        cardImplementationFortRunRezSupportQuoteSourceCardInstanceId:
          "generic-fort-support-instance",
        cardImplementationFortRunRezSupportQuoteTargetServerId: "r1",
        cardImplementationFortRunRezSupportQuoteStateVersion: 43,
        cardImplementationFortRunRezSupportQuoteActionId:
          "rez-generic-fort-support",
        cardImplementationFortRunRezSupportQuoteRezCredits: 1,
        cardImplementationFortRunRezSupportQuoteFollowupCredits: 2,
        cardImplementationFortRunRezSupportQuoteInstallCredits: 2,
        cardImplementationFortRunRezSupportQuoteTotalCredits: 3,
        cardImplementationFortRunRezSupportQuoteTotalCreditsPayable: true,
        cardImplementationFortRunRezSupportQuoteHasOwnHqIce: true,
      },
    });
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [action],
      stateVersion: 43,
      visibleSourceDefinitionsByInstanceId: {
        "generic-fort-support-instance": syntheticCardDefinitionId("generic-fort-support"),
      },
    });

    expect(candidate?.conditionalDefenseFollowupQuote).toMatchObject({
      schemaVersion: "conditional-defense-followup-quote-v1",
      sourceCardInstanceId: "generic-fort-support-instance",
      targetServerId: "r1",
      actionId: "rez-generic-fort-support",
      stateVersion: 43,
      rezCredits: 1,
      followupCredits: 2,
      totalCredits: 3,
      totalCreditsPayable: true,
    });
  });

  it("keeps multi-ability card effects as context until the action effect is exactly bound", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("activated_card_ability", 0, {
          source: "multi-ability-card-instance",
          payload: {
            sourceDefinitionId: syntheticCardDefinitionId("multi-ability-card"),
          },
        }),
      ],
      cardSemanticProfilesByDefinitionId: {
        [syntheticCardDefinitionId("multi-ability-card")]: {
          cardId: syntheticCardDefinitionId("multi-ability-card"),
          tacticSignals: [],
          functionalEffects: [
            {
              kind: "damage",
              timing: "action",
              scope: "runner",
              resource: "net_damage",
              amount: 2,
            },
          ],
          abilitySemantics: [
            { abilityId: "multi-ability-card:first", tacticSignals: [] },
            { abilityId: "multi-ability-card:second", tacticSignals: [] },
          ],
        },
      },
    });

    expect(candidate?.abilityBindingMethod).toBe("unresolved");
    expect(candidate?.functionalEffects).toBeUndefined();
    expect(candidate?.cardContextFunctionalEffects).toEqual([
      {
        kind: "damage",
        timing: "action",
        scope: "runner",
        resource: "net_damage",
        amount: 2,
      },
    ]);
  });

  it("binds only the functional effects declared for the exact engine ability", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("activated_card_ability", 0, {
          source: "bound-multi-ability-instance",
          payload: {
            sourceDefinitionId: syntheticCardDefinitionId("bound-multi-ability-card"),
            abilityId: "bound-multi-ability-card:draw",
          },
        }),
      ],
      cardSemanticProfilesByDefinitionId: {
        [syntheticCardDefinitionId("bound-multi-ability-card")]: {
          cardId: syntheticCardDefinitionId("bound-multi-ability-card"),
          tacticSignals: [],
          functionalEffects: [
            { kind: "draw", timing: "action", scope: "runner" },
            { kind: "damage", timing: "action", scope: "runner" },
          ],
          abilitySemantics: [
            {
              abilityId: "bound-multi-ability-card:draw",
              tacticSignals: [],
              functionalEffects: [
                { kind: "draw", timing: "action", scope: "runner" },
              ],
            },
            {
              abilityId: "bound-multi-ability-card:damage",
              tacticSignals: [],
              functionalEffects: [
                { kind: "damage", timing: "action", scope: "runner" },
              ],
            },
          ],
        },
      },
    });

    expect(candidate?.abilityBindingMethod).toBe("engine_payload");
    expect(candidate?.functionalEffects).toEqual([
      { kind: "draw", timing: "action", scope: "runner" },
    ]);
  });

  it("projects target context only from selected or engine-provided targets", () => {
    const candidates = buildActionSemanticCandidates({
      legalActions: [
        legalAction("trash_accessed_card", 0, {
          targetRequirements: [
            {
              id: "accessed",
              kind: "card",
              side: "corp",
              zoneScope: ["remote"],
              visibility: "known_to_actor",
            },
          ],
        }),
        legalAction("start_run", 1, {
          targetRequirements: [
            {
              id: "server",
              kind: "server",
              side: "corp",
              visibility: "public",
            },
          ],
        }),
        legalAction("install_card", 2, {
          targetRequirements: [
            {
              id: "host",
              kind: "card",
              side: "runner",
              visibility: "known_to_actor",
            },
          ],
        }),
        legalAction("trash_resource", 3, {
          targetRequirements: [
            {
              id: "hidden-resource",
              kind: "card",
              side: "runner",
              visibility: "engine_only",
            },
          ],
        }),
        legalAction("resolve_choice", 4, {
          choiceRequirements: [
            {
              choiceId: "actor-private-choice",
              minSelections: 1,
              maxSelections: 1,
              optionIds: ["choice_option_keep", "choice_option_discard"],
            },
          ],
          payload: {
            choiceVisibility: "hidden_info_barrier",
            secretChoiceLabel: "unprojected private option label",
          },
        }),
      ],
      selectedTargetsByActionId: {
        "ai036-0-trash_accessed_card": {
          accessed: "remote-card-1",
        },
      },
      availableTargetsByActionId: {
        "ai036-1-start_run": [
          {
            targetId: "hq",
            targetKind: "server",
            targetSide: "corp",
            evidence: ["AI039 test engine-provided legal server"],
          },
        ],
        "ai036-3-trash_resource": [
          {
            targetId: "hidden-resource-card",
            targetKind: "resource",
            targetSide: "runner",
            targetTitle: "Hidden Resource",
            evidence: ["AI039 test hidden engine-only target"],
          },
        ],
      },
    });

    const selected = candidates[0];
    const available = candidates[1];
    const unavailable = candidates[2];
    const hiddenBlocked = candidates[3];
    const choiceOptions = candidates[4];
    if (
      !selected ||
      !available ||
      !unavailable ||
      !hiddenBlocked ||
      !choiceOptions
    ) {
      throw new Error("Expected five AI039 candidates");
    }

    expect(selected.targetContext?.selectedTargets).toEqual([
      expect.objectContaining({
        targetId: "remote-card-1",
        targetKind: "card",
        targetSide: "corp",
      }),
    ]);
    expect(selected.targetContext?.availableTargetsStatus).toBe(
      "not_available",
    );
    expect(selected.primaryProjectionStatus).toBe("projected");
    expect(selected.projectionIssues).not.toContain(
      "target_context_unavailable",
    );

    expect(available.targetContext?.availableTargetsStatus).toBe(
      "engine_provided",
    );
    expect(available.targetContext?.availableTargets).toEqual([
      expect.objectContaining({ targetId: "hq", targetKind: "server" }),
    ]);

    expect(unavailable.targetContext?.availableTargetsStatus).toBe(
      "target_context_unavailable",
    );
    expect(unavailable.projectionIssues).toContain(
      "target_context_unavailable",
    );

    expect(hiddenBlocked.targetContext?.selectedTargets).toEqual([]);
    expect(hiddenBlocked.targetContext?.hiddenInfoPolicy).toBe(
      "hidden_info_blocked",
    );
    expect(hiddenBlocked.primaryProjectionStatus).toBe("hidden_info_blocked");
    expect(hiddenBlocked.projectionIssues).toContain("hidden_info_blocked");
    expect(hiddenBlocked.targetContext?.availableTargets).toBeUndefined();
    expect(JSON.stringify(hiddenBlocked)).not.toContain("hidden-resource-card");
    expect(JSON.stringify(hiddenBlocked)).not.toContain("Hidden Resource");

    expect(choiceOptions.targetContext?.targetKind).toBe("choice");
    expect(choiceOptions.targetContext?.availableTargetsStatus).toBe(
      "engine_provided",
    );
    expect(choiceOptions.primaryProjectionStatus).toBe("projected");
    expect(choiceOptions.targetContext?.availableTargets).toEqual([
      {
        targetId: "choice_option_discard",
        targetKind: "choice",
        targetSide: "runner",
        evidence: ["AI039 legal ChoiceRequirement option id"],
      },
      {
        targetId: "choice_option_keep",
        targetKind: "choice",
        targetSide: "runner",
        evidence: ["AI039 legal ChoiceRequirement option id"],
      },
    ]);
    expect(choiceOptions.projectionIssues).not.toContain(
      "target_context_unavailable",
    );
    expect(JSON.stringify(choiceOptions)).not.toContain(
      "unprojected private option label",
    );
  });

  it("projects new_remote as a side-safe install target", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("install_card", 0, {
          side: "corp",
          source: "corp-install-source",
          payload: {
            serverId: "new_remote",
            placement: "ice",
          },
        }),
      ],
      observerSide: "corp",
      stateVersion: 42,
    });

    expect(candidate?.targetContext?.selectedTargets).toEqual([
      expect.objectContaining({
        targetId: "new_remote",
        targetKind: "server",
        targetSide: "corp",
      }),
    ]);
    expect(candidate?.projectionIssues).not.toContain(
      "target_context_unavailable",
    );
  });

  it("projects side-safe target metadata and target constraints for trash targets", () => {
    const candidates = buildActionSemanticCandidates({
      legalActions: [
        legalAction("play_operation", 0, {
          side: "corp",
          source: "power-grid-overload-instance",
          payload: {
            hardwareTrashByCounterTrashCount: 1,
            eligibleHardwareCount: 2,
          },
          targetRequirements: [
            {
              id: "hardware",
              kind: "card",
              side: "runner",
              visibility: "public",
            },
          ],
        }),
        legalAction("trash_resource", 1, {
          side: "corp",
          payload: { cardId: "runner-resource-1" },
        }),
        legalAction("activated_card_ability", 2, {
          side: "runner",
          source: "program-search-instance",
          targetRequirements: [
            {
              id: "program",
              kind: "card",
              side: "runner",
              visibility: "known_to_actor",
            },
          ],
        }),
      ],
      availableTargetsByActionId: {
        "ai036-0-play_operation": [
          {
            targetId: "rd-interface-1",
            targetKind: "hardware",
            targetSide: "runner",
            targetDefinitionId: 351,
            targetTitle: "R&D Interface",
            targetSubtypes: ["interface"],
            targetConstraints: ["not_cybernetics"],
            evidence: ["P5 side-safe visible hardware target"],
          },
        ],
        "ai036-2-activated_card_ability": [
          {
            targetId: "decoder-1",
            targetKind: "program",
            targetSide: "runner",
            targetDefinitionId: 591,
            targetTitle: "Simple Decoder",
            targetSubtypes: ["icebreaker", "decoder"],
            evidence: ["P5 side-safe visible program target"],
          },
        ],
      },
    });

    const hardwareTrash = candidates[0];
    const resourceTrash = candidates[1];
    const programTarget = candidates[2];
    if (!hardwareTrash || !resourceTrash || !programTarget) {
      throw new Error("Expected three P5 target-context candidates");
    }

    expect(hardwareTrash.targetContext?.availableTargets).toEqual([
      expect.objectContaining({
        targetId: "rd-interface-1",
        targetKind: "hardware",
        targetDefinitionId: 351,
        targetTitle: "R&D Interface",
        targetSubtypes: ["interface"],
        targetConstraints: ["not_cybernetics"],
      }),
    ]);
    expect(hardwareTrash.targetContext?.targetConstraintResults).toEqual([
      expect.objectContaining({
        constraintId: "not_cybernetics",
        status: "pass",
      }),
    ]);
    expect(hardwareTrash.projectionIssues).not.toContain(
      "target_context_unavailable",
    );

    expect(resourceTrash.targetContext?.selectedTargets).toEqual([
      expect.objectContaining({
        targetId: "runner-resource-1",
        targetKind: "resource",
        targetSide: "runner",
      }),
    ]);
    expect(programTarget.targetContext?.availableTargets).toEqual([
      expect.objectContaining({
        targetId: "decoder-1",
        targetKind: "program",
        targetDefinitionId: 591,
      }),
    ]);
  });

  it("normalizes action cost and timing profiles without scoring", () => {
    const candidates = buildActionSemanticCandidates({
      legalActions: [
        legalAction("gain_credit", 0, {
          side: "runner",
          timingPoint: "runner_action.main",
          costs: [{ clicks: 1 }],
        }),
        legalAction("rez_ice", 1, {
          side: "corp",
          timingPoint: "run.encounter_ice",
          costs: [{ credits: 3 }],
          payload: {
            variableRezKind: "paid_end_the_run_subroutines",
            variableRezValue: 2,
            variableRezAdditionalCost: 1,
          },
        }),
        legalAction("end_turn", 2, {
          side: "corp",
          timingPoint: "corp_action.main",
          costs: [],
        }),
        legalAction("resolve_choice", 3, {
          side: "corp",
          source: "game_rule",
          timingPoint: "corp_action.main",
          payload: {
            cardImplementationPrimitiveKind:
              "score_install_hq_cards_into_new_remote_then_rez",
            cardImplementationAbilityKey: "hq_to_new_remote_install_rez:0",
            cardImplementationTemporaryCreditBudget: 10,
            temporaryCreditsProvided: 10,
            temporaryCreditsSpent: 9,
            temporaryCreditsRemaining: 1,
            temporaryCreditsReturned: 1,
            corpCreditsSpent: 0,
            hiddenZoneAction: "v1922_data_fort_reclamation_rez_sequence",
          },
        }),
        legalAction("trigger_ability", 4, {
          side: "runner",
          source: "hidden-resource-source",
          timingPoint: "access.resolve_card",
          payload: {
            cardImplementationPrimitiveKind:
              "successful_run_before_access_effect",
            cardImplementationCostKind: "reveal_and_tap_source",
            publicRevealKind: "reveal",
            sourceTapped: true,
          },
        }),
        legalAction("play_event", 5, {
          side: "runner",
          source: "runner-self-damage-event",
          payload: {
            damageType: "core",
            damageAmount: 2,
            unpreventableDamage: true,
            tagAmount: 1,
            badPublicityAdded: 1,
          },
        }),
        legalAction("play_operation", 6, {
          side: "corp",
          source: "corp-damage-operation",
          payload: {
            damageType: "meat",
            damageAmount: 3,
          },
        }),
      ],
    });

    const gainCredit = candidates[0];
    const rezIce = candidates[1];
    const endTurn = candidates[2];
    const dataFortSequence = candidates[3];
    const revealTap = candidates[4];
    const runnerSelfDamage = candidates[5];
    const corpDamage = candidates[6];
    if (
      !gainCredit ||
      !rezIce ||
      !endTurn ||
      !dataFortSequence ||
      !revealTap ||
      !runnerSelfDamage ||
      !corpDamage
    ) {
      throw new Error("Expected seven AI040 candidates");
    }

    expect(gainCredit.costProfile).toMatchObject({
      clickCost: 1,
      paidBy: "runner",
      beneficiary: "runner",
      costKnownStatus: "known",
    });
    expect(gainCredit.timingProfile).toMatchObject({
      phase: "runner_action_phase",
      turnSide: "runner",
      window: "runner_action.main",
    });

    expect(rezIce.costProfile).toMatchObject({
      creditCost: 3,
      costKnownStatus: "known",
      variableCost: {
        kind: "rez_cost",
        min: 1,
        chosen: 2,
      },
    });
    expect(rezIce.costProfile.additionalCosts).toEqual([
      "variableRezKind",
      "variableRezAdditionalCost",
      "variableRezValue",
    ]);
    expect(rezIce.timingProfile).toMatchObject({
      phase: "run",
      window: "run.encounter_ice",
      runPhase: "run.encounter_ice",
      encounterPhase: "encounter_ice",
      rezWindow: true,
    });

    expect(endTurn.costProfile).toMatchObject({
      costKnownStatus: "known",
      clickCost: 0,
      creditCost: 0,
    });
    expect(endTurn.timingProfile).toMatchObject({
      phase: "corp_action_phase",
      turnSide: "corp",
      window: "corp_action.main",
    });

    expect(dataFortSequence.costProfile).toMatchObject({
      creditCost: 0,
      costKnownStatus: "known",
      temporaryCredits: {
        budget: 10,
        provided: 10,
        spent: 9,
        remaining: 1,
        returned: 1,
      },
    });
    expect(dataFortSequence.costProfile.additionalCosts).toEqual(
      expect.arrayContaining([
        "cardImplementationTemporaryCreditBudget",
        "temporaryCreditsProvided",
        "temporaryCreditsSpent",
        "temporaryCreditsRemaining",
        "temporaryCreditsReturned",
      ]),
    );
    expect(dataFortSequence.timingProfile).toMatchObject({
      phase: "corp_action_phase",
      scoreWindow: true,
    });

    expect(revealTap.costProfile).toMatchObject({
      tapCost: true,
      revealCost: true,
      costKnownStatus: "known",
    });
    expect(revealTap.costProfile.additionalCosts).toEqual(
      expect.arrayContaining([
        "cardImplementationCostKind",
        "publicRevealKind",
        "sourceTapped",
      ]),
    );
    expect(revealTap.timingProfile).toMatchObject({
      phase: "run",
      accessPhase: true,
      responseWindow: true,
    });

    expect(runnerSelfDamage.costProfile).toMatchObject({
      selfDamage: [{ type: "core", amount: 2 }],
      selfTag: 1,
      costKnownStatus: "known",
    });
    expect(runnerSelfDamage.costProfile.additionalCosts).toEqual(
      expect.arrayContaining([
        "damageType",
        "damageAmount",
        "unpreventableDamage",
        "tagAmount",
        "badPublicityAdded",
      ]),
    );

    expect(corpDamage.costProfile.selfDamage).toBeUndefined();
    expect(corpDamage.costProfile).toMatchObject({
      costKnownStatus: "known",
      clickCost: 0,
      creditCost: 0,
    });
  });

  it("joins card semantics only when source and ability binding are side-safe", () => {
    const candidates = buildActionSemanticCandidates({
      legalActions: [
        legalAction("activated_card_ability", 0, {
          source: "single-ability-instance",
          payload: { sourceDefinitionId: syntheticCardDefinitionId("single-ability-card") },
          targetRequirements: [
            {
              id: "target",
              kind: "card",
              side: "runner",
              visibility: "known_to_actor",
            },
          ],
        }),
        legalAction("activated_card_ability", 1, {
          source: "multi-ability-instance",
          payload: { sourceCardDefinitionId: syntheticCardDefinitionId("multi-ability-card") },
        }),
        legalAction("trigger_ability", 2, {
          source: "multi-ability-bound-instance",
          payload: {
            cardId: "multi-ability-bound-instance",
            sourceDefinitionId: 366,
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityId: brokerWithdrawId,
            cardImplementationAbilityKey: "withdraw_credits",
          },
          abilityRef: {
            sourceCardInstanceId: "multi-ability-bound-instance",
            sourceAbilityId: brokerWithdrawId,
          },
        }),
      ],
      selectedTargetsByActionId: {
        "ai036-0-activated_card_ability": {
          target: "runner-card-1",
        },
      },
      sideSafeAbilityBindings: [
        {
          actionId: "ai036-0-activated_card_ability",
          sourceCardId: "single-ability-instance",
          sourceDefinitionId: syntheticCardDefinitionId("single-ability-card"),
          abilityId: "ability.single",
          method: "single_legal_ability_inferred",
          evidence: ["AI041 test single ability binding"],
        },
      ],
      cardSemanticProfilesByDefinitionId: {
        [syntheticCardDefinitionId("single-ability-card")]: {
          cardId: syntheticCardDefinitionId("single-ability-card"),
          tacticSignals: ["card.context.economy"],
          abilitySemantics: [
            {
              abilityId: "ability.single",
              tacticSignals: ["economy.burst"],
              strategySupport: [
                {
                  strategyId: "runner.rig_setup",
                  role: "support",
                  confidence: "medium",
                  evidence: "AI041 test support",
                },
              ],
              targetProfileMatches: [
                {
                  targetProfileId: "tp.runner_card",
                  status: "unknown",
                  issues: [],
                  evidence: ["AI041 test target profile"],
                },
              ],
            },
          ],
        },
        [syntheticCardDefinitionId("multi-ability-card")]: {
          cardId: syntheticCardDefinitionId("multi-ability-card"),
          tacticSignals: ["card.context.multi", "access.payoff"],
          abilitySemantics: [
            { abilityId: "ability.a", tacticSignals: ["draw.card"] },
            { abilityId: "ability.b", tacticSignals: ["economy.gain"] },
          ],
        },
        366: {
          cardId: 366,
          tacticSignals: ["card.context.bound", "damage.payoff"],
          abilitySemantics: [
            { abilityId: "ability.a", tacticSignals: ["draw.card"] },
            {
              abilityId: brokerWithdrawId,
              tacticSignals: ["tag.remove"],
            },
          ],
        },
      },
    });

    const single = candidates[0];
    const unresolved = candidates[1];
    const explicit = candidates[2];
    if (!single || !unresolved || !explicit) {
      throw new Error("Expected three AI041 candidates");
    }

    expect(single.sourceCardInstanceId).toBe("single-ability-instance");
    expect(single.sourceDefinitionId).toBe(syntheticCardDefinitionId("single-ability-card"));
    expect(single.cardContextSignals).toEqual(["card.context.economy"]);
    expect(single.actionTacticSignals).toEqual(["economy.burst"]);
    expect(single.strategySupport).toEqual([
      expect.objectContaining({ strategyId: "runner.rig_setup" }),
    ]);
    expect(single.targetContext?.targetProfileMatches).toEqual([
      expect.objectContaining({ targetProfileId: "tp.runner_card" }),
    ]);

    expect(unresolved.sourceCardInstanceId).toBe("multi-ability-instance");
    expect(unresolved.sourceDefinitionId).toBe(syntheticCardDefinitionId("multi-ability-card"));
    expect(unresolved.cardContextSignals).toEqual(["card.context.multi"]);
    expect(unresolved.actionTacticSignals).toEqual([]);
    expect(unresolved.compatibilitySignals).toContain("access.payoff");
    expect(unresolved.projectionIssues).toContain("ability_unresolved");

    expect(explicit.sourceCardInstanceId).toBe("multi-ability-bound-instance");
    expect(explicit.sourceDefinitionId).toBe(366);
    expect(explicit.cardContextSignals).toEqual(["card.context.bound"]);
    expect(explicit.actionTacticSignals).toEqual(["tag.remove"]);
    expect(explicit.compatibilitySignals).toContain("damage.payoff");
    expect(explicit.projectionIssues).not.toContain("ability_unresolved");
  });

  it("does not materialize TargetProfile matches without legal target evidence", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("activated_card_ability", 0, {
          source: "profile-only-instance",
          payload: {
            cardId: "profile-only-instance",
            sourceDefinitionId: 366,
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityId: brokerStoreId,
            cardImplementationAbilityKey: "store_credits",
          },
          abilityRef: {
            sourceCardInstanceId: "profile-only-instance",
            sourceAbilityId: brokerStoreId,
          },
        }),
      ],
      cardSemanticProfilesByDefinitionId: {
        366: {
          cardId: 366,
          tacticSignals: [],
          abilitySemantics: [
            {
              abilityId: brokerStoreId,
              tacticSignals: [],
              targetProfileMatches: [
                {
                  targetProfileId: "tp.profile_only_remote",
                  status: "matched",
                  issues: [],
                  evidence: [
                    "Profile-only target classification must stay diagnostic",
                  ],
                },
              ],
            },
          ],
        },
      },
    });

    if (!candidate) throw new Error("Expected profile-only target candidate");
    const targetContextGate = candidate.hardGates.find(
      (gate) => gate.gateId === "target_context",
    );

    expect(candidate.sourceDefinitionId).toBe(366);
    expect(candidate.targetContext).toBeUndefined();
    expect(targetContextGate?.status).toBe("not_applicable");
    expect(candidate.projectionIssues).not.toContain(
      "target_context_unavailable",
    );
    expect(JSON.stringify(candidate)).not.toContain("tp.profile_only_remote");
  });

  it("keeps compatibility-only card signals out of action tactic matching", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("activated_card_ability", 0, {
          source: "compat-instance",
          payload: { sourceDefinitionId: syntheticCardDefinitionId("compat-card") },
        }),
      ],
      cardSemanticProfilesByDefinitionId: {
        [syntheticCardDefinitionId("compat-card")]: {
          cardId: syntheticCardDefinitionId("compat-card"),
          tacticSignals: ["economy.card"],
          compatibilitySignals: [
            "role:economy",
            "plan_role:runner_setup",
            "line_support:runner.rig_first",
          ],
        },
      },
    });

    if (!candidate) throw new Error("Expected compatibility candidate");
    expect(candidate.actionTacticSignals).toEqual(["economy.card"]);
    expect(candidate.cardContextSignals).toEqual([]);
    expect(candidate.compatibilitySignals).toEqual([
      "role:economy",
      "plan_role:runner_setup",
      "line_support:runner.rig_first",
    ]);
    expect(candidate.actionTacticSignals).not.toContain("role:economy");
    expect(candidate.cardContextSignals).not.toContain(
      "line_support:runner.rig_first",
    );
  });

  it("keeps profile tactic signal buckets separated by structured membership", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("activated_card_ability", 0, {
          source: "bucket-instance",
          payload: { sourceDefinitionId: syntheticCardDefinitionId("bucket-card") },
        }),
      ],
      cardSemanticProfilesByDefinitionId: {
        [syntheticCardDefinitionId("bucket-card")]: {
          cardId: syntheticCardDefinitionId("bucket-card"),
          tacticSignals: [
            "card.context.economy",
            "card.context.economy:action",
            "run.access",
          ],
          compatibilitySignals: ["line_support:runner.setup"],
        },
      },
    });

    if (!candidate) throw new Error("Expected bucket candidate");
    expect(candidate.cardContextSignals).toEqual([
      "card.context.economy",
      "card.context.economy:action",
    ]);
    expect(candidate.actionTacticSignals).toEqual(["run.access"]);
    expect(candidate.compatibilitySignals).toEqual([
      "line_support:runner.setup",
    ]);
  });

  it("prefers sourceCardInstanceId over the legacy sourceCardId binding alias", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("activated_card_ability", 0, {
          source: "preferred-instance",
          payload: { sourceDefinitionId: syntheticCardDefinitionId("preferred-card") },
        }),
      ],
      sideSafeAbilityBindings: [
        {
          actionId: "ai036-0-activated_card_ability",
          sourceCardId: "legacy-wrong-instance",
          sourceCardInstanceId: "preferred-instance",
          sourceDefinitionId: syntheticCardDefinitionId("preferred-card"),
          abilityId: "ability.preferred",
          method: "single_legal_ability_inferred",
          evidence: ["R1 preferred sourceCardInstanceId binding"],
        },
      ],
      cardSemanticProfilesByDefinitionId: {
        [syntheticCardDefinitionId("preferred-card")]: {
          cardId: syntheticCardDefinitionId("preferred-card"),
          tacticSignals: ["card.context.preferred"],
          abilitySemantics: [
            {
              abilityId: "ability.preferred",
              tacticSignals: ["economy.preferred"],
            },
          ],
        },
      },
    });

    if (!candidate) throw new Error("Expected one preferred binding candidate");
    expect(candidate.sourceCardId).toBe("preferred-instance");
    expect(candidate.sourceCardInstanceId).toBe("preferred-instance");
    expect(candidate.sourceDefinitionId).toBe(syntheticCardDefinitionId("preferred-card"));
    expect(candidate.abilityId).toBe("ability.preferred");
    expect(candidate.cardContextSignals).toEqual(["card.context.preferred"]);
    expect(candidate.actionTacticSignals).toEqual(["economy.preferred"]);
    expect(candidate.evidence).toContain(
      "R1 preferred sourceCardInstanceId binding",
    );
  });

  it("does not join card semantics from source instance ids without a side-safe definition id", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("activated_card_ability", 0, {
          source: "hidden-instance-only",
        }),
      ],
      cardSemanticProfilesByDefinitionId: {
        [syntheticCardDefinitionId("hidden-instance-only")]: {
          cardId: syntheticCardDefinitionId("hidden-instance-only"),
          tacticSignals: ["must.not.join"],
          abilitySemantics: [
            { abilityId: "ability.hidden", tacticSignals: ["hidden.signal"] },
          ],
        },
      },
    });

    if (!candidate) throw new Error("Expected one AI041 candidate");
    expect(candidate.sourceCardId).toBe("hidden-instance-only");
    expect(candidate.sourceCardInstanceId).toBe("hidden-instance-only");
    expect(candidate.sourceDefinitionId).toBeUndefined();
    expect(candidate.cardContextSignals).toEqual([]);
    expect(candidate.actionTacticSignals).toEqual([]);
    expect(candidate.projectionIssues).toContain("card_semantics_unavailable");
    expect(JSON.stringify(candidate)).not.toContain("must.not.join");
    expect(JSON.stringify(candidate)).not.toContain("hidden.signal");
    expect(candidate.evidence.join(" ")).not.toContain(
      "card semantic profile joined",
    );
  });

  it("projects Dropp break semantics as emergency prevention, not run access support", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("break_subroutine", 0, {
          source: "dropp-instance",
          abilityRef: {
            sourceCardInstanceId: "dropp-instance",
            sourceAbilityId:
              droppBreakId,
          },
          payload: {
            cardId: "dropp-instance",
            sourceDefinitionId: 231,
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityId:
              droppBreakId,
            cardImplementationAbilityKey:
              "icebreaker_abilities_break_subroutine",
            iceId: "ice-1",
            subroutineIndex: 0,
          },
          targetRequirements: [
            {
              id: "subroutine",
              kind: "subroutine",
              side: "corp",
              visibility: "public",
            },
          ],
        }),
      ],
      selectedTargetsByActionId: {
        "ai036-0-break_subroutine": {
          subroutine: "ice-1:subroutine:0",
        },
      },
      cardSemanticProfilesByDefinitionId: {
        231: {
          cardId: 231,
          tacticSignals: [],
          strategySupport: [],
          abilitySemantics: [
            {
              abilityId:
                droppBreakId,
              tacticSignals: [
                "breaker.break_any_subroutine",
                "encounter.emergency_subroutine_prevention",
                "defense.encounter_threat_mitigation",
              ],
              strategySupport: [],
              risks: [
                {
                  kind: "risk.ends_run_on_use",
                  severity: "high",
                  evidence: ["Dropp break ability ends the run after use"],
                },
                {
                  kind: "risk.access_loss_on_use",
                  severity: "high",
                  evidence: ["Ending the run prevents access"],
                },
                {
                  kind: "risk.blocks_run_continuation",
                  severity: "high",
                  evidence: ["Use cannot support run continuation"],
                },
              ],
              constraints: [
                {
                  kind: "not_access_enabling_breaker",
                  status: "satisfied",
                  evidence: ["Dropp is emergency-only coverage"],
                },
                {
                  kind: "not_reachability_coverage",
                  status: "satisfied",
                  evidence: ["Run-ending break does not prove access"],
                },
              ],
              additionalCosts: ["ends_run"],
              targetProfileMatches: [
                {
                  targetProfileId: "dropp_emergency_subroutine_target",
                  status: "unknown",
                  issues: [],
                  evidence: ["Visible legal subroutine target only"],
                },
              ],
            },
          ],
        },
      },
    });

    if (!candidate) throw new Error("Expected Dropp candidate");
    expect(candidate.actionTacticSignals).toEqual([
      "breaker.break_any_subroutine",
      "encounter.emergency_subroutine_prevention",
      "defense.encounter_threat_mitigation",
    ]);
    expect(candidate.strategySupport).toEqual([]);
    expect(candidate.risks.map((risk) => risk.kind)).toEqual([
      "risk.ends_run_on_use",
      "risk.access_loss_on_use",
      "risk.blocks_run_continuation",
    ]);
    expect(candidate.constraints.map((constraint) => constraint.kind)).toEqual([
      "not_access_enabling_breaker",
      "not_reachability_coverage",
    ]);
    expect(candidate.costProfile.additionalCosts).toContain("ends_run");
    expect(candidate.targetContext?.targetKind).toBe("subroutine");
    expect(candidate.targetContext?.targetProfileMatches).toEqual([
      expect.objectContaining({
        targetProfileId: "dropp_emergency_subroutine_target",
      }),
    ]);
  });

  it("projects activated tag cleanup from the exact LegalAction payload", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("activated_card_ability", 0, {
          source: "danshi-instance",
          executionParameters: { removeTagAmount: 3 },
          payload: {
            cardImplementationAbility: "activated",
            cardImplementationAbilityIndex: 0,
            cardImplementationTrashSourceCost: true,
            cardImplementationEffectKind: "remove_tags",
            cardImplementationTagMode: "up_to_amount",
            removeTagAmount: 3,
            cardImplementationTagAmount: 3,
          },
        }),
      ],
      visibleSourceDefinitionsByInstanceId: {
        "danshi-instance": 370,
      },
    });

    if (!candidate) throw new Error("Expected Danish tag cleanup candidate");
    expect(candidate.sourceDefinitionId).toBe(370);
    expect(candidate.semanticActionType).toBe("tag.remove");
    expect(candidate.tagEffectProfile).toMatchObject({
      kind: "remove_tags",
      mode: "up_to_amount",
      amount: 3,
      currentTagReduction: 3,
      acuteTagRemoval: true,
      source: "legal_action_payload",
    });
    expect(candidate.projectionIssues).not.toContain("ability_unresolved");
    expect(candidate.actionTacticSignals).toContain("tag.remove");
    expect(candidate.strategySupport).toContainEqual(
      expect.objectContaining({ strategyId: "runner_remove_tags" }),
    );
    expect(JSON.stringify(candidate)).not.toContain("fullGameState");
    expect(JSON.stringify(candidate)).not.toContain("hiddenHqCards");
  });

  it("projects another activated tag cleanup through the same payload contract", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("activated_card_ability", 0, {
          source: "nomad-instance",
          costs: [{ clicks: 1 }, { credits: 1 }],
          payload: {
            cardImplementationEffectKind: "remove_tags",
            cardImplementationTagMode: "amount",
            cardImplementationTagAmount: 1,
          },
        }),
      ],
      visibleSourceDefinitionsByInstanceId: {
        "nomad-instance": 382,
      },
    });

    if (!candidate) throw new Error("Expected Nomad Allies candidate");
    expect(candidate.semanticActionType).toBe("tag.remove");
    expect(candidate.tagEffectProfile).toMatchObject({
      kind: "remove_tags",
      mode: "amount",
      amount: 1,
      acuteTagRemoval: true,
    });
    expect(candidate.costProfile).toMatchObject({
      clickCost: 1,
      creditCost: 1,
    });
  });

  it("does not infer tag semantics from a source definition alone", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("trigger_ability", 0, {
          source: "fall-guy-instance",
        }),
      ],
      visibleSourceDefinitionsByInstanceId: {
        "fall-guy-instance": 373,
      },
    });

    if (!candidate) throw new Error("Expected Fall Guy candidate");
    expect(candidate.semanticActionType).toBe("card_ability.trigger");
    expect(candidate.tagEffectProfile).toBeUndefined();
    expect(candidate.actionTacticSignals).not.toContain("tag.avoid_tag");
  });

  it("keeps basic remove_tag projected through the existing tag removal path", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [legalAction("remove_tag", 0, { source: "basic_action" })],
    });

    if (!candidate) throw new Error("Expected basic remove tag candidate");
    expect(candidate.semanticActionType).toBe("tag.remove");
    expect(candidate.tagEffectProfile).toMatchObject({
      kind: "remove_tags",
      amount: 1,
      currentTagReduction: 1,
      acuteTagRemoval: true,
      source: "legal_action_type",
    });
  });

  it("projects the engine-bound Black Widow install target without decoding the action id", () => {
    const [candidate] = buildActionSemanticCandidates({
      legalActions: [
        legalAction("install_card", 0, {
          source: "black-widow-instance",
          payload: {
            cardId: "black-widow-instance",
            selectedCardId: "mastermind-instance",
          },
          targetRequirements: [
            {
              id: "targetIce",
              kind: "card",
              side: "corp",
              zoneScope: ["corp.servers.ice"],
              visibility: "public",
            },
          ],
        }),
      ],
      visibleSourceDefinitionsByInstanceId: {
        "black-widow-instance": 138,
      },
    });

    if (!candidate) throw new Error("Expected Black Widow install candidate");
    expect(candidate.sourceCardInstanceId).toBe("black-widow-instance");
    expect(candidate.targetContext?.selectedTargets).toEqual([
      expect.objectContaining({
        targetId: "mastermind-instance",
        targetKind: "card",
        targetSide: "corp",
        targetZone: "corp.servers.ice",
      }),
    ]);
  });
});

function legalAction(
  type: LegalAction["type"],
  index: number,
  overrides: Partial<LegalAction> = {},
): LegalAction {
  return {
    actionId: `ai036-${index}-${type}`,
    side: index % 2 === 0 ? "runner" : "corp",
    type,
    label: `AI036 fixture ${type}`,
    source: defaultSourceFor(type),
    timingPoint: index % 2 === 0 ? "runner_action.main" : "corp_action.main",
    costs: [],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 43,
    ...overrides,
  };
}

function defaultSourceFor(type: LegalAction["type"]): LegalAction["source"] {
  if (
    [
      "gain_credit",
      "draw_card",
      "start_run",
      "trash_resource",
      "remove_tag",
      "purge_virus_counters",
    ].includes(type)
  ) {
    return "basic_action";
  }

  if (
    [
      "mandatory_draw",
      "jack_out",
      "decline_rez",
      "continue_run",
      "access_card",
      "decline_trash",
      "purge_runner_virus_counters",
      "forgo_action",
      "stop_restricted_action_sequence",
      "resolve_choice",
      "end_turn",
    ].includes(type)
  ) {
    return "game_rule";
  }

  return `card-${type}`;
}
