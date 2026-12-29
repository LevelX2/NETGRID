import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { CORP_ARCHIVES_ICE_HOST_REZ } from "../rez/corp-archives-ice-host-rez";
import { corpMayRezWithPrintedRestriction } from "../rez/corp-printed-rez-restrictions";
import {
  effectDrivenCorpIceRezAgendaPointCost,
  effectDrivenCorpIceRezVariants,
} from "../rez/rez-card";
import { selectedChoiceIds } from "../choices/choice-validation";
import { iceIsBugRezLocked } from "../counters/ice-bug-counters";
import { quoteCorpRezCost } from "../payment/corp-rez-cost";
import { definitionFor } from "../state/card-server-lookup";
import { forgetTurnDerezTarget } from "../../mechanics/turn-ice-derez-state";

export const TEMPORARY_NAMED_ICE_REZ_CHOICE =
  "runner_end.rez_temporarily_derezzed_ice";

function currentOptions(state: GameState) {
  const record = state.runnerTurnFlags?.temporaryNamedIceDerez?.[0];
  if (!record) return;
  const { target, targetDefinitionId } = record;
  const instance = state.cardInstances[target];
  const server = state.corp.servers.find(({ ice }) => ice.includes(target));
  const definition = instance && definitionFor(state, target);
  if (
    !server ||
    instance?.controller !== "corp" ||
    instance.rezzed ||
    definition?.type !== "ice" ||
    definition.id !== targetDefinitionId ||
    iceIsBugRezLocked(instance) ||
    !corpMayRezWithPrintedRestriction(state, targetDefinitionId) ||
    effectDrivenCorpIceRezAgendaPointCost(definition) !== 0
  )
    return { record, server, variants: [] };
  const variants = effectDrivenCorpIceRezVariants(definition, 0).filter(
    (variant) =>
      quoteCorpRezCost(state, target, {
        waiveBaseCreditCost: true,
        additionalCreditCost: variant.additionalCreditCost,
      }).finalCredits === 0,
  );
  return { record, server, variants };
}

export function advanceTemporaryNamedIceRez(
  state: GameState,
  action: LegalAction,
): boolean {
  if (state.activeSide !== "runner" || state.run || state.pendingChoice)
    throw Error("temporary_named_ice_rez_window_invalid");
  let current = currentOptions(state);
  while (current && !current.variants.length) {
    forgetTurnDerezTarget(state, current.record.target);
    current = currentOptions(state);
  }
  if (!current) return false;
  const { record, server, variants } = current;
  if (!server) throw Error("temporary_named_ice_rez_server_not_found");
  const targetIcePosition = server.ice.indexOf(record.target);
  const title = definitionFor(state, record.target).title;
  const slot = {
    targetServerId: server.id,
    targetIcePosition,
    cardTitle: title,
    targetDefinitionId: record.targetDefinitionId,
    targetCardInstanceId: record.target,
  };
  state.pendingChoice = {
    choiceId: `${TEMPORARY_NAMED_ICE_REZ_CHOICE}:${state.stateVersion + 1}`,
    source: TEMPORARY_NAMED_ICE_REZ_CHOICE,
    sourceCardDefinitionId: record.sourceDefinitionId,
    side: "corp",
    kind: "select_option",
    presentationKey: "generic_select_option",
    prompt: "Zuvor derezztes ICE kostenlos rezzen?",
    options: [
      ...variants.map((variant) => ({
        id: `rez:${variant.variantId}`,
        value: variant.variantId,
        label: variant.label,
        publicLabel: variant.label,
        metadata: { ...slot, optionKind: "rez" },
      })),
      {
        id: "decline",
        value: "decline",
        label: "Nicht rezzen",
        publicLabel: "Nicht rezzen",
        metadata: { ...slot, optionKind: "decline" },
      },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  };
  action.payload = {
    ...action.payload,
    namedIceRezOpenedSourceDefinitionId: record.sourceDefinitionId,
    namedIceRezOpenedTargetDefinitionId: record.targetDefinitionId,
    namedIceRezOpenedServerId: server.id,
    namedIceRezOpenedPosition: targetIcePosition,
  };
  return true;
}

export function resolveTemporaryNamedIceRez(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  rez: (target: CardInstanceId, action: LegalAction) => void,
): boolean {
  const choice = state.pendingChoice;
  const selected = selectedChoiceIds(player.selectedChoices);
  const current = currentOptions(state);
  if (
    !current?.variants.length ||
    !current.server ||
    choice?.source !== TEMPORARY_NAMED_ICE_REZ_CHOICE ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    choice.sourceCardDefinitionId !== current.record.sourceDefinitionId ||
    selected.length !== 1
  )
    throw Error("temporary_named_ice_rez_choice_invalid");
  const { record, server, variants } = current;
  const option = choice.options.find(({ id }) => id === selected[0]);
  const variant = variants.find(
    ({ variantId }) => `rez:${variantId}` === option?.id,
  );
  if (!option || (!variant && option.id !== "decline"))
    throw Error("temporary_named_ice_rez_selected_option_invalid");
  const targetIcePosition = server.ice.indexOf(record.target);
  if (
    option.metadata?.targetCardInstanceId !== record.target ||
    option.metadata.targetIcePosition !== targetIcePosition ||
    option.metadata.targetServerId !== server.id
  )
    throw Error("temporary_named_ice_rez_target_moved");
  delete state.pendingChoice;
  forgetTurnDerezTarget(state, record.target);
  if (variant) {
    const rezAction: LegalAction = {
      ...action,
      type: "rez_ice" as const,
      source: record.target,
      costs: [{ credits: 0 }],
      payload: { ...variant.payload, cardId: record.target },
    };
    rez(record.target, rezAction);
    if (
      rezAction.payload?.rezCostPaid !== 0 ||
      !state.cardInstances[record.target]?.rezzed
    )
      throw Error("temporary_named_ice_rez_was_not_free");
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      ...(rezAction.resolvedEffects ?? []),
    ];
  }
  action.payload = {
    ...action.payload,
    namedIceRezResolvedSourceDefinitionId: record.sourceDefinitionId,
    namedIceRezResolvedTargetDefinitionId: record.targetDefinitionId,
    namedIceRezResolvedServerId: server.id,
    namedIceRezResolvedPosition: targetIcePosition,
    namedIceRezResolved: Boolean(variant),
    ...(variant ? { namedIceRezCreditsPaid: 0 } : {}),
  };
  if (state.winner) return true;
  const nested = state.pendingChoice as GameState["pendingChoice"];
  if (nested) {
    if (
      !variant ||
      nested.source !== CORP_ARCHIVES_ICE_HOST_REZ ||
      nested.sourceCardInstanceId !== record.target ||
      nested.sourceCardDefinitionId !== record.targetDefinitionId ||
      nested.continuation
    )
      throw Error("temporary_named_ice_rez_unbound_continuation");
    nested.continuation = {
      family: "temporary_named_ice_rez",
      originActionId: action.actionId,
      sourceCardInstanceId: record.target,
      sourceCardDefinitionId: record.targetDefinitionId,
      targetServerId: server.id,
      targetIcePosition,
      createdAtStateVersion: state.stateVersion + 1,
    };
    action.payload.archivesIceHostChoiceOpened = true;
    return true;
  }
  return advanceTemporaryNamedIceRez(state, action);
}
