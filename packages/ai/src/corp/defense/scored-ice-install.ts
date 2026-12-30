import { isChoiceSourceOf, isBoundChoiceSource } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
} from "../../runtime/plan-bound-choice-contract";
import {
  compareDefenseNeed,
  currentScoredAgendaServerDefenseNeeds,
} from "./scored-agenda-free-rez-defense-target";
import { scoredIceInstallProtection } from "./scored-ice-install-protection";
import { readCorpCentralDefenseAgendaLoss, readScoredInstallCentralAgendaLossUpperBound } from "./corp-central-defense-facts-adapter";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { compareExactProbabilities } from "../../runtime/corp-score-protection-assessment";
import type { ScoredIceInstallSelection } from "./scored-ice-install-types";
export type { ScoredIceInstallSelection } from "./scored-ice-install-types";

/** Exact current private Engine offers; no hypothetical install action is made. */
export function scoredIceInstallFacts(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
) {
  const fail = () => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the scored ICE install to its current scored agenda, private HQ, fort and complete Engine payment.",
    );
  };
  const source = input.playerView.own.scoreArea.find(
    (c) => c.instanceId === choice.sourceCardInstanceId,
  );
  const spec =
    source?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(source.definitionId)?.engine.scoredAgenda;
  if (
    input.side !== "corp" ||
    !source?.known ||
    source.type !== "agenda" ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    spec?.kind !== "score_install_hq_ice_on_distinct_forts" ||
    !isBoundChoiceSource(
      choice.source,
      "card_implementation.score_install_hq_ice_on_distinct_forts",
      { sourceCardId: source.instanceId },
    ) ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 0 ||
    choice.maxSelections !== 1 ||
    exactCurrentChoiceAction(input, choice)?.actionId !== action.actionId
  )
    return fail();
  const options = choice.options
    .filter((o) => o.selectable !== false)
    .map((o) => {
      const card = input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === o.value,
        ),
        serverId = o.metadata?.targetServerId,
        credits = o.metadata?.creditCost;
      if (
        !card?.known ||
        card.type !== "ice" ||
        card.definitionId === undefined ||
        typeof serverId !== "string" ||
        !(
          serverId === "new_remote" ||
          input.playerView.servers.some((s) => s.id === serverId)
        ) ||
        !Number.isSafeInteger(credits) ||
        credits! < 0 ||
        credits! > input.playerView.own.credits
      )
        return fail();
      return {
        kind: "install" as const,
        optionId: o.id,
        cardId: card.instanceId,
        definitionId: card.definitionId,
        serverId,
        credits: credits!,
      };
    });
  return { source, options };
}

/** Defense allocates only current, Engine-quoted funded progress or explicitly
 * minimum-funded staging; it never promises the later rez will be performed. */
export function currentScoredIceInstallSelection(
  input: AiDecisionInput,
): ScoredIceInstallSelection | undefined {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    !isChoiceSourceOf(
      choice?.source,
      "card_implementation.score_install_hq_ice_on_distinct_forts",
    )
  )
    return undefined;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action) throw Error("scored_ice_install_current_action_missing");
  const facts = scoredIceInstallFacts(input, action, choice);
  return (
    selectScoredHqIceInstall(input, facts.source.instanceId, facts.options) ?? {
      kind: "decline",
    }
  );
}

/** A ceiling is used only to prove strict dominance within the existing ranking. */
export function scoredInstallKnownRouteDominatesBound(
  known: { numerator: number; denominator: number },
  upper: { numerator: number; denominator: number },
  knownProgress: boolean,
  uncertainProgress: boolean,
): boolean {
  return (
    known.numerator > 0 &&
    Number(knownProgress) >= Number(uncertainProgress) &&
    compareDefenseNeed(known, upper) > 0
  );
}

