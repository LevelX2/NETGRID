import { isChoiceSourceOf, readChoiceBindings } from "@netgrid/shared";
import type {
  CorpAccessDamagePaymentOutcome,
  CorpAccessDamagePaymentQuote,
  GameState,
  ImminentEvent,
  LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { projectLegalActionTransitionForQuote } from "../action-quote-projection";
import { quoteDamagePacketSequence } from "../damage/damage-packet-quote";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";
import { isConcealedRunnerResource } from "./card-view";

export function visibleCorpAccessDamagePaymentQuote(
  state: GameState,
  action: LegalAction,
  paymentOptionId = "pay",
): CorpAccessDamagePaymentQuote | undefined {
  const choice = state.pendingChoice;
  if (
    action.side !== "corp" ||
    action.type !== "resolve_choice" ||
    !isChoiceSourceOf(choice?.source, "p3_35.access_payment")
  )
    return undefined;
  const sourceCardInstanceId = choice.sourceCardInstanceId;
  const sourceDefinitionId = choice.sourceCardDefinitionId;
  const run = state.run;
  const requirement = action.choiceRequirements?.[0];
  const {
    sourceCardId: source,
    effectIndex,
    stateVersion: version,
  } = readChoiceBindings(choice.source, "p3_35.access_payment") ?? {};
  if (
    !sourceCardInstanceId ||
    source !== sourceCardInstanceId ||
    !sourceDefinitionId ||
    state.cardInstances[sourceCardInstanceId]?.definitionId !==
      sourceDefinitionId ||
    effectIndex === undefined ||
    !run ||
    run.accessedCardId !== sourceCardInstanceId ||
    choice.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    version !== state.stateVersion ||
    action.timingPoint !== "access.resolve_card" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    requirement?.choiceId !== choice.choiceId ||
    (paymentOptionId !== "pay" &&
      !requirement.optionIds.includes(paymentOptionId)) ||
    !requirement.optionIds.includes("decline")
  )
    throw Error("corp_access_damage_payment_quote_binding_invalid");
  const effect =
    cardImplementationForDefinitionId(sourceDefinitionId)?.accessEffects?.[
      effectIndex
    ];
  if (effect?.cost?.kind === "remove_all_source_advancement") return undefined;
  if (effect?.cost?.kind !== "corp_may_pay_credits")
    throw Error("corp_access_damage_payment_quote_source_invalid");
  const variable = effect.cost.repeat === "per_damage_increment";
  if (variable !== (paymentOptionId !== "pay")) return undefined;
  const option = choice.options.find((entry) => entry.id === paymentOptionId);
  const packages = variable ? Number(option?.value) : 1;
  if (
    !Number.isSafeInteger(packages) ||
    packages <= 0 ||
    (variable &&
      (option?.metadata?.creditCost !== packages * effect.cost.amount ||
        option.id !== `pay_${packages}`)) ||
    (!variable &&
      (requirement.optionIds.length !== 2 ||
        !requirement.optionIds.includes("pay")))
  )
    throw Error("corp_access_damage_payment_option_invalid");
  if (effect.effects.length !== 1 || effect.effects[0]?.kind !== "damage")
    return undefined;
  const binding = {
    schemaVersion: "corp-access-damage-payment-v1" as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    runId: run.runId,
    choiceId: choice.choiceId,
    choiceSource: choice.source,
    sourceCardInstanceId,
    sourceDefinitionId,
    paidCredits: effect.cost.amount * packages,
    ...(variable ? { paymentOptionId } : {}),
  };
  if (state.corp.credits < binding.paidCredits)
    return {
      ...binding,
      complete: false,
      reason: "payment_transition_boundary",
    };
  if (
    state.runner.rig.resources.some((id) =>
      isConcealedRunnerResource(state, id),
    )
  )
    return { ...binding, complete: false, reason: "concealed_runner_response" };

  const select = (id: string) => ({
    choiceId: choice.choiceId,
    selectedOptionIds: [id],
  });
  const declined = projectLegalActionTransitionForQuote(
    state,
    action,
    select("decline"),
  ).state;
  let packet: ImminentEvent | undefined;
  const { state: paid, action: paidAction } =
    projectLegalActionTransitionForQuote(
      state,
      action,
      select(paymentOptionId),
      {
        captureDamage: (event) => {
          if (packet)
            throw Error("corp_access_damage_payment_quote_multiple_packets");
          packet = event;
        },
      },
    );
  if (
    !packet ||
    declined.pendingChoice ||
    paid.pendingChoice ||
    state.randomCounter !== declined.randomCounter ||
    state.randomCounter !== paid.randomCounter ||
    declined.runner.grip.length !== state.runner.grip.length ||
    paid.runner.grip.length !== state.runner.grip.length ||
    paidAction.payload?.ambushPaidCost !== binding.paidCredits ||
    declined.corp.credits - paid.corp.credits !== binding.paidCredits
  )
    return {
      ...binding,
      complete: false,
      reason: "payment_transition_boundary",
    };

  const damage = quoteDamagePacketSequence(paid, [packet], "corp");
  if (!damage.complete) return { ...binding, ...damage };
  const initialInstalled = runnerInstalledCardIds(declined);
  const outcomes = new Map<string, CorpAccessDamagePaymentOutcome>();
  for (const result of damage.outcomes) {
    const installed = new Set(runnerInstalledCardIds(result.state));
    const outcome = {
      runnerGripCardsLost: declined.runner.grip.length - result.handCount,
      runnerInstalledCardsLost: initialInstalled.filter(
        (id) => !installed.has(id),
      ).length,
      runnerCreditsSpent: Math.max(
        0,
        declined.runner.credits - result.state.runner.credits,
      ),
      visibleFlatline: result.flatline,
    };
    outcomes.set(JSON.stringify(outcome), outcome);
  }
  const temporaryCreditsSpent =
    (declined.trace?.corpTemporaryTraceCredits?.remaining ?? 0) -
    (paid.trace?.corpTemporaryTraceCredits?.remaining ?? 0);
  return {
    ...binding,
    complete: true,
    durableCorpCreditsSpent: binding.paidCredits - temporaryCreditsSpent,
    outcomes: [...outcomes.values()],
  };
}
