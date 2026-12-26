import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import { lifecycleForDefinition } from "./card-capability-binding";
import { executeCardImplementationEffects } from "./effect-interpreter";

export const HOSTED_CREDIT_WITHDRAWAL = "corp_start.hosted_credit_withdrawal";

function withdrawal(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  id: CardInstanceId,
) {
  const instance = state.cardInstances[id];
  const definition = deps.definitionFor(state, id);
  const abilities = lifecycleForDefinition(definition)?.start_of_corp_turn;
  const ability = abilities?.[0],
    effect = ability?.effects[0];
  if (
    !instance ||
    instance.controller !== "corp" ||
    !instance.rezzed ||
    instance.maintenance ||
    instance.zone.zone !== "serverRoot" ||
    !state.corp.servers.some((s) => s.root.includes(id)) ||
    abilities?.length !== 1 ||
    !ability?.chooseHostedCreditAmount ||
    ability.effects.length !== 1 ||
    effect?.kind !== "take_hosted_credits" ||
    effect.mode !== "up_to_amount_if_available" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount! <= 0 ||
    effect.visibility !== "public" ||
    ability.condition?.kind !== "source_has_hosted_credits"
  )
    throw Error("hosted_credit_withdrawal_source_invalid");
  const stored = instance.counters?.bit ?? 0;
  if (!Number.isSafeInteger(stored) || stored <= 0)
    throw Error("hosted_credit_withdrawal_empty");
  return {
    definition,
    effect,
    stored,
    maximum: Math.min(stored, effect.amount!),
  };
}

export function startHostedCreditWithdrawal(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  id: CardInstanceId,
): void {
  if (state.pendingChoice)
    throw Error("hosted_credit_withdrawal_choice_already_open");
  const q = withdrawal(deps, state, id);
  state.pendingChoice = {
    choiceId: `${HOSTED_CREDIT_WITHDRAWAL}:${id}:${state.stateVersion + 1}`,
    source: HOSTED_CREDIT_WITHDRAWAL,
    sourceCardInstanceId: id,
    sourceCardDefinitionId: q.definition.id,
    side: "corp",
    kind: "select_option",
    prompt: "Choose credits to take from the source",
    presentationKey: "hosted_credit_withdrawal",
    options: Array.from({ length: q.maximum + 1 }, (_, amount) => ({
      id: `take_${amount}`,
      label: String(amount),
      value: amount,
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  };
}

export function resolveHostedCreditWithdrawal(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  action: LegalAction,
  ids: readonly string[],
): void {
  const choice = state.pendingChoice,
    id = choice?.sourceCardInstanceId;
  if (
    !choice ||
    choice.source !== HOSTED_CREDIT_WITHDRAWAL ||
    !id ||
    choice.stateVersion !== state.stateVersion ||
    action.side !== "corp" ||
    action.payload?.choiceId !== choice.choiceId
  )
    throw Error("hosted_credit_withdrawal_choice_binding_invalid");
  const q = withdrawal(deps, state, id);
  if (
    choice.sourceCardDefinitionId !== q.definition.id ||
    choice.options.length !== q.maximum + 1 ||
    choice.options.some((o, n) => o.id !== `take_${n}` || o.value !== n)
  )
    throw Error("hosted_credit_withdrawal_options_stale");
  const option =
    ids.length === 1 ? choice.options.find((o) => o.id === ids[0]) : undefined;
  if (!option || typeof option.value !== "number")
    throw Error("hosted_credit_withdrawal_amount_invalid");
  delete state.pendingChoice;
  const result = executeCardImplementationEffects(
    state,
    {
      sourceCardId: id,
      sourceDefinitionId: q.definition.id,
      sourceTitle: q.definition.title,
      controller: "corp",
      reason: "start_of_turn",
      takeHostedCredits: (source, side, amount) =>
        deps.takeHostedCredits(state, source, side, amount),
    },
    [{ ...q.effect, amount: option.value }],
  );
  action.payload = {
    ...action.payload,
    sourceDefinitionId: q.definition.id,
    cardId: id,
    hostedCreditWithdrawalResolved: true,
    // This choice executes one take effect. Public effect IDs are allocated
    // in append order by buildEventWithHost before recipient filtering.
    hostedCreditWithdrawalEffectId: action.resolvedEffects?.length ?? 0,
    ...result.publicPayload,
  };
  deps.appendResolvedEffectsToPayload(action, result.resolvedEffects);
}