/** Defense owns allocation even when another domain offers a draw alternative. */
export function selectScoredHqIceInstall(
  input: AiDecisionInput,
  sourceId: string,
  options: readonly Extract<ScoredIceInstallSelection, { kind: "install" }>[],
  avoidMandatoryDeckout = false,
): Extract<ScoredIceInstallSelection, { kind: "install" }> | undefined {
  // This is a scored install choice, not a mandatory free rez. First
  // establish which live offers can provide independently proven protection.
  // An unknown path has no comparable improvement, not zero agenda exposure.
  const possibleProgress = options
    .filter((option) => option.serverId !== "new_remote")
    .map((option) => ({
      option,
      route: scoredIceInstallProtection(input, sourceId, option),
    }))
    .filter(
      (
        entry,
      ): entry is typeof entry & {
        route: Extract<typeof entry.route, { knowledge: "known" }>;
      } =>
        entry.route.knowledge === "known" &&
        (entry.route.effect !== "no_progress" ||
          (entry.route.before.knowledge === "known" &&
            !entry.route.before.fundedProtection &&
            entry.route.after.minimumSatisfyingProtection !== undefined)),
    );
  const targets = new Set(possibleProgress.map(({ option }) => option.serverId));
  const unknownBounds = new Map<string, { numerator: number; denominator: number }>();
  const choice = input.playerView.pendingChoice;
  if (choice?.sourceCardInstanceId === sourceId && isBoundChoiceSource(
    choice.source,
    "card_implementation.score_install_hq_ice_on_distinct_forts",
    { sourceCardId: sourceId },
  )) {
    for (const id of targets) {
      if (id !== "hq" && id !== "rd") continue;
      if (readCorpCentralDefenseAgendaLoss(input, id)) continue;
      const upper = readScoredInstallCentralAgendaLossUpperBound(input, id);
      if (upper) unknownBounds.set(id, upper);
    }
  }
  const needs = currentScoredAgendaServerDefenseNeeds(
    input, sourceId, [...targets].filter((id) => !unknownBounds.has(id)),
  );
  // The actual loss of an unquoted center stays unknown. Exclude its offer
  // only if a known positive-loss offer in the same or earlier ranking tier
  // strictly beats even the mathematical ceiling. Ties remain unresolved.
  const comparableProgress = possibleProgress.filter(({ option, route }) => {
    const unknown = unknownBounds.get(option.serverId);
    if (!unknown) return true;
    if (
      !possibleProgress.some((candidate) => {
        const known = needs.get(candidate.option.serverId);
        return (
          known &&
          scoredInstallKnownRouteDominatesBound(
            known,
            unknown,
            candidate.route.effect !== "no_progress",
            route.effect !== "no_progress",
          )
        );
      })
    )
      throw new PlanResolutionFailure("missing_plan_module_coverage", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((action) => action.type),
        owner: "plan_module",
        removalCondition: "Establish exact loss or strict dominance for scored ICE installation on " + option.serverId + ".",
      });
    return false;
  });
  const selected = comparableProgress
    .filter(({ option }) => needs.get(option.serverId)!.numerator > 0)
    .sort(
      (a, b) =>
        Number(b.route.effect !== "no_progress") -
          Number(a.route.effect !== "no_progress") ||
        compareDefenseNeed(
          needs.get(b.option.serverId)!,
          needs.get(a.option.serverId)!,
        ) ||
        Number(b.route.funded) - Number(a.route.funded) ||
        compareExactProbabilities(
          a.route.after.protection.runnerAccessSuccessProbability,
          b.route.after.protection.runnerAccessSuccessProbability,
        )! ||
        a.route.after.protection.runnerCreditsRemainingOnBestAccessPath -
          b.route.after.protection.runnerCreditsRemainingOnBestAccessPath ||
        (a.route.after.minimumAdditionalCreditsToSatisfy ?? 0) -
          (b.route.after.minimumAdditionalCreditsToSatisfy ?? 0) ||
        a.route.installCredits +
          a.route.after.totalSelectedRezCost -
          (b.route.installCredits + b.route.after.totalSelectedRezCost) ||
        a.option.cardId.localeCompare(b.option.cardId),
    )[0]?.option;
  if (selected) return selected;
  // When the alternative is a losing mandatory draw, conserving R&D is itself
  // the exact present purpose. No future protection or rez is certified.
  if (avoidMandatoryDeckout)
    return [...options].sort(
      (a, b) => a.credits - b.credits || a.optionId.localeCompare(b.optionId),
    )[0];
  return undefined;
}

export function corpScoredIceInstallDefenseSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal[] {
  const selection = currentScoredIceInstallSelection(input);
  if (!selection) return [];
  const choice = input.playerView.pendingChoice!,
    action = exactCurrentChoiceAction(input, choice)!;
  if (
    !candidates.some(
      (c) =>
        c.actionId === action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Materialize scored ICE allocation through its selected Defense route.",
    );
  return [
    {
      kind: "generic",
      defenseId: `scored-ice-install:${choice.choiceId}`,
      serverId: selection.kind === "install" ? selection.serverId : "declined",
      phase: "resolve_scored_ice_install",
      sourceDefinitionIds: [choice.sourceCardDefinitionId!],
      actionIds: [action.actionId],
      urgent: true,
      value: 1000,
      evidenceCode:
        selection.kind === "install"
          ? "corp_scored_ice_install_current_agenda_exposure"
          : "corp_scored_ice_install_declines_without_proved_protective_route",
      choiceResolution: {
        kind: "scored_ice_install",
        choiceId: choice.choiceId,
        choiceSource: choice.source,
        sourceStateVersion: input.playerView.stateVersion,
        sourceCardId: choice.sourceCardInstanceId!,
        selection,
      },
    },
  ];
}
