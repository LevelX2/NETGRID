import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  currentCorpHqRetainPaymentFacts,
  isCorpHqRetainPaymentChoice,
  maximumHqRetentionCount,
  validateHqRetentionOptions,
} from "../../runtime/corp-hq-retain-payment-facts";
import { corpDefensePackageRetentionPairs } from "../defense/corp-defense-package-retention";
import { assessCorpArchivesPaidAccess } from "../defense/corp-defense-layer-certification";
import { discardOptionInstanceId } from "../../runtime/discard-choice-option";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { DiscardKeepScorer } from "../../runtime/discard-choice-selection";
import type { HandState } from "./hand-management-plan-module";
import type { CorpHandManagementSignal } from "./hand-management-types";

type PendingChoice = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>;
type PendingChoiceOption = PendingChoice["options"][number];
type KeepScore = { readonly total: number };
const CORP_REZ_AND_DEVELOPMENT_RESERVE = 5;
export function corpHqRetainPaymentSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  keep: DiscardKeepScorer | undefined,
): CorpHandManagementSignal | undefined {
  if (!isCorpHqRetainPaymentChoice(input)) return;
  const action = exactCurrentChoiceAction(
    input,
    input.playerView.pendingChoice,
  );
  if (
    !action ||
    !keep ||
    !candidates.some(
      (candidate) =>
        candidate.actionId === action.actionId &&
        candidate.semanticActionType === "choice.resolve",
    )
  ) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((offer) => offer.type),
      owner: "plan_module",
      removalCondition:
        "Materialize the current Hand-owned HQ retention action.",
    });
  }
  const { choice, sourceCardId, price } = currentCorpHqRetainPaymentFacts(
    input,
    action,
  );
  const selected = selectedCorpHqRetainPaymentOptionIds(
    input,
    choice,
    choice.options,
    price,
    keep,
  );
  const { gripOrHq, maxHandSize } = input.playerView.own;
  return {
    handPlanId: `hq-retain-payment:${choice.choiceId}`,
    phase: "hq_retain_payment_window",
    actionIds: [action.actionId],
    exactActionRoute: true,
    agendaCount: gripOrHq.filter((card) => card.type === "agenda").length,
    handSize: gripOrHq.length,
    maximumHandSize: maxHandSize,
    value: 1000,
    priorityClass: "P3",
    evidenceCode:
      selected.length > 0
        ? "corp_hq_retention_pay_for_selected_cards"
        : "corp_hq_retention_decline_payment",
    concretePurposeCode:
      "Bind payment and exact cards to keep in the current HQ retention window.",
    hqRetainChoiceBinding: {
      actionId: action.actionId,
      choiceId: choice.choiceId,
      stateVersion: choice.stateVersion,
      sourceId: sourceCardId,
      price,
      selectedOptionIds: selected,
    },
  };
}

export function selectedCorpHqRetainPayment(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const { choice, sourceCardId, price } = currentCorpHqRetainPaymentFacts(
    input,
    action,
  );
  const executor = portfolio?.instances.find(
    (entry) => entry.instanceId === portfolio.executorInstanceId,
  );
  const state = executor?.moduleState as HandState | undefined;
  const binding =
    state?.kind === "hand" && state.signal?.phase === "hq_retain_payment_window"
      ? state.signal.hqRetainChoiceBinding
      : undefined;
  if (
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    executor?.moduleId !== "corp.hand_and_agenda_management" ||
    executor.executionState !== "executor" ||
    !binding ||
    binding.actionId !== action.actionId ||
    binding.choiceId !== choice.choiceId ||
    binding.stateVersion !== choice.stateVersion ||
    binding.sourceId !== sourceCardId ||
    binding.price !== price
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Transfer the exact selection from the current HQ retention executor.",
    );
  }
  validateHqRetentionOptions(input, action, choice, binding.selectedOptionIds);
  return [...binding.selectedOptionIds];
}

