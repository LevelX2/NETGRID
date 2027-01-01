import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { validCorpInstalledDrawQuote } from "./corp-installed-draw-quote";
import { corpHandArchiveFunction } from "./corp-hand-archive-facts";
import { actionMatchesCurrentDecision } from "./current-legal-action";
const count = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
export function validateCorpHandPreparationQuote(action: LegalAction) {
  const q = action.corpHandPreparationQuote;
  if (q === undefined) return;
  const ability = q && corpHandArchiveFunction(q.sourceDefinitionId);
  const effect = ability?.effects[0];
  if (
    !q ||
    q.schemaVersion !== 1 ||
    action.side !== "corp" ||
    action.type !== "install_card" ||
    q.actionId !== action.actionId ||
    !count(q.stateVersion) ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.sourceCardInstanceId !== action.source ||
    !ability ||
    (effect?.kind !== "corp_draw_then_discard" &&
      effect?.kind !== "corp_rd_top_reorder_then_draw") ||
    q.assumption !== "after_install_and_normal_rez_before_activation" ||
    (q.complete !== true &&
      (q.complete !== false ||
        ![
          "installation_response_required",
          "rez_unavailable",
          "rez_response_required",
        ].includes(q.reason))) ||
    (q.complete &&
      (!q.draw ||
        !validCorpInstalledDrawQuote(q.draw, q.stateVersion) ||
        q.draw.sourceCardInstanceId !== action.source ||
        q.draw.sourceDefinitionId !== q.sourceDefinitionId ||
        q.draw.capabilityKey !== ability.capabilityKey ||
        q.draw.baseDrawCount !== effect.drawCount ||
        typeof q.serverId !== "string" ||
        q.serverId.length === 0 ||
        !Number.isSafeInteger(q.netHandGain) ||
        q.generalCreditsAfterPreparation > q.creditsAfterPreparation ||
        ![
          q.installCost?.clicks,
          q.installCost?.credits,
          q.rezCredits,
          q.creditsAfterPreparation,
          q.generalCreditsAfterPreparation,
          q.clicksAfterPreparation,
          q.handCountAfterPreparation,
          q.handLimitAfterPreparation,
          q.rdCountAfterPreparation,
        ].every(count) ||
        q.installCost.clicks !==
          actionClickCost(action) ||
        q.installCost.credits !==
          actionCreditCost(action) ||
        q.netHandGain !==
          q.draw.netRdConsumption -
            (effect?.kind === "corp_draw_then_discard"
              ? effect.discardCount
              : 0)))
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Supply the current native install/rez and replacement-aware hand-function preparation facts.",
    });
  const binding = {
    schemaVersion: q.schemaVersion,
    actionId: q.actionId,
    stateVersion: q.stateVersion,
    sourceCardInstanceId: q.sourceCardInstanceId,
    sourceDefinitionId: q.sourceDefinitionId,
    assumption: q.assumption,
  };
  if (!q.complete)
    return { ...binding, complete: false as const, reason: q.reason };
  const d = q.draw;
  return {
    ...binding,
    complete: true as const,
    serverId: q.serverId,
    installCost: {
      clicks: q.installCost.clicks,
      credits: q.installCost.credits,
    },
    rezCredits: q.rezCredits,
    creditsAfterPreparation: q.creditsAfterPreparation,
    generalCreditsAfterPreparation: q.generalCreditsAfterPreparation,
    clicksAfterPreparation: q.clicksAfterPreparation,
    handCountAfterPreparation: q.handCountAfterPreparation,
    handLimitAfterPreparation: q.handLimitAfterPreparation,
    rdCountAfterPreparation: q.rdCountAfterPreparation,
    netHandGain: q.netHandGain,
    draw: {
      sourceCardInstanceId: d.sourceCardInstanceId,
      sourceDefinitionId: d.sourceDefinitionId,
      capabilityKey: d.capabilityKey,
      stateVersion: d.stateVersion,
      assumption: d.assumption,
      baseDrawCount: d.baseDrawCount,
      grossDrawCount: d.grossDrawCount,
      rdCardsReturnedAfterDrawCount: d.rdCardsReturnedAfterDrawCount,
      netRdConsumption: d.netRdConsumption,
      nextMandatoryBaseDrawCount: d.nextMandatoryBaseDrawCount,
      nextMandatoryGrossDrawCount: d.nextMandatoryGrossDrawCount,
      requiredRdCount: d.requiredRdCount,
    },
  };
}
export function currentCorpHandPreparationQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateCorpHandPreparationQuote(action);
  if (
    input.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action) ||
    input.playerView.run ||
    input.playerView.pendingChoice ||
    input.playerView.timingPoint !== "corp_action.main"
  )
    return;
  const source = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === action.source,
  );
  if (!q) {
    const effect =
      source?.definitionId &&
      corpHandArchiveFunction(source.definitionId)?.effects[0];
    if (
      action.type === "install_card" &&
      action.payload?.placement === "root" &&
      effect &&
      ["corp_draw_then_discard", "corp_rd_top_reorder_then_draw"].includes(
        effect.kind,
      )
    )
      throw new PlanResolutionFailure("engine_quote_contract_failed", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: [action.type],
        owner: "rules_contract",
        removalCondition:
          "Supply the conditional native installation facts for the current HQ hand function.",
      });
    return;
  }
  if (
    !source?.known ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    source.definitionId !== q.sourceDefinitionId
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      owner: "rules_contract",
      removalCondition:
        "Bind the conditional installed hand function to its current HQ source.",
    });
  return { quote: q, source };
}
