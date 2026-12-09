import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
  type CardCorpUtilityImplementation,
} from "@netgrid/cards/engine";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import {
  corpSharedVirusPoolAfterLocalPurge,
  corpVirusLocations,
  purgeCorpVirusLocation,
  type CorpVirusLocation,
} from "../counters/virus-location-purge";
import { startCorpDrawThenBottomHq } from "../hidden-zone/corp-hand-archive";
import {
  bindCorpOperationDrawZoneTransition,
  corpZoneTransitionProjectionPayload,
} from "../hidden-zone/corp-zone-transition-projection";
import { corpDrawCounts } from "../hidden-zone/corp-draw-counts";
import { corpMandatoryBaseDrawQuote } from "../corp/score-mandatory-draw-horizon";
import { virusCounterDrawsForCorpPool } from "../turn/corp-mandatory-virus-draw-count";
import { fixedPlayCostCredits } from "../payment/play-cost";
import { drawCorpCards } from "../state/draw-random";
import { definitionFor } from "../state/card-server-lookup";
type OperationActionBuilder = (
  state: GameState,
  side: "corp",
  type: "play_operation",
  label: string,
  source: LegalAction["source"],
  costs: LegalAction["costs"],
  payload?: LegalAction["payload"],
) => LegalAction;

type Utility = Extract<
  CardCorpUtilityImplementation,
  {
    kind: "purge_virus_location_or_draw_then_bottom_hq";
  }
>;

function locationPayload(
  target: CorpVirusLocation,
): NonNullable<LegalAction["payload"]> {
  return {
    virusLocationKind: target.kind,
    ...(target.kind === "ice" ? { targetCardId: target.cardId } : {}),
    ...(target.kind === "server" ? { targetServerId: target.serverId } : {}),
  };
}
function locationLabel(target: CorpVirusLocation): string {
  if (target.kind === "corp") return "der Korp";
  if (target.kind === "server") return target.label;
  return `${target.label}, ICE-Position ${target.iceIndex + 1}`;
}
function validateCounts(utility: Utility) {
  if (
    ![utility.purgeDrawCount, utility.drawCount].every(
      (n) => Number.isSafeInteger(n) && n > 0,
    )
  )
    throw Error("corp_virus_hand_draw_count_invalid");
}

function locationPresentation(
  state: GameState,
  target: CorpVirusLocation | undefined,
): NonNullable<LegalAction["payload"]> {
  if (!target || target.kind === "corp") return {};
  if (target.kind === "server")
    return { virusHandPresentationTargetServerId: target.serverId };
  const definition = definitionFor(state, target.cardId);
  return {
    virusHandPresentationTargetServerId: target.serverId,
    virusHandPresentationTargetCardDefinitionId: definition.id,
    virusHandPresentationTargetCardTitle: definition.title,
    virusHandPresentationTargetIcePosition: target.iceIndex + 1,
  };
}

export function corpVirusHandOperationActions(
  state: GameState,
  buildAction: OperationActionBuilder,
  sourceId: CardInstanceId,
  definition: CardDefinition,
  utility: Utility,
): LegalAction[] {
  validateCounts(utility);
  const capability = engineCardByDefinitionId(definition.id)?.engine
    .corpUtility;
  if (capability?.kind !== utility.kind)
    throw Error("corp_virus_hand_capability_missing");
  const mandatory = corpMandatoryBaseDrawQuote(state);
  const drawThenBottomCounts = corpDrawCounts(
    state,
    utility.drawCount,
    mandatory,
  );
  const locationPurgeCounts = corpDrawCounts(
    state,
    utility.purgeDrawCount,
    mandatory,
  );
  const corpPurgeMandatory = corpMandatoryBaseDrawQuote(
    state,
    virusCounterDrawsForCorpPool(corpSharedVirusPoolAfterLocalPurge(state)),
  );
  const corpPurgeCounts = corpDrawCounts(
    state,
    utility.purgeDrawCount,
    corpPurgeMandatory,
  );

  const variants = [
    {
      mode: "draw_bottom",
      label: `${utility.drawCount} Karten ziehen, 1 HQ-Karte unter R&D`,
      target: undefined,
    },
    ...corpVirusLocations(state).map((target) => ({
      mode: "purge_location",
      label: `Virusmarker auf ${locationLabel(target)} entfernen`,
      target,
    })),
  ];
  return variants.map(({ mode, label, target }) => {
    const action = buildAction(
      state,
      "corp",
      "play_operation",
      `${definition.title}: ${label}`,
      sourceId,
      [{ clicks: 1, credits: fixedPlayCostCredits(definition) }],
      {
        cardId: sourceId,
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityKey: capability.capabilityKey,
        cardImplementationAbilityId: canonicalCapabilityId(
          definition.id,
          capability.capabilityKey,
        ),
        virusHandMode: mode,
        virusHandPresentationDrawCount: target
          ? utility.purgeDrawCount
          : utility.drawCount,
        ...locationPresentation(state, target),
        ...(target ? locationPayload(target) : {}),
      },
    );
    action.abilityRef = {
      sourceCardInstanceId: sourceId,
      sourceAbilityId: canonicalCapabilityId(
        definition.id,
        capability.capabilityKey,
      ),
    };
    // A location purge leaves R&D, scored agendas and draw replacement sources
    // intact. Only the Corp-wide pool changes the following mandatory demand.
    const drawCounts = !target
      ? drawThenBottomCounts
      : target.kind === "corp"
        ? corpPurgeCounts
        : locationPurgeCounts;
    action.payload = {
      ...action.payload,
      ...corpZoneTransitionProjectionPayload(
        bindCorpOperationDrawZoneTransition({
          state,
          action,
          sourceCardInstanceId: sourceId,
          sourceDefinitionId: definition.id,
          kind: target
            ? "purge_location_then_draw"
            : "draw_then_bottom_one_hq_into_rd",
          rdCountBeforeDraw: state.corp.rd.length,
          drawCounts,
        }),
      ),
    };
    return action;
  });
}

export function resolveCorpVirusHandOperation(
  state: GameState,
  action: LegalAction,
  sourceId: CardInstanceId,
  utility: Utility,
) {
  validateCounts(utility);
  if (!state.corp.archives.includes(sourceId))
    throw Error("corp_virus_hand_source_unavailable");
  if (action.payload?.virusHandMode === "draw_bottom") {
    if (
      action.payload.virusLocationKind ||
      action.payload.targetCardId ||
      action.payload.targetServerId
    )
      throw Error("corp_virus_hand_modes_combined");
    startCorpDrawThenBottomHq(state, action, sourceId, utility.drawCount);
  } else if (action.payload?.virusHandMode === "purge_location") {
    const target = corpVirusLocations(state).find((candidate) => {
      const expected = locationPayload(candidate);
      return ["virusLocationKind", "targetCardId", "targetServerId"].every(
        (key) => action.payload?.[key] === expected[key],
      );
    });
    if (!target) throw Error("corp_virus_location_binding_invalid");
    purgeCorpVirusLocation(state, action, target);
    drawCorpCards(state, utility.purgeDrawCount);
  } else throw Error("corp_virus_hand_mode_invalid");
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "corp_virus_hand_operation",
  };
}
