import { sameOrder } from "../../mechanics/same-order";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type {
  CorpDrawHorizonQuote,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { corpDrawCounts } from "../hidden-zone/corp-draw-counts";
import {
  installCorpRootCardFromEffect,
  type InstallCardHost,
} from "./install-card";
import {
  hqUpgradeInstallOptions,
  HQ_UPGRADE_INSTALL_SOURCE,
} from "./hq-upgrade-install-sequence";

export function quoteCorpInstallDrawHorizon(
  state: GameState,
  action: LegalAction,
  hostForState: (state: GameState) => InstallCardHost,
  projectActivation: () => GameState,
): CorpDrawHorizonQuote | undefined {
  if (action.side !== "corp" || action.type !== "activated_card_ability")
    return;
  const source = state.cardInstances[action.source];
  const ability =
    source &&
    engineCardByDefinitionId(source.definitionId)?.engine.abilities?.find(
      (a) =>
        a.kind === "activated" &&
        canonicalCapabilityId(source.definitionId, a.capabilityKey) ===
          action.payload?.cardImplementationAbilityId,
    );
  const effect = ability?.effects.length === 1 ? ability.effects[0] : undefined;
  if (effect?.kind !== "install_hq_upgrades_same_fort_then_draw") return;
  const binding = {
    schemaVersion: "corp-draw-horizon-v1" as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    timingPoint: state.timingPoint,
    sourceCardInstanceId: source!.instanceId,
    sourceDefinitionId: source!.definitionId,
  };
  const first = projectActivation();
  const sequence = first.hqUpgradeInstallSequence;
  if (!sequence || first.pendingChoice?.source !== HQ_UPGRADE_INSTALL_SOURCE)
    return {
      ...binding,
      complete: false,
      reason: "installation_response_required",
    };
  delete first.pendingChoice;
  const bounds = {
    grossDrawCountMaximum: 0,
    netDeckConsumptionMaximum: 0,
    netHandDeltaMaximum: -Number.MAX_SAFE_INTEGER,
    mandatoryBaseDrawCountMaximum: 1,
    mandatoryGrossDrawCountMaximum: 1,
    mandatoryVirusDrawCountMaximum: 0,
  };
  let visits = 0;
  let incomplete:
    | Extract<CorpDrawHorizonQuote, { complete: false }>["reason"]
    | undefined;
  const walk = (before: GameState, current: typeof sequence): void => {
    const options = hqUpgradeInstallOptions(hostForState(before), current);
    for (const option of options) {
      if (++visits > 256) {
        incomplete = "projection_branch_limit";
        return;
      }
      const after = cloneGameStateForAction(before);
      const server = installCorpRootCardFromEffect(
        hostForState(after),
        structuredClone(action),
        String(option.value),
        option.metadata!.targetServerId!,
      );
      if (
        after.pendingChoice ||
        after.eventModificationWindow ||
        after.replacementWindow ||
        after.imminentEvent
      ) {
        incomplete = "installation_response_required";
        return;
      }
      if (!sameOrder(before.corp.rd, after.corp.rd)) {
        incomplete = "installation_changed_draw_pile";
        return;
      }
      const installedCardIds = [
        ...current.installedCardIds,
        String(option.value),
      ];
      const draw = corpDrawCounts(after, current.drawCount);
      bounds.grossDrawCountMaximum = Math.max(
        bounds.grossDrawCountMaximum,
        draw.grossDrawCount,
      );
      bounds.netDeckConsumptionMaximum = Math.max(
        bounds.netDeckConsumptionMaximum,
        draw.grossDrawCount - draw.replacement.postDrawDispositionCount,
      );
      bounds.netHandDeltaMaximum = Math.max(
        bounds.netHandDeltaMaximum,
        after.corp.hq.length -
          state.corp.hq.length +
          draw.grossDrawCount -
          draw.replacement.postDrawDispositionCount,
      );
      bounds.mandatoryBaseDrawCountMaximum = Math.max(
        bounds.mandatoryBaseDrawCountMaximum,
        draw.mandatory.baseCount,
      );
      bounds.mandatoryVirusDrawCountMaximum = Math.max(
        bounds.mandatoryVirusDrawCountMaximum,
        draw.mandatory.virusDrawCount,
      );
      bounds.mandatoryGrossDrawCountMaximum = Math.max(
        bounds.mandatoryGrossDrawCountMaximum,
        draw.mandatoryGrossDrawCount,
      );
      if (installedCardIds.length < current.maxCards)
        walk(after, { ...current, installedCardIds, serverId: server.id });
      if (incomplete) return;
    }
  };
  walk(first, sequence);
  if (incomplete) return { ...binding, complete: false, reason: incomplete };
  if (!visits) throw Error("corp_install_draw_projection_has_no_installation");
  return { ...binding, complete: true, ...bounds };
}
