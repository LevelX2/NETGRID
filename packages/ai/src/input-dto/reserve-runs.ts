import {
  isRemoteServerId,
  type AiDecisionInput,
  type RunnerReserveRunQuote,
} from "@netgrid/shared";

export function sanitizeReserveRunQuotes(
  {
    playerView: view,
    legalActions,
  }: Pick<AiDecisionInput, "playerView" | "legalActions">,
  quotes: RunnerReserveRunQuote[],
): RunnerReserveRunQuote[] {
  const choice = view.pendingChoice;
  const invalid = (): never => {
    throw Error("runner_reserve_run_quote_invalid");
  };
  return quotes.map((quote): RunnerReserveRunQuote => {
    const {
      stateVersion,
      choiceId,
      actionId,
      optionId,
      targetId,
      frameVersion,
      serverId,
      terminalRemote,
      reachable,
      funded,
      positiveValue,
    } = quote;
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
      option.selectable === false ||
      option.value !== targetId ||
      option.runnerInstallAction.payload?.cardId !== targetId ||
      option.runnerInstallAction.payload.runnerProgramTrashBeforeInstall ===
        true ||
      frameVersion !== stateVersion + 1 ||
      !view.servers.some((s) => s.id === serverId) ||
      ![terminalRemote, reachable, funded, positiveValue].every(
        (v) => typeof v === "boolean",
      )
    )
      return invalid();
    const bound = {
      stateVersion,
      choiceId,
      actionId,
      optionId,
      targetId,
      frameVersion,
      terminalRemote,
      reachable,
      funded,
      positiveValue,
    };
    if (quote.kind === "remote_contest") {
      const { remainingAfterInstall, remainingAfterKeep } = quote;
      if (
        !isRemoteServerId(serverId) ||
        !terminalRemote ||
        !choice.options.some(
          (o) => o.id === "keep" && o.selectable !== false,
        ) ||
        !Number.isSafeInteger(remainingAfterInstall) ||
        !Number.isSafeInteger(remainingAfterKeep) ||
        remainingAfterKeep < 0 ||
        remainingAfterInstall <= remainingAfterKeep
      )
        return invalid();
      return {
        ...bound,
        kind: quote.kind,
        serverId,
        remainingAfterInstall,
        remainingAfterKeep,
      };
    }
    if (quote.kind !== "central_multiaccess") return invalid();
    const { eventId, accessDepth, multiaccess } = quote;
    if (
      (serverId !== "hq" && serverId !== "rd") ||
      !view.own.gripOrHq.some(
        (c) => c.known && c.instanceId === eventId && c.type === "event",
      ) ||
      !Number.isSafeInteger(accessDepth) ||
      accessDepth < 1 ||
      typeof multiaccess !== "boolean"
    )
      return invalid();
    return {
      ...bound,
      kind: quote.kind,
      serverId,
      eventId,
      accessDepth,
      multiaccess,
    };
  });
}
