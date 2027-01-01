import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import { runnerInstallPaymentSourcePaymentsFromPayload } from "../install/runner-program-install-payment";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { type GameState, type LegalAction } from "@netgrid/shared";
import {
  runnerInstallCreditCost,
  runnerInstallCreditCostWithoutSource,
} from "../payment/runner-install-cost";
import {
  projectLegalActionForQuote,
  installationQuotePrivateBoundaryCrossed,
} from "../action-quote-projection";

/** Actual native prefixes; only their costs and entitled receiver IDs leave this producer. */
export function visibleRunnerInstallDiscountQuote(
  state: GameState,
  action: LegalAction,
  actionsFor: (state: GameState) => LegalAction[],
): LegalAction["runnerInstallDiscountQuote"] {
  if (
    action.side !== "runner" ||
    action.type !== "install_card" ||
    state.run ||
    state.pendingChoice ||
    state.timingPoint !== "runner_action.main"
  )
    return;
  const source = state.cardInstances[action.source];
  const modifiers = source
    ? engineCardByDefinitionId(source.definitionId)?.engine.modifiers?.filter(
        (m) => m.kind === "runner_install_cost" && m.operation === "reduce",
      )
    : undefined;
  const recipientType = modifiers?.some(
    (m) => m.appliesTo.cardType === "hardware",
  )
    ? "hardware"
    : "program";
  if (
    !source ||
    source.zone.zone !== "grip" ||
    !state.runner.grip.includes(action.source) ||
    !modifiers?.length
  )
    return;
  const binding = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: action.source,
    assumption:
      recipientType === "hardware"
        ? ("native_source_install_then_known_grip_hardware" as const)
        : ("native_source_install_then_known_grip_programs" as const),
  };
  const cost = (a: LegalAction) => ({
    clicks: actionClickCost(a),
    credits: actionCreditCost(a),
  });
  if (
    action.choiceRequirements?.length ||
    action.payload?.runnerProgramTrashBeforeInstall ||
    action.costs.some((c) =>
      Object.keys(c).some((k) => k !== "credits" && k !== "clicks"),
    )
  )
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
    Object.values(state.runner.rig)
      .flat()
      .some((id) => !Object.values(prepared.runner.rig).flat().includes(id)) ||
    installationQuotePrivateBoundaryCrossed(state, prepared, action.source)
  )
    return {
      ...binding,
      complete: false,
      reason: "installation_response_required",
    };
  type Quote = Extract<
    NonNullable<LegalAction["runnerInstallDiscountQuote"]>,
    { complete: true }
  >;
  const options: Quote["options"] = [];
  let visits = 0,
    exhausted = false,
    interrupted = false;
  function visit(
    current: GameState,
    receivers: Quote["options"][number]["receivers"],
    savedCredits: number,
  ) {
    if (
      receivers.length >= 3 ||
      current.runner.clicks === 0 ||
      current.pendingChoice ||
      current.winner
    )
      return;
    const seen = new Set<string>();
    for (const offered of actionsFor(current)) {
      const target = current.cardInstances[offered.source];
      if (
        offered.type !== "install_card" ||
        !target ||
        !state.runner.grip.includes(target.instanceId) ||
        target.instanceId === source!.instanceId ||
        engineCardByDefinitionId(target.definitionId)?.cardType !==
          recipientType ||
        offered.choiceRequirements?.length ||
        offered.payload?.runnerProgramTrashBeforeInstall ||
        offered.payload?.hostOnCardId ||
        offered.costs.some((c) =>
          Object.keys(c).some((k) => k !== "credits" && k !== "clicks"),
        ) ||
        (runnerInstallPaymentSourcePaymentsFromPayload(offered.payload)?.reduce(
          (n, s) => n + s.amount,
          0,
        ) ?? 0) > 0 ||
        seen.has(target.instanceId)
      )
        continue;
      const before = runnerInstallCreditCostWithoutSource(
          current,
          target.instanceId,
          source!.instanceId,
        ),
        discounted = runnerInstallCreditCost(current, target.instanceId),
        price = cost(offered);
      if (before <= discounted || price.credits !== discounted) continue;
      seen.add(target.instanceId);
      if (++visits > 64) {
        exhausted = true;
        return;
      }
      const after = projectLegalActionForQuote(current, offered);
      if (
        after.pendingChoice ||
        after.eventModificationWindow ||
        after.winner ||
        installationQuotePrivateBoundaryCrossed(current, after, offered.source)
      ) {
        interrupted = true;
        return;
      }
      const next = [
          ...receivers,
          {
            cardId: target.instanceId,
            baseCredits: before,
            credits: discounted,
            clicks: price.clicks,
          },
        ],
        saving = savedCredits + before - discounted;
      options.push({
        receivers: next,
        savedCredits: saving,
        creditsAfterPreparation: after.runner.credits,
        clicksAfterPreparation: after.runner.clicks,
      });
      visit(after, next, saving);
      if (exhausted || interrupted) return;
    }
  }
  visit(prepared, [], 0);
  if (interrupted)
    return {
      ...binding,
      complete: false,
      reason: "receiver_response_required",
    };
  return exhausted
    ? { ...binding, complete: false, reason: "search_budget_exhausted" }
    : { ...binding, complete: true, sourceCost: cost(action), options };
}
