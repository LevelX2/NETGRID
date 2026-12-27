import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { CardDefinitionId, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { corpZoneTransitionProjectionStatus } from "./action-economy-projection";

/** Selected-mode facts only; the two alternatives never become cumulative hints. */
export function applyCorpVirusHandModeFacts(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  if (
    action.payload?.cardImplementationEffectKind ===
    "remove_one_public_virus_counter"
  ) {
    if (!isBoundSingleVirusRemoval(action, candidate.sourceDefinitionId))
      return candidate;
    return {
      ...candidate,
      semanticActionType: "counter.purge_virus",
      confidence: "high",
      evidence: [...candidate.evidence, "one_public_virus_counter_removal"],
    };
  }
  if (
    action.type !== "play_operation" ||
    action.payload?.virusHandMode === undefined
  )
    return candidate;
  const utility =
    candidate.sourceDefinitionId === undefined
      ? undefined
      : planningCardByDefinitionId(candidate.sourceDefinitionId)?.engine
          .corpUtility;
  if (
    utility?.kind !== "purge_virus_location_or_draw_then_bottom_hq" ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.abilityRef?.sourceAbilityId !==
      canonicalCapabilityId(
        candidate.sourceDefinitionId!,
        utility.capabilityKey,
      )
  )
    throw Error("corp_virus_hand_mode_capability_binding_invalid");
  const mode = action.payload.virusHandMode;
  if (mode !== "purge_location" && mode !== "draw_bottom")
    throw Error("corp_virus_hand_mode_invalid");
  const quote = corpZoneTransitionProjectionStatus(candidate, action);
  if (
    quote.status === "malformed" ||
    quote.status === "not_applicable" ||
    action.payload.corpZoneTransitionProjectionKind !==
      (mode === "purge_location"
        ? "purge_location_then_draw"
        : "draw_then_bottom_one_hq_into_rd")
  )
    throw Error("corp_virus_hand_mode_draw_quote_invalid");
  return {
    ...candidate,
    semanticActionType:
      mode === "purge_location" ? "counter.purge_virus" : "play.corp_operation",
    actionTacticSignals:
      mode === "draw_bottom" ? ["draw.corp_draw", "hq.corp_hand_filter"] : [],
    functionalEffects:
      mode === "draw_bottom"
        ? [
            {
              kind: "draw",
              scope: "corp",
              timing: "action",
              resource: "cards",
              target: "draw.corp_draw",
              amount: utility.drawCount,
              finite: true,
            },
          ]
        : [],
    confidence: "high",
    evidence: [...candidate.evidence, `corp_virus_hand_selected_mode:${mode}`],
  };
}
export function isCorpLocationVirusPurgeAction(
  action: LegalAction,
  definitionId: CardDefinitionId | undefined,
) {
  const utility =
    definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(definitionId)?.engine.corpUtility;
  return (
    action.type === "play_operation" &&
    action.side === "corp" &&
    action.payload?.virusHandMode === "purge_location" &&
    utility?.kind === "purge_virus_location_or_draw_then_bottom_hq"
  );
}

export function isBoundSingleVirusRemoval(
  action: LegalAction,
  definitionId: CardDefinitionId | undefined,
) {
  const bindingId = action.abilityRef?.sourceAbilityId;
  return (
    !!definitionId &&
    action.type === "activated_card_ability" &&
    action.side === "corp" &&
    action.payload?.cardImplementationEffectKind ===
      "remove_one_public_virus_counter" &&
    action.abilityRef?.sourceCardInstanceId === action.source &&
    !!bindingId &&
    !!singleVirusRemovalAbility(definitionId, bindingId)
  );
}

export function singleVirusRemovalAbility(
  definitionId: CardDefinitionId | undefined,
  bindingId: number,
) {
  if (!definitionId) return;
  const ability = planningCardByDefinitionId(
    definitionId,
  )?.engine.abilities?.find(
    (a) =>
      a.kind === "activated" &&
      a.effects.some(
        (effect) => effect.kind === "remove_one_public_virus_counter",
      ) &&
      canonicalCapabilityId(definitionId, a.capabilityKey) === bindingId,
  );
  return ability?.kind === "activated" ? ability : undefined;
}
