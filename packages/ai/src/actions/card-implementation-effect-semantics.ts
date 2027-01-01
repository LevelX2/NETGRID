import { actionClickCost } from "../runtime/action-cost";
import { validateRunnerSparePartMemoryQuote } from "./runner-spare-part-memory-facts";
import { applyRunnerInformationRepairFacts } from "./runner-information-repair-facts";
import { applyPostBreakDerezRepairFacts } from "./post-break-derez-repair-facts";
import { applyCentralMultiaccessRepairFacts } from "./central-multiaccess-repair-facts";
import type { LegalAction } from "@netgrid/shared";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { runnerDrawProjectionFor } from "./action-economy-projection";
import { applyRunnerEncounterIceStrengthFacts } from "./runner-encounter-ice-strength-facts";
import { corpSourceResourceTrashProfile } from "./corp-source-resource-trash-facts";

export function applyCardImplementationEffectSemantics(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  if (
    action.side === "corp" && action.type === "trigger_ability" &&
    candidate.sourceDefinitionId !== undefined &&
    (action.payload?.criticalPathMode === "click" || action.payload?.criticalPathMode === "credits") &&
    action.payload.criticalPathSourceDefinitionId === candidate.sourceDefinitionId &&
    planningCardByDefinitionId(candidate.sourceDefinitionId)?.engine.scoredAgenda?.kind === "paid_rd_search_with_persistent_hand_size_cost"
  ) {
    return {
      ...candidate, semanticActionType: "card_ability.trigger",
      primaryProjectionStatus: "projected", confidence: "high",
      projectionIssues: candidate.projectionIssues.filter(i => i !== "ability_unresolved"),
      evidence: [...candidate.evidence, "The Engine-bound alternative pays a real point and permanently sacrifices hand capacity before its private R&D search."],
    };
  }
  if (action.payload?.cardImplementationEffectKind === "park_and_switch_hosted_deck") {
    const sourceId = candidate.sourceDefinitionId;
    const rule = sourceId === undefined ? undefined : planningCardByDefinitionId(sourceId)?.engine.runnerDeckHost;
    if (!rule || sourceId === undefined || action.side !== "runner" ||
      action.abilityRef?.sourceAbilityId !== canonicalCapabilityId(sourceId, rule.capabilityKey) ||
      action.abilityRef.sourceCardInstanceId !== action.source || typeof action.payload.deckHostParkedCandidateId !== "string")
      throw Error("runner_deck_host_switch_semantics_unbound");
    return {
      ...candidate, semanticActionType: "card_ability.trigger", primaryProjectionStatus: "projected", confidence: "high",
      projectionIssues: candidate.projectionIssues.filter((i) => i !== "ability_unresolved"),
      actionTacticSignals: [...new Set([...candidate.actionTacticSignals, "setup.deck_host"])],
      evidence: [...candidate.evidence, "Paid engine-bound Deck host switch; the destination remains a later mandatory choice"],
    };
  }
  if (
    action.side === "corp" && action.type === "trigger_ability" &&
    candidate.sourceDefinitionId !== undefined &&
    (action.payload?.corpRootSupportMode === "install" || action.payload?.corpRootSupportMode === "move") &&
    planningCardByDefinitionId(candidate.sourceDefinitionId)?.engine.corpUtility?.kind === "corp_sysop_root_support"
  ) {
    return {
      ...candidate, semanticActionType: "card_ability.trigger",
      primaryProjectionStatus: "projected", confidence: "high",
      projectionIssues: candidate.projectionIssues.filter(i => i !== "ability_unresolved"),
      evidence: [...candidate.evidence, "Exact current Engine Sysop lifecycle action"],
    };
  }
  if (
    action.payload?.runnerDiscardPriceInspection === true &&
    candidate.sourceDefinitionId !== undefined
  ) {
    const rule = planningCardByDefinitionId(candidate.sourceDefinitionId)
      ?.engine.runnerDiscardPriceInspection;
    if (
      rule?.kind !== "discard_grip_then_corp_reveals_hq" ||
      action.abilityRef?.sourceAbilityId !==
        canonicalCapabilityId(candidate.sourceDefinitionId, rule.capabilityKey)
    )
      throw Error("runner_discard_price_hq_capability_invalid");
    return {
      ...candidate,
      semanticActionType: "card_ability.trigger",
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: candidate.projectionIssues.filter(
        (i) => i !== "ability_unresolved",
      ),
      evidence: [
        ...candidate.evidence,
        "Exact paid Grip card reveals a publicly bounded number of HQ cards privately",
      ],
    };
  }
  if (
    action.payload?.runnerCoreDamageRepair === true &&
    candidate.sourceDefinitionId !== undefined
  ) {
    const rule = planningCardByDefinitionId(candidate.sourceDefinitionId)
      ?.engine.runnerCoreDamageRepair;
    if (
      !rule ||
      action.abilityRef?.sourceAbilityId !==
        canonicalCapabilityId(candidate.sourceDefinitionId, rule.capabilityKey)
    )
      throw Error("runner_core_damage_repair_semantics_unbound");
    return {
      ...candidate,
      semanticActionType: "card_ability.trigger",
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: candidate.projectionIssues.filter(
        (issue) => issue !== "ability_unresolved",
      ),
      evidence: [
        ...candidate.evidence,
        "Paid action removes one core damage unit without drawing cards",
      ],
    };
  }
  if (
    action.payload?.runnerDiscardHardwareSalvage === true &&
    candidate.sourceDefinitionId !== undefined
  ) {
    const rule = planningCardByDefinitionId(candidate.sourceDefinitionId)
      ?.engine.runnerDiscardHardwareSalvage;
    if (
      !rule ||
      action.abilityRef?.sourceAbilityId !==
        canonicalCapabilityId(candidate.sourceDefinitionId, rule.capabilityKey)
    )
      throw Error("runner_hardware_salvage_semantics_unbound");
    return {
      ...candidate,
      semanticActionType: "card_ability.trigger",
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: candidate.projectionIssues.filter(
        (i) => i !== "ability_unresolved",
      ),
      evidence: [
        ...candidate.evidence,
        "Exact conditional hardware discard yields only the rounded-up printed half",
      ],
    };
  }
  const territorySearchFilter = action.payload?.cardImplementationSearchFilter;
  if (
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationEffectKind === "search_stack_to_grip" &&
    (territorySearchFilter === "resource" ||
      territorySearchFilter === "hardware") &&
    candidate.sourceDefinitionId !== undefined
  ) {
    const def = planningCardByDefinitionId(candidate.sourceDefinitionId);
    const ability = def?.engine.abilities?.find(
      (a) =>
        a.kind === "activated" &&
        canonicalCapabilityId(
          candidate.sourceDefinitionId!,
          a.capabilityKey,
        ) === action.abilityRef?.sourceAbilityId,
    );
    if (
      def?.engine.runnerTerritory &&
      ability?.effects.some(
        (effect) =>
          effect.kind === "search_stack_to_grip" &&
          effect.filter === territorySearchFilter &&
          effect.revealToCorp,
      )
    ) {
      return {
        ...candidate,
        semanticActionType: "card_ability.trigger",
        primaryProjectionStatus: "projected",
        confidence: "high",
        projectionIssues: candidate.projectionIssues.filter(
          (i) =>
            i !== "ability_unresolved" && i !== "target_context_unavailable",
        ),
        evidence: [
          ...candidate.evidence,
          "A legal Territory activation opens a private filtered stack search",
        ],
      };
    }
  }
  const paidSourceDisposition = corpSourceResourceTrashProfile(action);
  if (paidSourceDisposition) {
    return {
      ...candidate,
      semanticActionType:
        paidSourceDisposition.rule.kind ===
        "corp_return_installed_runner_resource"
          ? "tag.return_runner_resource"
          : "tag.trash_runner_resource",
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: candidate.projectionIssues.filter(
        (issue) => issue !== "ability_unresolved",
      ),
      evidence: [
        ...candidate.evidence,
        "Canonical paid Corp source-resource removal; the current ability needs no Runner tag",
      ],
    };
  }
  if (
    action.payload?.cardImplementationEffectKind ===
    "prepare_next_turn_reserve_trade"
  ) {
    const rule =
      candidate.sourceDefinitionId === undefined
        ? undefined
        : planningCardByDefinitionId(candidate.sourceDefinitionId)?.engine
            .runnerReserveTrade;
    if (
      !rule ||
      candidate.abilityBindingMethod !== "canonical_capability_id" ||
      canonicalCapabilityId(
        candidate.sourceDefinitionId!,
        rule.capabilityKey,
      ) !== candidate.abilityId ||
      action.source !== action.abilityRef?.sourceCardInstanceId ||
      action.source !== action.payload.cardId ||
      candidate.stateVersion !== action.expiresAtStateVersion ||
      actionClickCost(action) !== rule.actions ||
      action.payload.reserveTradeSaleCredits !==
        (rule.saleCredits === null ? undefined : rule.saleCredits) ||
      action.payload.reserveTradeFromZone !== rule.fromZone ||
      action.payload.reserveTradeDecline !== rule.decline ||
      action.payload.reserveTradeTrashGripSubtype !== rule.trashGripSubtype ||
      action.payload.reserveTradeInstallDiscount !== rule.installDiscount
    )
      throw Error("reserve_trade_canonical_semantics_unbound");
    return {
      ...candidate,
      semanticActionType: "card_ability.trigger",
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: candidate.projectionIssues.filter(
        (issue) => issue !== "ability_unresolved",
      ),
      evidence: [
        ...candidate.evidence,
        "Bound public spare preparation; no immediate credits or installation",
      ],
    };
  }
  if (validateRunnerSparePartMemoryQuote(action)) {
    return {
      ...candidate,
      semanticActionType: "card_ability.trigger",
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: candidate.projectionIssues.filter(
        (issue) => issue !== "ability_unresolved",
      ),
      actionTacticSignals: [
        ...new Set([...candidate.actionTacticSignals, "setup.memory"]),
      ],
      evidence: [
        ...candidate.evidence,
        "Current Engine reserve placement quotes the resulting memory capacity",
      ],
    };
  }
  if (action.runnerEncounterIceStrengthQuote)
    return applyRunnerEncounterIceStrengthFacts(candidate, action);
  const informationRepair = applyRunnerInformationRepairFacts(
    candidate,
    action,
  );
  if (informationRepair !== candidate) return informationRepair;
  const derezRepair = applyPostBreakDerezRepairFacts(candidate, action);
  if (derezRepair !== candidate) return derezRepair;
  const centralRepair = applyCentralMultiaccessRepairFacts(candidate, action);
  if (centralRepair !== candidate) return centralRepair;
  if (isCanonicalCorpArchivesRootAction(candidate, action)) {
    const quote = action.corpArchivesRootInstallQuote!;
    return {
      ...candidate,
      semanticActionType: "corp.restore_root",
      costProfile: {
        ...candidate.costProfile,
        creditCost:
          candidate.costProfile.creditCost! + quote.normalInstallCredits,
      },
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: candidate.projectionIssues.filter(
        (issue) => issue !== "ability_unresolved",
      ),
      evidence: [
        ...candidate.evidence,
        "Canonical pure Archives root install with exact current Engine source/target/payment binding",
      ],
    };
  }
  if (isCanonicalBoundIceExposeAction(candidate, action)) {
    return {
      ...candidate,
      semanticActionType: "card_ability.trigger",
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: candidate.projectionIssues.filter(
        (issue) => issue !== "ability_unresolved",
      ),
      evidence: [
        ...candidate.evidence,
        "Canonical ICE information action preserves the current fort-position and optional first-encounter preparation; it promises no future encounter",
      ],
    };
  }
  if (isCanonicalHeapSearchAction(candidate, action)) {
    return {
      ...candidate,
      semanticActionType: "card_ability.trigger",
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: candidate.projectionIssues.filter(
        (issue) => issue !== "ability_unresolved",
      ),
      actionTacticSignals: [
        ...new Set([...candidate.actionTacticSignals, "setup.recovery"]),
      ],
      evidence: [
        ...candidate.evidence,
        "Canonical recovery preserves the current source and Engine target binding",
      ],
    };
  }
  const runnerActivation = canonicalRunnerMainActivation(candidate, action);
  const [runnerEffect] = runnerActivation?.effects ?? [];
  if (
    runnerActivation?.effects.length === 1 &&
    runnerEffect?.kind === "look_top_stack_take_matching" &&
    runnerEffect.allowedTypes.length > 0 &&
    !runnerEffect.allowedTypes.includes("program")
  ) {
    return {
      ...candidate,
      semanticActionType: "search.filtered_stack_to_grip",
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: candidate.projectionIssues.filter(
        (issue) => issue !== "ability_unresolved",
      ),
      actionTacticSignals: [
        ...new Set([...candidate.actionTacticSignals, "setup.search"]),
      ],
      evidence: [
        ...candidate.evidence,
        "Canonical Runner activation inspects the stack for filtered non-program cards without guaranteeing acquisition",
      ],
    };
  }
  if (
    runnerActivation &&
    runnerActivation.effects.length > 0 &&
    runnerActivation.effects.every(
      (effect) =>
        effect.kind === "draw_cards" &&
        (effect.recipient === "controller" || effect.recipient === "runner"),
    ) &&
    runnerDrawProjectionFor(action) !== undefined
  ) {
    return {
      ...candidate,
      semanticActionType: "draw.card",
      actionTacticSignals: [
        ...new Set([...candidate.actionTacticSignals, "setup.draw"]),
      ],
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: candidate.projectionIssues.filter(
        (issue) => issue !== "ability_unresolved",
      ),
      evidence: [
        ...candidate.evidence,
        "Canonical runner ability has only own draw effects and a current Engine draw projection",
      ],
    };
  }
  if (
    action.side === "corp" &&
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationEffectKind === "end_run"
  ) {
    const projectionIssues = new Set(candidate.projectionIssues);
    projectionIssues.delete("ability_unresolved");
    return {
      ...candidate,
      semanticActionType: "run.end_by_corp",
      actionTacticSignals: [
        ...new Set([
          ...candidate.actionTacticSignals,
          "run.corp_end_run_counter",
        ]),
      ],
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: [...projectionIssues],
      evidence: [
        ...candidate.evidence,
        "Engine CardImplementation effect ends the current run",
      ],
    };
  }
  if (
    action.side === "runner" &&
    action.type === "play_event" &&
    action.payload?.cardImplementationEffectKind ===
      "secret_spend_guess_then_targeted_bypass_run"
  ) {
    const projectionIssues = new Set(candidate.projectionIssues);
    projectionIssues.delete("ability_unresolved");
    return {
      ...candidate,
      functionalEffects: [
        ...new Map(
          [
            ...(candidate.functionalEffects ?? []),
            {
              kind: "future_run_effect" as const,
              timing: "action" as const,
              scope: "server" as const,
              target: "make_run",
            },
            {
              kind: "future_encounter_effect" as const,
              timing: "during_run" as const,
              scope: "ice" as const,
              target: "bypass_chosen_ice",
            },
          ].map((effect) => [JSON.stringify(effect), effect]),
        ).values(),
      ],
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: [...projectionIssues],
      evidence: [
        ...candidate.evidence,
        "CardImplementation capability projects the targeted bypass run sequence",
      ],
    };
  }
  if (
    action.side === "runner" &&
    action.type === "trigger_ability" &&
    action.payload?.runnerAbility === "decline_optional_bonus_run"
  ) {
    const projectionIssues = new Set(candidate.projectionIssues);
    projectionIssues.delete("ability_unresolved");
    return {
      ...candidate,
      semanticActionType: "run.decline_optional_bonus",
      actionTacticSignals: [
        ...new Set([
          ...candidate.actionTacticSignals,
          "run.optional_bonus_decline",
        ]),
      ],
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: [...projectionIssues],
      evidence: [
        ...candidate.evidence,
        "Engine optional bonus-run decline resolves the current restricted run window",
      ],
    };
  }
  if (
    action.side === "runner" &&
    action.type === "trigger_ability" &&
    action.payload?.runnerAbility === "boost_icebreaker_for_run"
  ) {
    const projectionIssues = new Set(candidate.projectionIssues);
    projectionIssues.delete("ability_unresolved");
    return {
      ...candidate,
      semanticActionType: "breaker.boost_strength",
      actionTacticSignals: [
        ...new Set([
          ...candidate.actionTacticSignals,
          "breaker.boost_strength",
          "run.encounter_mitigation",
        ]),
      ],
      primaryProjectionStatus: "projected",
      confidence: "high",
      projectionIssues: [...projectionIssues],
      evidence: [
        ...candidate.evidence,
        "Engine runner ability boosts an icebreaker for the active run",
      ],
    };
  }
  const effectKind = action.payload?.cardImplementationEffectKind;
  const searchFilter = action.payload?.cardImplementationSearchFilter;
  if (
    effectKind !== "search_stack_to_grip" ||
    (searchFilter !== "program" && searchFilter !== "non_icebreaker_program")
  ) {
    return candidate;
  }
  const projectionIssues = new Set(candidate.projectionIssues);
  projectionIssues.delete("ability_unresolved");
  projectionIssues.delete("target_context_unavailable");
  return {
    ...candidate,
    semanticActionType: "search.program_to_grip",
    actionTacticSignals: [
      ...new Set([...candidate.actionTacticSignals, "setup.search"]),
    ],
    effectTargets: [
      ...new Set([...(candidate.effectTargets ?? []), "setup.program_search"]),
    ],
    primaryProjectionStatus: "projected",
    confidence: "high",
    projectionIssues: [...projectionIssues],
    evidence: [
      ...candidate.evidence,
      "CardImplementation effect projects a visible program search from stack to grip",
    ],
  };
}

