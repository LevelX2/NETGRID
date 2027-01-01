import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  canPayMaintenanceEntryCost,
  payMaintenanceEntryCost,
} from "../../mechanics/maintenance-state";
import { advancementTargetIds } from "../../mechanics/corp-development";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendClick, spendCredits } from "../state/economy-mutation";
import { installedCorpPosition } from "../../mechanics/public-counter-mutations";
import { definitionFor } from "../state/card-server-lookup";
import { placeAdvancementCounters } from "../counters/place-advancement-counters";
import { selectedChoiceIds } from "../choices/choice-validation";

export const CORP_START_OVERLOAD_ADVANCE = "corp_start.overload_advance";

function currentOffer(state: GameState, sourceId: CardInstanceId) {
  const source = state.cardInstances[sourceId];
  const rule =
    source &&
    cardImplementationForDefinitionId(source.definitionId)
      ?.uniqueDirectLongtail;
  if (
    !source ||
    rule?.kind !== "corp_start_overload_advance" ||
    source.controller !== "corp" ||
    !source.rezzed ||
    !canPayMaintenanceEntryCost(state, sourceId) ||
    !state.corp.servers.some((s) => s.root.includes(sourceId)) ||
    state.activeSide !== "corp" ||
    state.phase !== "corp_draw_phase" ||
    state.run ||
    state.corp.clicks < 1 ||
    corpGeneralCreditAvailability(state) < rule.creditCost
  )
    return;
  if (
    !Number.isSafeInteger(rule.creditCost) ||
    rule.creditCost < 0 ||
    !Number.isSafeInteger(rule.advancement) ||
    rule.advancement <= 0
  )
    throw Error("corp_start_overload_advance_rule_invalid");
  const targets = advancementTargetIds(state, true);
  if (!targets.length) return;
  return { source, rule, targets };
}

export function hasCorpStartOverloadAdvance(
  state: GameState,
  source: CardInstanceId,
) {
  return currentOffer(state, source) !== undefined;
}

export function openCorpStartOverloadAdvance(
  state: GameState,
  sourceId: CardInstanceId,
): boolean {
  const offer = currentOffer(state, sourceId);
  if (!offer) return false;
  if (
    state.pendingChoice ||
    !state.corpTurnFlags?.corpStartOfTurnResolvedSourceIds?.includes(sourceId)
  )
    throw Error("corp_start_overload_advance_timing_unbound");
  const version = state.stateVersion + 1;
  state.pendingChoice = {
    choiceId: `${CORP_START_OVERLOAD_ADVANCE}:${sourceId}:${version}`,
    stateVersion: version,
    source: CORP_START_OVERLOAD_ADVANCE,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: offer.source.definitionId,
    side: "corp",
    kind: "select_cards",
    presentationKey: "corp_start_overload_advance",
    prompt: "Überlasten, um Entwicklungsmarker zu legen?",
    visibility: "hidden_info_barrier",
    minSelections: 1,
    maxSelections: 1,
    options: [
      ...offer.targets.map((id) => {
        const card = definitionFor(state, id);
        const position = installedCorpPosition(state, id);
        if (position?.kind !== "installed_corp_card" || position.area !== "root")
          throw Error("corp_start_overload_advance_target_position_missing");
        return {
          id,
          value: id,
          label: card.title,
          metadata: {
            targetDefinitionId: card.id,
            targetServerId: position.serverId,
            creditCost: offer.rule.creditCost,
            amount: offer.rule.advancement,
            placements: [
              {
                definitionId: card.id,
                title: card.title,
                amount: offer.rule.advancement,
                serverId: position.serverId,
                rootPosition:
                  Number(position.positionKey.slice("root:".length)) + 1,
              },
            ],
          },
        };
      }),
      { id: "decline", value: "decline", label: "Verzichten" },
    ],
  };
  return true;
}

export function resolveCorpStartOverloadAdvance(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  const choice = state.pendingChoice,
    id = choice?.sourceCardInstanceId;
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    !choice ||
    choice.source !== CORP_START_OVERLOAD_ADVANCE ||
    !id ||
    choice.choiceId !== action.payload?.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    player.side !== "corp" ||
    action.side !== "corp" ||
    selected.length !== 1 ||
    !choice.options.some((o) => o.id === selected[0])
  )
    throw Error("corp_start_overload_advance_choice_unbound");
  const target = selected[0]!;
  if (target !== "decline") {
    const offer = currentOffer(state, id);
    const option = choice.options.find((o) => o.id === target);
    if (
      !offer ||
      offer.source.definitionId !== choice.sourceCardDefinitionId ||
      !offer.targets.includes(target) ||
      option?.value !== target ||
      option.metadata?.amount !== offer.rule.advancement ||
      option.metadata?.creditCost !== offer.rule.creditCost ||
      option.metadata?.targetDefinitionId !== definitionFor(state, target).id ||
      option.metadata?.targetServerId !==
        state.corp.servers.find((s) => s.root.includes(target))?.id
    )
      throw Error("corp_start_overload_advance_choice_changed");
    spendCredits(state, "corp", offer.rule.creditCost);
    // This is the first action given up before the draw, not a basic advance.
    spendClick(state, "corp");
    payMaintenanceEntryCost(state, id);
    placeAdvancementCounters(
      state,
      action,
      { sourceCardId: id, sourceDefinitionId: offer.source.definitionId },
      {
        kind: "distribute_advancement_counters",
        amount: offer.rule.advancement,
        target: "installed_advanceable_cards",
        distribution: "single_target",
        installedSinceTurnStart: true,
        visibility: "public",
      },
      [[target, offer.rule.advancement]],
    );
    (action.resolvedEffects ??= []).push({
      effectId: `corp-start-advance-forgo:${choice.choiceId}`,
      kind: "lose_actions",
      visibility: "public",
      side: "corp",
      amount: 1,
      sourceDefinitionId: offer.source.definitionId,
    });
    action.payload = {
      ...action.payload,
      maintenanceSourceCardId: id,
      sourceDefinitionId: offer.source.definitionId,
      paidCredits: offer.rule.creditCost,
      corpStartOverloadAdvancePaid: true,
      advancementCounterChoiceResolved: true,
      addedAdvancementCounters: offer.rule.advancement,
    };
  }
  delete state.pendingChoice;
}
