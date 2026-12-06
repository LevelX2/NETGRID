import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";

/** Typed generated semantics establish the profile; current amounts remain Engine facts. */
export function hostedReserveProfile(definitionId: number | undefined) {
  if (definitionId === undefined) return;
  const card = planningCardByDefinitionId(definitionId);
  const semantics =
    buildActionCardSemanticProfilesByDefinitionId()[definitionId];
  const start = card?.engine.lifecycle?.start_of_corp_turn;
  const payout = semantics?.functionalEffects?.find(
    (e) =>
      e.timing === "start_of_turn" &&
      e.target === "economy.hosted_credit_cashout" &&
      e.withdrawalMaximum !== undefined,
  );
  const ability = card?.engine.abilities?.find(
    (a) =>
      a.kind === "activated" &&
      a.timing === "corp_main" &&
      a.effects.length === 1 &&
      a.effects[0]?.kind === "add_hosted_credits" &&
      a.effects[0].perControllerCredits !== undefined,
  );
  const withdrawal = start?.[0]?.effects[0];
  if (
    card?.side !== "corp" ||
    start?.length !== 1 ||
    !start[0]?.chooseHostedCreditAmount ||
    start[0].condition?.kind !== "source_has_hosted_credits" ||
    start[0].effects.length !== 1 ||
    withdrawal?.kind !== "take_hosted_credits" ||
    withdrawal.source !== "source" ||
    withdrawal.recipient !== "controller" ||
    withdrawal.mode !== "up_to_amount_if_available" ||
    withdrawal.visibility !== "public" ||
    !payout?.withdrawalMaximum ||
    payout.withdrawalMaximum !== withdrawal.amount ||
    !ability ||
    Object.keys(card.engine).some(
      (key) =>
        ![
          "schemaVersion",
          "characteristics",
          "installCapabilities",
          "creditLossRecovery",
          "lifecycle",
          "abilities",
        ].includes(key),
    ) ||
    Object.keys(card.engine.lifecycle ?? {}).some(
      (key) => key !== "start_of_corp_turn",
    ) ||
    card.engine.abilities?.some(
      (a) => a.kind !== "activated" || a.timing !== "corp_main",
    )
  )
    return;
  const load = semantics?.functionalEffects?.find(
    (e) => e.target === "economy.bank_load" && e.creditPoolGroups !== undefined,
  );
  if (!load?.creditPoolGroups)
    throw Error("hosted_reserve_typed_semantics_missing");
  return {
    payoutMaximum: payout.withdrawalMaximum,
    groups: load.creditPoolGroups,
    abilityId: canonicalCapabilityId(
      card.cardDefinitionId,
      ability.capabilityKey,
    ),
  };
}

export function reserveLoadFacts(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
) {
  const profile = hostedReserveProfile(candidate.sourceDefinitionId);
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (
    !profile ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "activated_card_ability" ||
    action.abilityRef?.sourceAbilityId !== profile.abilityId
  )
    return;
  const source = input.playerView.servers
    .flatMap((s) => s.root)
    .find((c) => c.instanceId === action.source);
  const amount = action.payload?.hostedCreditAddAmount;
  if (
    !source?.known ||
    !source.rezzed ||
    source.maintenance ||
    source.definitionId !== candidate.sourceDefinitionId ||
    action.payload?.cardImplementationAddsHostedCredits !== true ||
    !Number.isSafeInteger(amount) ||
    typeof amount !== "number" ||
    amount < 0 ||
    candidate.costProfile.clickCost !== 1 ||
    candidate.costProfile.creditCost !== 0 ||
    !candidate.functionalEffects?.some(
      (e) =>
        e.creditPoolGroups?.creditsPerGroup ===
          profile.groups.creditsPerGroup &&
        e.creditPoolGroups.creditsPerGroupGained ===
          profile.groups.creditsPerGroupGained,
    )
  )
    throw Error("hosted_reserve_load_binding_invalid");
  return { action, source, profile, amount, stored: source.counters?.bit ?? 0 };
}

export function reservePreparationFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const p = action.payload;
  if (
    !actionMatchesCurrentDecision(input, action) ||
    p?.reserveQuoteComplete !== true ||
    p.reserveQuoteActionId !== action.actionId ||
    p.reserveQuoteStateVersion !== input.playerView.stateVersion ||
    p.reserveQuoteAssumption !==
      "install_and_rez_then_one_load_without_intervening_effect"
  )
    return;
  const source =
    p.reserveQuotePhase === "install"
      ? input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === action.source,
        )
      : input.playerView.servers
          .flatMap((s) => s.root)
          .find((c) => c.instanceId === action.source);
  const profile = hostedReserveProfile(source?.definitionId);
  const values = [
    p.reserveQuoteSetupCredits,
    p.reserveQuotePoolAfterSetup,
    p.reserveQuoteLoadAmount,
    p.reserveQuoteStoredCredits,
    p.reserveQuotePayoutCap,
  ];
  if (
    !profile ||
    !source?.known ||
    source.definitionId !== p.reserveQuoteSourceDefinitionId ||
    action.type !==
      (p.reserveQuotePhase === "install" ? "install_card" : "rez_card") ||
    action.payload?.serverId !== p.reserveQuoteServerId ||
    !values.every(
      (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0,
    ) ||
    p.reserveQuotePayoutCap !== profile.payoutMaximum ||
    (p.reserveQuotePhase !== "install" && p.reserveQuotePhase !== "rez")
  )
    throw Error("hosted_reserve_preparation_quote_invalid");
  return {
    profile,
    phase: p.reserveQuotePhase as "install" | "rez",
    load: p.reserveQuoteLoadAmount as number,
    stored: p.reserveQuoteStoredCredits as number,
    cost: p.reserveQuoteSetupCredits as number,
  };
}