/** Use the offered activation's effects independently of the card's aggregate hints. */
function canonicalRunnerMainActivation(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
) {
  const source = action.payload?.cardId;
  if (
    action.side !== "runner" ||
    action.type !== "activated_card_ability" ||
    action.timingPoint !== "runner_action.main" ||
    candidate.stateVersion !== action.expiresAtStateVersion ||
    candidate.semanticActionType !== "card_ability.unknown" ||
    candidate.abilityBindingMethod !== "canonical_capability_id" ||
    candidate.sourceDefinitionId === undefined ||
    typeof source !== "string" ||
    source.length === 0 ||
    source !== action.source ||
    source !== action.abilityRef?.sourceCardInstanceId ||
    source !== candidate.sourceCardInstanceId
  )
    return undefined;
  const card = planningCardByDefinitionId(candidate.sourceDefinitionId);
  if (card?.side !== "runner") return undefined;
  return card.engine.abilities?.find(
    (entry) =>
      entry.kind === "activated" &&
      entry.timing === "runner_main" &&
      canonicalCapabilityId(card.cardDefinitionId, entry.capabilityKey) ===
        candidate.abilityId,
  );
}

/** The source remains the agenda; the Engine quote names the separately installed card. */
function isCanonicalCorpArchivesRootAction(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): boolean {
  const q = action.corpArchivesRootInstallQuote;
  if (
    !q ||
    q.schemaVersion !== "corp-archives-root-install-v1" ||
    action.side !== "corp" ||
    action.type !== "activated_card_ability" ||
    action.timingPoint !== "corp_action.main" ||
    q.actionId !== action.actionId ||
    q.sourceCardInstanceId !== action.source ||
    action.payload?.cardId !== action.source ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    candidate.sourceCardInstanceId !== action.source ||
    action.abilityRef.sourceAbilityId !== candidate.abilityId ||
    candidate.abilityBindingMethod !== "canonical_capability_id" ||
    candidate.stateVersion !== q.expiresAtStateVersion ||
    q.expiresAtStateVersion !== action.expiresAtStateVersion ||
    q.targetCardInstanceId !== action.payload.targetCardId ||
    q.targetServerId !== action.payload.serverId ||
    q.sourceCapabilityKey !== action.payload.cardImplementationAbilityKey ||
    !Number.isSafeInteger(q.normalInstallCredits) ||
    q.normalInstallCredits < 0 ||
    !Number.isSafeInteger(candidate.costProfile.creditCost) ||
    candidate.costProfile.creditCost! < 0 ||
    !q.normalRezCostQuote ||
    q.normalRezCostQuote.cardId !== q.targetCardInstanceId ||
    q.normalRezCostQuote.targetServerId !== q.targetServerId ||
    q.normalRezCostQuote.expiresAtStateVersion !== q.expiresAtStateVersion ||
    candidate.sourceDefinitionId === undefined
  )
    return false;
  const card = planningCardByDefinitionId(candidate.sourceDefinitionId);
  const target = planningCardByDefinitionId(q.targetDefinitionId);
  if (
    card?.side !== "corp" ||
    target?.side !== "corp" ||
    (target.cardType !== "asset" && target.cardType !== "upgrade")
  )
    return false;
  const ability = card.engine.abilities?.find(
    (entry) =>
      canonicalCapabilityId(card.cardDefinitionId, entry.capabilityKey) ===
      candidate.abilityId,
  );
  return (
    ability?.kind === "activated" &&
    ability.timing === "corp_main" &&
    ability.capabilityKey === q.sourceCapabilityKey &&
    ability.effects.length === 1 &&
    ability.effects[0]?.kind === "install_corp_root_from_faceup_archives"
  );
}

