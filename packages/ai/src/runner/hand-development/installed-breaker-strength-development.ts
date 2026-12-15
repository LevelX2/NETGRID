import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { projectKnownCorpCardAccessEffect } from "../../runtime/known-corp-card-access-effect-projection";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { isVisibleHardEndRunSubroutine } from "../../run-analysis/visible-subroutine-semantics";
import type { RunnerDevelopmentSignal } from "./development-types";

export function isInstalledBreakerStrengthCounterAction(
  action: AiDecisionInput["legalActions"][number],
): boolean {
  return (
    (action.type === "play_event" &&
      action.payload?.runnerHackStrengthCounterPlacement === 3) ||
    (action.type === "activated_card_ability" &&
      action.payload?.cardImplementationEffectKind ===
        "mutate_chosen_runner_icebreaker_counter" &&
      action.payload.counterType === "breaker_strength_bonus" &&
      action.payload.counterDelta === 1)
  );
}

/** Spend on a permanent strength marker only for a currently visible, exact win
 * that cannot already be taken. The supplied Engine quote continues to own
 * matching, strengths and real break charges. */
export function installedBreakerStrengthDevelopments(
  input: AiDecisionInput,
): RunnerDevelopmentSignal[] {
  const view = input.playerView;
  const rig = view.own.rig;
  if (
    input.side !== "runner" ||
    view.run ||
    view.own.clicks < 2 ||
    !rig?.length
  )
    return [];
  const actions = input.legalActions.filter(
    isInstalledBreakerStrengthCounterAction,
  );
  if (!actions.length) return [];
  const targets = visibleWinningSingleIceForts(input);
  return actions.flatMap((action) => {
    if (!actionMatchesCurrentDecision(input, action)) return [];
    const source = (
      action.type === "play_event" ? view.own.gripOrHq : rig
    ).find(
      (card) =>
        card.instanceId === action.source && card.known && !card.maintenance,
    );
    const target = rig.find(
      (card) =>
        card.instanceId === action.payload?.targetCardId &&
        card.known &&
        !card.maintenance,
    );
    const cost = action.costs.reduce(
      (sum, item) => sum + (item.credits ?? 0),
      0,
    );
    if (
      !source?.definitionId ||
      !target ||
      target.strength === undefined ||
      cost <= 0 ||
      view.own.credits < cost ||
      action.costs.reduce((sum, item) => sum + (item.clicks ?? 0), 0) !== 1
    )
      return [];
    const projected = rig.map((card) =>
      card.instanceId === target.instanceId
        ? {
            ...card,
            strength: target.strength! + (action.type === "play_event" ? 3 : 1),
          }
        : { ...card },
    );
    const winningFort = targets.find(
      (fort) =>
        !assessKnownRezzedIcePath(
          fort.ice,
          rig.map((c) => ({ ...c })),
          view.own.credits,
        ).canReachAccess &&
        assessKnownRezzedIcePath(fort.ice, projected, view.own.credits - cost)
          .canReachAccess,
    );
    if (!winningFort) return [];
    return [
      {
        developmentId: `installed-breaker-strength:${source.instanceId}:${target.instanceId}:${winningFort.id}`,
        definitionId: source.definitionId,
        targetKind: "capability",
        phase: "execute",
        purposeCode: "unlock_known_winning_remote",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: [
          action.type === "play_event"
            ? "play.runner_event"
            : "card_state.repair",
        ],
        actionIds: [action.actionId],
        priorityClass: "P2",
        value: 1800,
        evidenceCode: `runner_permanent_breaker_strength_unlocks_terminal_access:${winningFort.id}`,
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}

export function visibleWinningSingleIceForts(input: AiDecisionInput) {
  const view = input.playerView;
  return view.servers.filter((fort) => {
    const agenda = fort.root[0];
    const ice = fort.ice[0];
    return (
      isRemoteServerId(fort.id) &&
      !fort.statuses?.length &&
      fort.root.length === 1 &&
      fort.ice.length === 1 &&
      agenda?.known &&
      agenda.type === "agenda" &&
      !!agenda.definitionId &&
      (agenda.agendaPoints ?? 0) >=
        view.agendaPointsToWin - view.own.agendaPoints &&
      agenda.effectiveStealCostQuote?.complete === true &&
      agenda.effectiveStealCostQuote.stateVersion === view.stateVersion &&
      agenda.effectiveStealCostQuote.agendaInstanceId === agenda.instanceId &&
      agenda.effectiveStealCostQuote.serverId === fort.id &&
      agenda.effectiveStealCostQuote.creditCost === 0 &&
      projectKnownCorpCardAccessEffect({
        input,
        sourceCard: agenda,
        sourceDefinitionId: agenda.definitionId,
      }).status === "not_applicable" &&
      ice?.known &&
      ice.rezzed &&
      ice.effectiveRunQuote?.subroutines.length === 1 &&
      isVisibleHardEndRunSubroutine(ice.effectiveRunQuote.subroutines[0]!)
    );
  });
}
