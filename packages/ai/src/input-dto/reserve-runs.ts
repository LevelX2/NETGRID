import type { AiDecisionInput, RunnerReserveRunQuote } from "@netgrid/shared";

export function sanitizeReserveRunQuotes(
  {
    playerView: view,
    legalActions,
  }: Pick<AiDecisionInput, "playerView" | "legalActions">,
  quotes: RunnerReserveRunQuote[],
): RunnerReserveRunQuote[] {
  const choice = view.pendingChoice;
  return quotes.map(
    ({
      stateVersion,
      choiceId,
      actionId,
      optionId,
      targetId,
      frameVersion,
      eventId,
      serverId,
      accessDepth,
      multiaccess,
      terminalRemote,
      reachable,
      funded,
      positiveValue,
    }) => {
      const option = choice?.options.find((o) => o.id === optionId);
      if (
        view.side !== "runner" ||
        choice?.source !== "runner_start.reserve_trade" ||
        choice.choiceId !== choiceId ||
        stateVersion !== view.stateVersion ||
        !legalActions.some(
          (a) =>
            a.actionId === actionId &&
            a.type === "resolve_choice" &&
            a.expiresAtStateVersion === stateVersion &&
            a.choiceRequirements?.[0]?.choiceId === choiceId,
        ) ||
        !option?.runnerInstallAction ||
        option.value !== targetId ||
        option.runnerInstallAction.payload?.cardId !== targetId ||
        frameVersion !== stateVersion + 1 ||
        (serverId !== "hq" && serverId !== "rd") ||
        !view.servers.some((s) => s.id === serverId) ||
        !view.own.gripOrHq.some(
          (c) => c.known && c.instanceId === eventId && c.type === "event",
        ) ||
        !Number.isSafeInteger(accessDepth) ||
        accessDepth < 1 ||
        ![multiaccess, terminalRemote, reachable, funded, positiveValue].every(
          (v) => typeof v === "boolean",
        )
      )
        throw Error("runner_reserve_run_quote_invalid");
      return {
        stateVersion,
        choiceId,
        actionId,
        optionId,
        targetId,
        frameVersion,
        eventId,
        serverId,
        accessDepth,
        multiaccess,
        terminalRemote,
        reachable,
        funded,
        positiveValue,
      };
    },
  );
}
