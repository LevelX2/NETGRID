import {
  bindChoiceSource,
  type ChoiceOption,
  type ChoiceRequest,
  type CorpIceInstallChoiceQuote,
  type GameState,
  type LegalAction,
  type ServerId,
} from "@netgrid/shared";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import {
  corpIcePostInstallRezProjectionPayload,
  projectCorpIceRezCostAfterInstall,
} from "../payment";
import { corpIcePlacementRunProjectionPayload } from "./corp-ice-placement-run-projection";

/** Both score-reward entry points use the ordinary placement/rez producers.
 * The offered price remains owned by the native sequence's install-cost quote. */
export function corpIceInstallChoiceQuote(
  state: GameState,
  choice: ChoiceRequest,
  option: ChoiceOption,
  actions: readonly LegalAction[],
): CorpIceInstallChoiceQuote | undefined {
  if (
    choice.side !== "corp" ||
    !choice.sourceCardInstanceId ||
    !choice.sourceCardDefinitionId
  )
    return;
  const source = state.cardInstances[choice.sourceCardInstanceId];
  const spec = engineCardByDefinitionId(choice.sourceCardDefinitionId)?.engine
    .scoredAgenda;
  const kind =
    spec?.kind === "score_install_hq_ice_on_distinct_forts"
      ? "card_implementation.score_install_hq_ice_on_distinct_forts"
      : spec?.kind === "score_draw_or_install_hq_non_agenda"
        ? "scored_agenda.draw_or_install"
        : undefined;
  if (
    !kind ||
    choice.source !==
      bindChoiceSource(kind, { sourceCardId: choice.sourceCardInstanceId })
  )
    return;
  if (
    !source ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    !state.corp.scoreArea.includes(source.instanceId)
  )
    throw Error("corp_ice_install_choice_source_invalid");
  const cardId = option.value;
  const card =
    typeof cardId === "string" ? state.cardInstances[cardId] : undefined;
  if (
    !card ||
    engineCardByDefinitionId(card.definitionId)?.cardType !== "ice" ||
    option.selectable === false
  )
    return;
  const matching = actions.filter(
    (a) =>
      a.side === "corp" &&
      a.type === "resolve_choice" &&
      a.choiceRequirements?.[0]?.choiceId === choice.choiceId,
  );
  const action = matching[0],
    targetServerId = option.metadata?.targetServerId,
    installCredits = option.metadata?.creditCost;
  if (
    matching.length !== 1 ||
    !action ||
    state.pendingChoice?.choiceId !== choice.choiceId ||
    typeof targetServerId !== "string" ||
    !Number.isSafeInteger(installCredits) ||
    installCredits! < 0 ||
    installCredits! > state.corp.credits ||
    !state.corp.hq.includes(card.instanceId)
  )
    throw Error("corp_ice_install_choice_binding_invalid");
  const binding: Omit<CorpIceInstallChoiceQuote, "projection"> = {
    schemaVersion: 1,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    choiceId: choice.choiceId,
    optionId: option.id,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    cardId: card.instanceId,
    definitionId: card.definitionId,
    targetServerId: targetServerId as ServerId,
    installCredits: installCredits!,
    ...(option.metadata?.iceInstallIndex === undefined
      ? {}
      : {
          iceInstallIndex: option.metadata.iceInstallIndex,
        }),
  };
  const run = corpIcePlacementRunProjectionPayload(state, action, binding);
  if (!run) throw Error("corp_ice_install_choice_projection_binding_invalid");
  const rez = projectCorpIceRezCostAfterInstall(
    state,
    card.instanceId,
    binding.targetServerId,
  );
  return {
    ...binding,
    projection: {
      ...corpIcePostInstallRezProjectionPayload(rez),
      ...run,
    },
  };
}