function isCanonicalHeapSearchAction(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): boolean {
  const source = action.payload?.cardId;
  if (
    action.side !== "runner" ||
    action.type !== "activated_card_ability" ||
    action.timingPoint !== "runner_action.main" ||
    candidate.stateVersion !== action.expiresAtStateVersion ||
    candidate.abilityBindingMethod !== "canonical_capability_id" ||
    typeof source !== "string" ||
    source !== action.source ||
    source !== action.abilityRef?.sourceCardInstanceId ||
    source !== candidate.sourceCardInstanceId ||
    candidate.sourceDefinitionId === undefined ||
    (action.payload?.cardImplementationEffectKind !== "search_trash_to_grip" &&
      action.payload?.cardImplementationEffectKind !==
        "install_faceup_heap_program")
  )
    return false;
  const card = planningCardByDefinitionId(candidate.sourceDefinitionId),
    ability = card?.engine.abilities?.find(
      (entry) =>
        canonicalCapabilityId(card.cardDefinitionId, entry.capabilityKey) ===
        candidate.abilityId,
    );
  const effect = ability?.effects[0];
  return (
    card?.side === "runner" &&
    ability?.kind === "activated" &&
    ability.timing === "runner_main" &&
    ability.effects.length === 1 &&
    ((effect?.kind === "install_faceup_heap_program" &&
      action.payload.cardImplementationEffectKind === effect.kind &&
      typeof action.payload.targetCardId === "string" &&
      typeof action.payload.targetDefinitionId === "number" &&
      ability.costs.some((c) => c.kind === "remove_source")) ||
      (effect?.kind === "search_trash_to_grip" &&
        effect.filter === action.payload.cardImplementationSearchFilter &&
        (effect.filter !== "faceup_program" ||
          (typeof action.payload.cardImplementationSearchTargetIds ===
            "string" &&
            action.payload.cardImplementationSearchTargetIds.length > 0))))
  );
}

