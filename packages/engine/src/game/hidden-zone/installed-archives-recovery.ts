import { bindActualArchivesRecovery } from "./corp-archives-recovery-origin";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendClicks, spendCredits } from "../state/economy-mutation";
import { definitionFor } from "../state/card-server-lookup";
import { buildLegalAction } from "../turn/action-builders";
import { findRebuiltOffer } from "../turn/source-bound-action";
import {
  type HiddenZoneNonSearchChoiceHandlerHost,
  startCorpArchivesToHqChoice,
} from "./nonsearch-choice-handlers";
import { installedArchivesRecoveryUtility } from "./installed-archives-recovery-contract";

export const INSTALLED_ARCHIVES_RECOVERY =
  "recover_installed_source_archives_card";

export function installedArchivesRecoveryActions(
  state: GameState,
): LegalAction[] {
  if (
    state.phase !== "corp_action_phase" ||
    state.timingPoint !== "corp_action.main" ||
    state.activeSide !== "corp" ||
    state.pendingChoice
  )
    return [];
  return state.corp.servers.flatMap((server) =>
    server.root.flatMap((id) => {
      const source = state.cardInstances[id];
      if (
        !source?.rezzed ||
        !source.faceup ||
        source.owner !== "corp" ||
        source.controller !== "corp" ||
        source.zone.side !== "corp" ||
        source.zone.zone !== "serverRoot" ||
        source.zone.serverId !== server.id ||
        source.maintenance === true
      )
        return [];
      const utility = installedArchivesRecoveryUtility(source.definitionId);
      const rule = utility?.activatedRecovery;
      const filter = utility?.filter?.cardType;
      const sourceAbilityId =
        utility &&
        canonicalCapabilityId(source.definitionId, utility.capabilityKey);
      if (
        !filter ||
        !state.corp.archives.some(
          (candidate) => definitionFor(state, candidate).type === filter,
        )
      )
        return [];
      if (
        !rule ||
        sourceAbilityId === undefined ||
        state.corp.clicks < rule.actions ||
        corpGeneralCreditAvailability(state) < rule.credits
      )
        return [];
      return [
        buildLegalAction(
          state,
          "corp",
          "trigger_ability",
          filter === "ice"
            ? "ICE aus dem Archiv ins HQ nehmen"
            : "Upgrade aus dem Archiv ins HQ nehmen",
          id,
          [{ clicks: rule.actions, credits: rule.credits }],
          {
            corpAbility: INSTALLED_ARCHIVES_RECOVERY,
            cardId: id,
            sourceDefinitionId: source.definitionId,
            installedArchivesRecovery: true,
            installedArchivesRecoveryTargetType: filter,
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityKey: utility!.capabilityKey,
            cardImplementationAbilityId: sourceAbilityId,
          },
          { abilityRef: { sourceCardInstanceId: id, sourceAbilityId } },
        ),
      ];
    }),
  );
}

export function executeInstalledArchivesRecovery(
  state: GameState,
  action: LegalAction,
  host: (
    state: GameState,
    action: LegalAction,
  ) => HiddenZoneNonSearchChoiceHandlerHost,
): boolean {
  if (action.payload?.corpAbility !== INSTALLED_ARCHIVES_RECOVERY) return false;
  const current = findRebuiltOffer(
    installedArchivesRecoveryActions(state).filter(
      (offer) => offer.source === action.source,
    ),
    action,
  );
  const cost = current?.costs[0];
  if (
    !current ||
    action.side !== "corp" ||
    action.type !== "trigger_ability" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.abilityRef?.sourceAbilityId !==
      current.abilityRef?.sourceAbilityId ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.costs.length !== 1 ||
    !cost ||
    cost.clicks !== action.costs[0]?.clicks ||
    cost.credits !== action.costs[0]?.credits
  )
    throw Error("ice_recovery_action_unbound");
  spendClicks(state, "corp", cost.clicks!);
  spendCredits(state, "corp", cost.credits!);
  action.payload = {
    ...action.payload,
    installedArchivesRecovery: true,
    installedArchivesRecoveryCredits: cost.credits!,
    installedArchivesRecoveryActions: cost.clicks!,
  };
  bindActualArchivesRecovery(state,current.source,installedArchivesRecoveryUtility(state.cardInstances[current.source]!.definitionId)!,{kind:"installed"},cost.credits!,cost.clicks!,action);
  startCorpArchivesToHqChoice(host(state, action), current.source);
  return true;
}
