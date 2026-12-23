import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND,
  isCardDefinitionId,
  type AiDecisionInput,
} from "@netgrid/shared";

type Event = NonNullable<AiDecisionInput["eventTail"]>[number];

/** The mandatory temporary HQ-ICE intervention is one adjacent pair of
 * actor-safe receipts. Neither receipt alone grants a run continuation. */
export function isBoundTemporaryEncounterReceiptPair(
  input: AiDecisionInput,
  open: Event | undefined,
  resolve: Event | undefined,
): boolean {
  const run = input.playerView.run;
  const ice = run?.encounteredIce;
  const fort = run?.attackedServerId;
  const first = open?.publicPayload;
  const second = resolve?.publicPayload;
  if (
    input.side !== "runner" ||
    !fort ||
    !ice ||
    run?.phase !== "encounter_ice" ||
    run.position?.serverId !== fort ||
    ice.known !== true ||
    ice.faceup !== true ||
    ice.rezzed !== false ||
    ice.type !== "ice" ||
    ice.controller !== "corp" ||
    ice.effectiveRunQuote?.iceGeometry?.kind !== "temporary" ||
    ice.effectiveRunQuote.iceInstanceId !== ice.instanceId ||
    ice.effectiveRunQuote.iceDefinitionId !== ice.definitionId ||
    !open ||
    !resolve ||
    !first ||
    !second ||
    open.stateVersionAfter !== open.stateVersionBefore + 1 ||
    resolve.stateVersionBefore !== open.stateVersionAfter ||
    resolve.stateVersionAfter !== resolve.stateVersionBefore + 1 ||
    // This temporary entrance is the current encounter or the immediately
    // following Vacuum Link resolution, not an older revealed ICE.
    (resolve.stateVersionAfter !== input.playerView.stateVersion &&
      resolve.stateVersionAfter !== input.playerView.stateVersion - 1) ||
    first.actor !== "runner" ||
    first.actionType !== "continue_run" ||
    first.serverId !== fort ||
    first.abilityFamily !== "hidden-zone" ||
    first.abilityId !== "p3_54_delayed_success_intervention_choice" ||
    first.hiddenZoneAction !== first.abilityId ||
    first.hiddenZoneBarrier !== true ||
    !isCardDefinitionId(first.sourceDefinitionId) ||
    second.actor !== "corp" ||
    second.actionType !== "resolve_choice" ||
    second.serverId !== fort ||
    second.abilityFamily !== "hidden-zone" ||
    second.abilityId !== "successful_run_temporary_encounter" ||
    second.hiddenZoneAction !== second.abilityId ||
    second.hiddenZoneBarrier !== true ||
    second.sourceDefinitionId !== first.sourceDefinitionId ||
    second.revealKind !== "reveal" ||
    second.cardDefinitionId !== ice.definitionId
  )
    return false;
  // The actual source is visible and rezzed on this fort; the selected ICE is
  // the exact publicly set-aside current encounter, not an installed ICE.
  const sourceDef = first.sourceDefinitionId;
  return (
    planningCardByDefinitionId(sourceDef)?.engine.fortRunWindows?.some(
      (window) =>
        window.kind === CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND,
    ) === true &&
    input.playerView.servers
      .find((s) => s.id === fort)
      ?.root.some(
        (card) =>
          card.known === true &&
          card.rezzed === true &&
          card.controller === "corp" &&
          card.definitionId === sourceDef,
      ) === true &&
    (input.playerView.specialZones?.setAside ?? []).filter(
      (card) =>
        card.known === true &&
        card.faceup === true &&
        card.rezzed === false &&
        card.type === "ice" &&
        card.controller === "corp" &&
        card.instanceId === ice.instanceId &&
        card.definitionId === ice.definitionId,
    ).length === 1
  );
}
