import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { validateInitialPoolInstallQuote } from "../../actions/initial-pool-install-quote";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { RunnerDevelopmentSignal } from "./development-types";

const planned = (card: VisibleCard) =>
  card.known && card.definitionId !== undefined
    ? planningCardByDefinitionId(card.definitionId)
    : undefined;

function usefulDeck(input: AiDecisionInput, card: VisibleCard) {
  const engine = planned(card)?.engine;
  if (card.type !== "hardware" || !engine?.hardwareDeck) return false;
  const own = input.playerView.own;
  const hand = own.gripOrHq;
  const installedDeck = own.rig?.some(
    (installed) => planned(installed)?.engine.hardwareDeck,
  );
  if (installedDeck) return false;
  const mu = engine.modifiers?.find(
    (m) => m.kind === "memory_units" && m.operation === "increase",
  );
  const free = (own.memoryLimit ?? 0) - (own.memoryUsed ?? 0);
  if (
    mu &&
    free >= 0 &&
    hand.some(
      (c) =>
        c.type === "program" &&
        c.known &&
        (c.memoryCost ?? 0) > free &&
        (c.memoryCost ?? 0) <= free + mu.amount,
    )
  )
    return true;
  return (
    engine.modifiers?.some((modifier) => {
      if (
        modifier.kind !== "runner_install_cost" ||
        modifier.operation !== "reduce"
      )
        return false;
      const target = modifier.appliesTo;
      if (target.cardType !== "hardware") return false;
      return hand.some(
        (receiver) =>
          receiver.known &&
          receiver.type === "hardware" &&
          receiver.instanceId !== card.instanceId &&
          (receiver.installCost ?? 0) > 0 &&
          (!target.requiredSubtype ||
            receiver.subtypes?.includes(target.requiredSubtype)) &&
          (!target.excludedSubtype ||
            !receiver.subtypes?.includes(target.excludedSubtype)),
      );
    }) === true
  );
}

function visibleDeckPayment(
  input: AiDecisionInput,
  action: LegalAction,
): number {
  const p = action.payload;
  const sourceIds =
    typeof p?.runnerInstallPaymentSourceIds === "string"
      ? p.runnerInstallPaymentSourceIds.split(",")
      : [];
  const amounts =
    typeof p?.runnerInstallPaymentSourceAmounts === "string"
      ? p.runnerInstallPaymentSourceAmounts.split(",").map(Number)
      : [];
  if (
    !sourceIds.length ||
    amounts.length !== sourceIds.length ||
    new Set(sourceIds).size !== sourceIds.length
  )
    return 0;
  let total = 0;
  for (const [index, id] of sourceIds.entries()) {
    const source = input.playerView.own.rig?.find(
      (card) => card.instanceId === id,
    );
    const amount = amounts[index]!;
    if (
      !source ||
      source.maintenance ||
      source.controller !== "runner" ||
      !planned(source)?.engine.restrictedHostedCreditSource?.usableFor.includes(
        "install_decks",
      ) ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      (source.counters?.bit ?? 0) < amount
    )
      return 0;
    total += amount;
  }
  return total === p?.runnerInstallPaymentHostedCredits ? total : 0;
}

/** This action spends no liquid credits even when the bank is below its reserve. */
export function fullyHostedKnownDeckInstall(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (
    action.type !== "install_card" ||
    !actionMatchesCurrentDecision(input, action)
  )
    return false;
  const target = input.playerView.own.gripOrHq.find(
    (card) => card.instanceId === action.source && card.known,
  );
  const paid = visibleDeckPayment(input, action);
  return (
    !!target &&
    usefulDeck(input, target) &&
    paid > 0 &&
    paid === action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)
  );
}

/** Use eligible hosted bits without calling them general income; buy a source
 * only when its actual post-install quote opens a useful known Deck. */
export function runnerDeckCreditDevelopments(
  input: AiDecisionInput,
): RunnerDevelopmentSignal[] {
  const view = input.playerView;
  if (
    input.side !== "runner" ||
    view.run ||
    view.pendingChoice ||
    view.own.clicks < 1
  )
    return [];
  const hand = view.own.gripOrHq;
  return input.legalActions.flatMap((action) => {
    if (
      action.type !== "install_card" ||
      !actionMatchesCurrentDecision(input, action) ||
      action.choiceRequirements?.length
    )
      return [];
    const card = hand.find(
      (entry) => entry.instanceId === action.source && entry.known,
    );
    if (!card?.definitionId) return [];
    const paid = visibleDeckPayment(input, action);
    const price = action.costs.reduce(
      (sum, cost) => sum + (cost.credits ?? 0),
      0,
    );
    const fundedDeck = paid > 0 && paid === price && usefulDeck(input, card);
    const sourceRule = planned(card)?.engine.restrictedHostedCreditSource;
    const quote =
      sourceRule?.usableFor.includes("install_decks") && view.own.clicks >= 2
        ? validateInitialPoolInstallQuote(action)
        : undefined;
    const pool = quote?.complete
      ? quote.after.own.rig?.find((c) => c.instanceId === card.instanceId)
          ?.counters?.bit
      : undefined;
    const preparesDeck =
      quote?.complete &&
      pool !== undefined &&
      pool > 0 &&
      hand.some(
        (candidate) =>
          usefulDeck(input, candidate) &&
          typeof candidate.installCost === "number" &&
          Math.min(candidate.installCost, pool) > price &&
          candidate.installCost <= quote.after.own.credits + pool,
      );
    if (!fundedDeck && !preparesDeck) return [];
    return [
      {
        developmentId: `deck-credit:${card.instanceId}`,
        definitionId: card.definitionId,
        targetKind: "capability",
        phase: "execute",
        purposeCode: fundedDeck
          ? "execute_useful_deck_install_from_hosted_credit"
          : "prepare_known_deck_install_credit",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["install.card"],
        actionIds: [action.actionId],
        priorityClass: "P3",
        value: fundedDeck ? 300 + 25 * paid : 270,
        evidenceCode: fundedDeck
          ? "runner_uses_exact_bound_deck_install_credit_on_useful_card"
          : "runner_initial_pool_quote_funds_known_deck_with_needed_hardware_effect",
      },
    ];
  });
}
