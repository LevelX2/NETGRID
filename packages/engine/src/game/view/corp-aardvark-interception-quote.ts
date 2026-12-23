import { isChoiceSourceOf } from "@netgrid/shared";
import type {
  ChoiceOption,
  ChoiceRequest,
  CorpAardvarkInterceptionQuote,
  GameState,
  LegalAction,
  PlayerView,
} from "@netgrid/shared";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionForQuote,
} from "../action-quote-projection";
import { getLegalActions } from "../legal-actions";
import { quoteCorpRootRezCost } from "../payment/corp-rez-cost";
import { visibleCorpCard } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

export function corpAardvarkInterceptionQuote(
  state: GameState,
  choice: ChoiceRequest,
  option: ChoiceOption,
  view: PlayerView,
): CorpAardvarkInterceptionQuote | undefined {
  if (
    view.side !== "corp" ||
    choice.side !== "corp" ||
    !isChoiceSourceOf(choice.source, "v199.aardvark") ||
    option.id !== "rez_trash_worm"
  )
    return undefined;
  const run = state.run;
  const continuation = state.pendingAardvarkBreakerContinuation;
  const source = continuation && state.cardInstances[continuation.aardvarkId];
  const breaker = continuation && state.cardInstances[continuation.breakerId];
  const action = view.legalActions.find(
    (a) =>
      a.type === "resolve_choice" && a.payload?.choiceId === choice.choiceId,
  );
  if (
    !run ||
    !continuation ||
    !source ||
    !breaker ||
    !action ||
    state.pendingChoice !== choice ||
    state.stateVersion !== choice.stateVersion ||
    continuation.createdAtStateVersion !== choice.stateVersion ||
    run.encounteredIceId !== continuation.encounteredIceId ||
    source.zone.zone !== "serverRoot" ||
    source.zone.serverId !== run.attackedServerId ||
    source.rezzed
  )
    throw Error("aardvark_interception_quote_unbound");

  const price = quoteCorpRootRezCost(state, source.instanceId);
  const agendaCost = price.publicPayload.agendaPointCost;
  const payableWithCredits = price.canPay && !agendaCost;
  const currentStops =
    view.run?.encounteredIce?.effectiveRunQuote?.subroutines.flatMap(
      (subroutine, index) =>
        subroutine.type === "end_the_run" && isPending(index, run)
          ? [{ index, id: subroutine.id }]
          : [],
    ) ?? [];
  let interruptsStopBreak = false;
  if (payableWithCredits && currentStops.length) {
    // Both branches use the same suspended breaker action and native resolution.
    // Unknown branches (e.g. a trash-prevention choice) certify no stop benefit.
    const project = (selected: string) =>
      projectLegalActionForQuote(state, action, {
        choiceId: choice.choiceId,
        selectedOptionIds: [selected],
      });
    const rez = project("rez_trash_worm");
    const decline = project("decline");
    if (
      rez.run?.runId === run.runId &&
      decline.run?.runId === run.runId &&
      rez.run.encounteredIceId === continuation.encounteredIceId &&
      decline.run.encounteredIceId === continuation.encounteredIceId &&
      !rez.pendingChoice &&
      !decline.pendingChoice &&
      !rez.eventModificationWindow &&
      !decline.eventModificationWindow &&
      !rez.replacementWindow &&
      !decline.replacementWindow &&
      rez.cardInstances[source.instanceId]?.rezzed &&
      !installationQuotePrivateBoundaryCrossed(state, rez, source.instanceId) &&
      !installationQuotePrivateBoundaryCrossed(
        state,
        decline,
        source.instanceId,
      )
    ) {
      const afterRez = getLegalActions(rez, "runner");
      const afterDecline = getLegalActions(decline, "runner");
      const iceId = continuation.encounteredIceId;
      const afterRezPacket = visibleEffectiveIceRunQuote(
        rez,
        iceId,
        visibleCorpCard(rez, iceId, "corp", "ice"),
      )?.subroutines;
      const afterDeclinePacket = visibleEffectiveIceRunQuote(
        decline,
        iceId,
        visibleCorpCard(decline, iceId, "corp", "ice"),
      )?.subroutines;
      interruptsStopBreak = currentStops.some(
        ({ index, id }) =>
          afterRezPacket?.[index]?.id === id &&
          afterDeclinePacket?.[index]?.id === id &&
          isPending(index, rez.run!) &&
          (decline.run!.brokenSubroutineIndexes.includes(index) ||
            afterDecline.some(
              (a) =>
                a.payload?.breakerId === breaker.instanceId && breaks(a, index),
            )) &&
          !afterRez.some((a) => breaks(a, index)),
      );
    }
  }
  return {
    choiceId: choice.choiceId,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    runId: run.runId,
    serverId: run.attackedServerId,
    sourceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    breakerId: breaker.instanceId,
    breakerDefinitionId: breaker.definitionId,
    iceId: continuation.encounteredIceId,
    rezCredits: price.finalCredits,
    payableWithCredits,
    interruptsStopBreak,
  };
}

function isPending(index: number, run: NonNullable<GameState["run"]>) {
  return (
    !run.brokenSubroutineIndexes.includes(index) &&
    !run.resolvedSubroutineIndexes.includes(index) &&
    !run.ignoredSubroutineIndexes?.includes(index)
  );
}

function breaks(action: LegalAction, index: number) {
  return (
    action.type === "break_subroutine" &&
    (action.subroutineIndexes ?? [action.payload?.subroutineIndex]).includes(
      index,
    )
  );
}
