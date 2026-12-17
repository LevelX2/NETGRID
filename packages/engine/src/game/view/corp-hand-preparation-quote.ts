import { corpOperationOrigin } from "../../mechanics/corp-operation-origin";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { maxHandSize } from "../../ability-engine/effective-values";
import {
  projectLegalActionForQuote,
  projectLegalActionTransitionForQuote,
  installationQuotePrivateBoundaryCrossed,
} from "../action-quote-projection";
import { visibleCorpInstalledDrawQuotes } from "./visible-corp-installed-draw-quote";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";

/** Reuse the native install, rez/checkpoint and replacement-aware draw owners. */
export function visibleCorpHandPreparationQuote(
  state: GameState,
  action: LegalAction,
  rezOfferFor: (state: GameState, sourceId: string) => LegalAction | undefined,
): LegalAction["corpHandPreparationQuote"] {
  if (
    action.side !== "corp" ||
    action.type !== "install_card" ||
    action.payload?.placement !== "root" ||
    state.run ||
    state.pendingChoice ||
    state.timingPoint !== "corp_action.main"
  )
    return;
  const source = state.cardInstances[action.source];
  if (
    !source ||
    !corpOperationOrigin(state,source.instanceId)
  )
    return;
  const abilities = engineCardByDefinitionId(
    source.definitionId,
  )?.engine.abilities?.filter(
    (a) =>
      a.kind === "activated" &&
      a.timing === "corp_main" &&
      !a.condition &&
      !a.limit &&
      a.costs.length === 1 &&
      a.costs[0]?.kind === "action" &&
      a.costs[0].amount === 1 &&
      a.effects.length === 1 &&
      ["corp_draw_then_discard", "corp_rd_top_reorder_then_draw"].includes(
        a.effects[0]!.kind,
      ),
  );
  if (abilities?.length !== 1) return;
  const ability = abilities[0]!,
    effect = ability.effects[0]!;
  const binding = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    assumption: "after_install_and_normal_rez_before_activation" as const,
  };
  if (action.choiceRequirements?.length)
    return {
      ...binding,
      complete: false,
      reason: "installation_response_required",
    };
  const prepared = projectLegalActionForQuote(state, action);
  if (
    prepared.pendingChoice ||
    prepared.eventModificationWindow ||
    prepared.winner ||
    installationQuotePrivateBoundaryCrossed(state, prepared, action.source)
  )
    return {
      ...binding,
      complete: false,
      reason: "installation_response_required",
    };
  let rezCredits = 0;
  if (!prepared.cardInstances[source.instanceId]!.rezzed) {
    const rez = rezOfferFor(prepared, source.instanceId);
    if (
      !rez ||
      rez.choiceRequirements?.length ||
      rez.costs.some((c) => Object.keys(c).some((k) => k !== "credits"))
    )
      return { ...binding, complete: false, reason: "rez_unavailable" };
    rezCredits = rez.costs.reduce((n, c) => n + (c.credits ?? 0), 0);
    projectLegalActionTransitionForQuote(prepared, rez, undefined, {
      mutateOwnedProjection: true,
    });
  }
  if (
    prepared.pendingChoice ||
    prepared.eventModificationWindow ||
    prepared.winner ||
    installationQuotePrivateBoundaryCrossed(state, prepared, action.source)
  )
    return { ...binding, complete: false, reason: "rez_response_required" };
  const draw = visibleCorpInstalledDrawQuotes(prepared, source.instanceId).find(
    (q) => q.capabilityKey === ability.capabilityKey,
  );
  if (!draw) throw Error("corp_hand_preparation_draw_quote_missing");
  const zone = prepared.cardInstances[source.instanceId]!.zone;
  if (zone.zone !== "serverRoot" || !zone.serverId)
    throw Error("corp_hand_preparation_installation_unbound");
  return {
    ...binding,
    complete: true,
    serverId: zone.serverId,
    installCost: {
      clicks: action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0),
      credits: action.costs.reduce((n, c) => n + (c.credits ?? 0), 0),
    },
    rezCredits,
    creditsAfterPreparation: prepared.corp.credits,
    generalCreditsAfterPreparation: corpGeneralCreditAvailability(prepared),
    clicksAfterPreparation: prepared.corp.clicks,
    handCountAfterPreparation: prepared.corp.hq.length,
    handLimitAfterPreparation: maxHandSize(prepared, "corp"),
    rdCountAfterPreparation: prepared.corp.rd.length,
    netHandGain:
      draw.netRdConsumption -
      (effect.kind === "corp_draw_then_discard" ? effect.discardCount : 0),
    draw: { ...draw, stateVersion: state.stateVersion },
  };
}