function isCanonicalBoundIceExposeAction(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): boolean {
  const source = action.payload?.cardId;
  if (
    action.side !== "runner" ||
    action.type !== "activated_card_ability" ||
    action.timingPoint !== "runner_action.main" ||
    candidate.stateVersion !== action.expiresAtStateVersion ||
    candidate.abilityBindingMethod !== "canonical_capability_id" ||
    candidate.sourceDefinitionId === undefined ||
    typeof source !== "string" ||
    !source ||
    source !== action.source ||
    source !== action.abilityRef?.sourceCardInstanceId ||
    source !== candidate.sourceCardInstanceId ||
    action.abilityRef.sourceAbilityId !== candidate.abilityId ||
    typeof action.payload?.targetServerId !== "string" ||
    !Number.isSafeInteger(action.payload.targetIceIndex) ||
    Number(action.payload.targetIceIndex) < 0
  )
    return false;
  const card = planningCardByDefinitionId(candidate.sourceDefinitionId);
  const ability = card?.engine.abilities?.find(
    (a) =>
      canonicalCapabilityId(card.cardDefinitionId, a.capabilityKey) ===
      candidate.abilityId,
  );
  return (
    card?.side === "runner" &&
    ability?.kind === "activated" &&
    ability.timing === "runner_main" &&
    ability.effects.length === 1 &&
    ((ability.effects[0]?.kind === "expose_installed_card" &&
      ability.effects[0].cardType === "ice") ||
      (ability.effects[0]?.kind === "prepare_ice_encounter_strength" &&
        ability.effects[0].amount ===
          action.payload.preparedIceEncounterAmount &&
        ability.effects[0].exposeUnrezzed ===
          action.payload.preparedIceEncounterExpose))
  );
}
