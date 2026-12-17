import { isCardDefinitionId } from "@netgrid/shared";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { effectiveSubtypesForCard } from "../../ability-engine/card-implementation-modifiers";
import { buildLegalAction } from "../turn/action-builders";

export function visibleRezzedIceKeywordChoices(
  state: GameState,
  sourceId: CardInstanceId,
): LegalAction[] {
  if (
    state.activeSide !== "runner" ||
    !(
      state.timingPoint === "runner_action.main" ||
      (state.timingPoint === "run.encounter_ice" &&
        state.run?.phase === "encounter_ice")
    )
  )
    return [];
  const source = state.cardInstances[sourceId];
  if (
    !source ||
    !source.faceup ||
    source.maintenance ||
    source.controller !== "runner" ||
    source.selectedSubtype ||
    !state.runner.rig.programs.includes(sourceId)
  )
    return [];
  const rule = cardImplementationForDefinitionId(
    source.definitionId,
  )?.icebreakerSubtypeChange;
  if (
    rule?.timing !== "runner_main_or_encounter" ||
    !rule.fromRezzedIce ||
    !rule.capabilityKey ||
    rule.limit !== "once_until_selected" ||
    rule.choices.length ||
    rule.cost.credits !== 0 ||
    rule.cost.clicks !== 0
  )
    return [];
  const exclusions = new Set<string>(rule.fromRezzedIce.excludedKeywords);
  const capabilityKey = rule.capabilityKey;
  const abilityId = canonicalCapabilityId(source.definitionId, capabilityKey);
  return state.corp.servers.flatMap((server) =>
    server.ice.flatMap((targetId) => {
      const target = state.cardInstances[targetId];
      if (
        !target ||
        !target.faceup ||
        !target.rezzed ||
        target.zone.side !== "corp" ||
        target.zone.zone !== "serverIce" ||
        target.zone.serverId !== server.id
      )
        return [];
      const definition = CARD_DEFINITIONS_BY_ID[target.definitionId];
      if (definition?.type !== "ice") return [];
      return effectiveSubtypesForCard(state, targetId, definition)
        .filter((subtype) => subtype.length && !exclusions.has(subtype))
        .map((subtype) =>
          buildLegalAction(
            state,
            "runner",
            "trigger_ability",
            `${CARD_DEFINITIONS_BY_ID[source.definitionId]?.title ?? ""}: ${subtype.replaceAll("_", " ")} von ${definition.title} wählen`,
            sourceId,
            [],
            {
              cardId: sourceId,
              sourceDefinitionId: source.definitionId,
              runnerAbility: "change_icebreaker_subtype",
              selectedSubtype: subtype,
              targetCardId: targetId,
              targetIceDefinitionId: target.definitionId,
              cardImplementationCapabilityBindingKind:
                "card_spec_capability_key",
              cardImplementationAbilityKey: capabilityKey,
              cardImplementationAbilityId: abilityId,
            },
            {
              abilityRef: {
                sourceCardInstanceId: sourceId,
                sourceAbilityId: abilityId,
              },
              effectRef: `effect.${abilityId}`,
            },
          ),
        );
    }),
  );
}

export function executeVisibleRezzedIceKeywordChoice(
  state: GameState,
  action: LegalAction,
): void {
  const match = visibleRezzedIceKeywordChoices(state, action.source).find(
    (candidate) => candidate.actionId === action.actionId,
  );
  const keyword = match?.payload?.selectedSubtype;
  const sourceDef = match?.payload?.sourceDefinitionId;
  const targetDef = match?.payload?.targetIceDefinitionId;
  if (
    !match ||
    action.side !== "runner" ||
    typeof keyword !== "string" ||
    !isCardDefinitionId(sourceDef) ||
    !isCardDefinitionId(targetDef) ||
    match.payload?.targetCardId !== action.payload?.targetCardId ||
    keyword !== action.payload?.selectedSubtype
  )
    throw Error("visible_rezzed_ice_keyword_choice_not_offered");
  state.cardInstances[action.source]!.selectedSubtype = keyword;
  action.payload = {
    ...action.payload,
    selectedIceKeywordApplied: true,
    selectedIceKeywordSourceDefinitionId: sourceDef,
    selectedIceKeywordTargetDefinitionId: targetDef,
    selectedSubtype: keyword,
  };
}
