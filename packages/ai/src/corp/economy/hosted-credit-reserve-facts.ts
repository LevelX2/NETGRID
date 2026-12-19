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

/** The current free withdrawal also supports a plain rez-loaded finite reserve.
 * Loading and preparation retain their separate, narrower profile above. */
export function hostedWithdrawalProfile(definitionId: number | undefined) {
  const reloadable = hostedReserveProfile(definitionId);
  if (reloadable)
    return { payoutMaximum: reloadable.payoutMaximum, trashesWhenEmpty: false };
  if (definitionId === undefined) return;
  const card = planningCardByDefinitionId(definitionId);
  const start = card?.engine.lifecycle?.start_of_corp_turn;
  const withdrawal = start?.[0]?.effects[0];
  const loading = card?.engine.lifecycle?.on_rez;
  const reserve = card?.engine.restrictedHostedCreditSource;
  const payout = buildActionCardSemanticProfilesByDefinitionId()[
    definitionId
  ]?.functionalEffects?.find(
    (e) =>
      e.timing === "start_of_turn" &&
      e.target === "economy.hosted_credit_cashout" &&
      e.withdrawalMaximum !== undefined,
  );
  if (
    card?.side !== "corp" ||
    card.cardType !== "asset" ||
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
    !loading?.length ||
    !loading.every(
      (e) =>
        e.kind === "add_hosted_credits" &&
        e.target === "source" &&
        e.visibility === "public" &&
        e.perControllerCredits === undefined &&
        Number.isSafeInteger(e.amount) &&
        e.amount > 0,
    ) ||
    reserve?.counterType !== "bit" ||
    reserve.availability !== "corp_rezzed_root" ||
    reserve.usableFor.length !== 0 ||
    reserve.onEmpty !== "trash_source" ||
    reserve.refresh !== undefined ||
    Object.keys(card.engine).some(
      (key) =>
        ![
          "schemaVersion",
          "characteristics",
          "lifecycle",
          "restrictedHostedCreditSource",
        ].includes(key),
    ) ||
    Object.keys(card.engine.lifecycle ?? {}).some(
      (key) => key !== "start_of_corp_turn" && key !== "on_rez",
    )
  )
    return;
  return { payoutMaximum: payout.withdrawalMaximum, trashesWhenEmpty: true };
}

/** Mechanical profile for an automatic finite payout, not the later
 * optional amount-choice or a claim that depletion commutes with movement. */
export function automaticFiniteHostedWithdrawalProfile(
  definitionId: number | undefined,
): boolean {
  if (definitionId === undefined) return false;
  const card = planningCardByDefinitionId(definitionId);
  const lifecycle = card?.engine.lifecycle;
  const start = lifecycle?.start_of_corp_turn;
  const trigger = start?.[0];
  const payout = trigger?.effects[0];
  const loading = lifecycle?.on_rez;
  const reserve = card?.engine.restrictedHostedCreditSource;
  return Boolean(
    card?.side === "corp" &&
    card.cardType === "asset" &&
    Object.keys(card.engine).every((key) =>
      [
        "schemaVersion",
        "characteristics",
        "lifecycle",
        "restrictedHostedCreditSource",
      ].includes(key),
    ) &&
    lifecycle &&
    Object.keys(lifecycle).every(
      (key) => key === "on_rez" || key === "start_of_corp_turn",
    ) &&
    loading?.length &&
    loading.every(
      (effect) =>
        effect.kind === "add_hosted_credits" &&
        effect.target === "source" &&
        effect.visibility === "public" &&
        effect.perControllerCredits === undefined &&
        Number.isSafeInteger(effect.amount) &&
        effect.amount > 0,
    ) &&
    start?.length === 1 &&
    trigger &&
    Object.keys(trigger).every((key) =>
      ["simultaneousResolution", "condition", "effects"].includes(key),
    ) &&
    trigger.simultaneousResolution?.kind ===
      "order_independent_between_copies" &&
    trigger.condition?.kind === "source_has_hosted_credits" &&
    trigger.effects.length === 1 &&
    payout?.kind === "take_hosted_credits" &&
    payout.source === "source" &&
    payout.recipient === "controller" &&
    payout.mode === "up_to_amount_if_available" &&
    payout.visibility === "public" &&
    Number.isSafeInteger(payout.amount) &&
    payout.amount > 0 &&
    reserve?.counterType === "bit" &&
    reserve.availability === "corp_rezzed_root" &&
    reserve.usableFor.length === 0 &&
    reserve.onEmpty === "trash_source" &&
    reserve.refresh === undefined,
  );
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