export function selectedCorpHqRetainPaymentOptionIds(
  input: AiDecisionInput,
  choice: PendingChoice,
  selectableOptions: readonly PendingChoiceOption[],
  retainCostPerCard: number,
  scoreKeepCandidate: (input: AiDecisionInput, card: VisibleCard) => KeepScore,
): string[] {
  const fail = (): never => {
    throw new PlanResolutionFailure("invalid_player_view_card_projection", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "window_resolution",
      removalCondition:
        "Bind every HQ-retention option to its exact known owned card and validate the complete own Archives/HQ agenda-point inventory before comparing terminal exposure.",
    });
  };
  const absoluteAffordableCount = Math.min(
    choice.maxSelections,
    maximumHqRetentionCount(
      input.playerView.own.credits,
      retainCostPerCard,
      selectableOptions.length,
    ),
  );
  const count = Math.max(
    choice.minSelections,
    Math.min(
      choice.maxSelections,
      maximumHqRetentionCount(
        Math.max(
          0,
          input.playerView.own.credits - CORP_REZ_AND_DEVELOPMENT_RESERVE,
        ),
        retainCostPerCard,
        selectableOptions.length,
      ),
    ),
  );
  if (
    !Number.isSafeInteger(retainCostPerCard) ||
    retainCostPerCard < 0 ||
    !Number.isSafeInteger(absoluteAffordableCount) ||
    !Number.isSafeInteger(count) ||
    count < 0 ||
    count > absoluteAffordableCount
  )
    return fail();
  if (absoluteAffordableCount === 0) return [];
  const handByInstanceId = new Map(
    input.playerView.own.gripOrHq.map((card) => [card.instanceId, card]),
  );
  const seen = new Set<string>();
  const ranked = selectableOptions
    .map((option) => {
      const instanceId = discardOptionInstanceId(option);
      const card = instanceId ? handByInstanceId.get(instanceId) : undefined;
      if (!card || card.known !== true || seen.has(card.instanceId))
        return fail();
      seen.add(card.instanceId);
      return { option, card, score: scoreKeepCandidate(input, card).total };
    })
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.option.label.localeCompare(right.option.label, "de") ||
        left.option.id.localeCompare(right.option.id),
    );
  const archives = input.playerView.servers.find(
    (server) => server.id === "archives",
  );
  const archivesAccessAfterRetaining = (retainedCount: number) =>
    archives
      ? assessCorpArchivesPaidAccess(
          input,
          archives,
          "current_runner_turn",
          input.playerView.own.credits - retainCostPerCard * retainedCount,
        )
      : "unknown";
  const archivesReachable = archivesAccessAfterRetaining(count) === "reachable";
  const points = (card: VisibleCard): number => {
    if (card.known !== true || typeof card.type !== "string") return fail();
    if (card.type !== "agenda") return 0;
    if (
      typeof card.agendaPoints !== "number" ||
      !Number.isSafeInteger(card.agendaPoints) ||
      card.agendaPoints < 0
    )
      return fail();
    return card.agendaPoints;
  };
  // Own zones are complete. The public Archives mirror is not the inventory.
  let exposedBeforeRetention = 0;
  if (archivesReachable) {
    if (
      !Number.isSafeInteger(input.playerView.agendaPointsToWin) ||
      input.playerView.agendaPointsToWin < 1 ||
      !Number.isSafeInteger(input.playerView.opponent.agendaPoints) ||
      input.playerView.opponent.agendaPoints < 0
    )
      return fail();
    exposedBeforeRetention =
      input.playerView.opponent.agendaPoints +
      [
        ...input.playerView.own.heapOrArchives,
        ...input.playerView.own.gripOrHq,
      ].reduce((sum, card) => sum + points(card), 0);
  }
  if (!Number.isSafeInteger(exposedBeforeRetention)) return fail();
  const requiredRetainedPoints = archivesReachable
    ? Math.max(
        0,
        exposedBeforeRetention - input.playerView.agendaPointsToWin + 1,
      )
    : 0;
  const rankedOptions = ranked.map((entry, index) => ({
    index,
    instanceId: entry.card.instanceId,
    optionId: entry.option.id,
    score: entry.score,
    agendaPoints: archivesReachable ? points(entry.card) : 0,
  }));
  if (rankedOptions.some((option) => !Number.isFinite(option.score)))
    return fail();

  const byInstance = new Map(
    rankedOptions.map((option) => [option.instanceId, option]),
  );
  const maximumCount =
    requiredRetainedPoints > 0 ? absoluteAffordableCount : count;
  const selections = retentionSelections(
    rankedOptions,
    maximumCount,
    requiredRetainedPoints,
    [],
    0,
  );
  // A package's value is its best eligible pair. Maximizing over each forced
  // pair and the unbonused selection preserves the same portfolio scoring.
  for (const pair of corpDefensePackageRetentionPairs(
    input,
    ranked.map(({ card }) => card),
  )) {
    const ice = byInstance.get(pair.iceInstanceId);
    const support = byInstance.get(pair.supportInstanceId);
    if (!ice || !support || ice === support || maximumCount < 2) continue;
    const withPair = retentionSelections(
      rankedOptions,
      maximumCount,
      requiredRetainedPoints,
      [ice, support],
      pair.bonus,
    );
    for (let size = 2; size <= maximumCount; size++) {
      for (const [agendaPoints, selection] of withPair[size]!) {
        keepBetterSelection(selections[size]!, agendaPoints, selection);
      }
    }
  }
  const safeAtReserve = selections[count]!.get(requiredRetainedPoints);
  if (safeAtReserve) return selectedOptionIds(safeAtReserve);
  // A lower payment can preserve a certified ICE stop when retaining cards
  // at the ordinary reserve would leave a winning Archives access.
  for (let size = count - 1; size >= choice.minSelections; size--) {
    if (archivesAccessAfterRetaining(size) !== "blocked") continue;
    const affordable = [...selections[size]!.values()].sort(
      compareSelections,
    )[0];
    if (affordable) return selectedOptionIds(affordable);
  }
  for (let size = count + 1; size <= maximumCount; size++) {
    const safe = selections[size]!.get(requiredRetainedPoints);
    if (safe) return selectedOptionIds(safe);
  }
  const baseline = [...selections[count]!.values()].sort(compareSelections)[0];
  return baseline ? selectedOptionIds(baseline) : fail();
}

type RankedRetentionOption = {
  index: number;
  instanceId: string;
  optionId: string;
  score: number;
  agendaPoints: number;
};

type RetentionSelection = {
  options: readonly RankedRetentionOption[];
  value: number;
  tieKey: string;
};

function retentionSelections(
  options: readonly RankedRetentionOption[],
  maximumCount: number,
  requiredPoints: number,
  forced: readonly RankedRetentionOption[],
  bonus: number,
): Array<Map<number, RetentionSelection>> {
  const selections = Array.from(
    { length: maximumCount + 1 },
    () => new Map<number, RetentionSelection>(),
  );
  const initialPoints = Math.min(
    requiredPoints,
    forced.reduce((sum, entry) => sum + entry.agendaPoints, 0),
  );
  const initialValue = forced.reduce((sum, entry) => sum + entry.score, bonus);
  selections[forced.length]!.set(
    initialPoints,
    retentionSelection(forced, initialValue),
  );
  for (const option of options) {
    if (forced.includes(option)) continue;
    for (let count = maximumCount; count > forced.length; count--) {
      for (const [points, prior] of selections[count - 1]!) {
        const nextPoints = Math.min(
          requiredPoints,
          points + option.agendaPoints,
        );
        const next = retentionSelection(
          [...prior.options, option],
          prior.value + option.score,
        );
        keepBetterSelection(selections[count]!, nextPoints, next);
      }
    }
  }
  return selections;
}

function retentionSelection(
  options: readonly RankedRetentionOption[],
  value: number,
): RetentionSelection {
  return {
    options,
    value,
    tieKey: options
      .map(({ optionId }) => optionId)
      .sort()
      .join("|"),
  };
}

function compareSelections(
  left: RetentionSelection,
  right: RetentionSelection,
): number {
  return right.value - left.value || left.tieKey.localeCompare(right.tieKey);
}

function keepBetterSelection(
  selections: Map<number, RetentionSelection>,
  points: number,
  candidate: RetentionSelection,
): void {
  const prior = selections.get(points);
  if (!prior || compareSelections(candidate, prior) < 0)
    selections.set(points, candidate);
}

function selectedOptionIds(selection: RetentionSelection): string[] {
  return [...selection.options]
    .sort((left, right) => left.index - right.index)
    .map(({ optionId }) => optionId);
}
