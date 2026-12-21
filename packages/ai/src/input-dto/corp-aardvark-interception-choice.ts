import {
  isCardDefinitionId,
  isRunId,
  type PlayerView,
  type VisibleChoiceOption,
} from "@netgrid/shared";
import type { ChoiceContext } from "./choice-context";
import { isNonEmptyString, isNonNegativeSafeInteger } from "./values";

export function sanitizeCorpAardvarkInterceptionQuote(
  context: ChoiceContext,
  run: PlayerView["run"],
  option: VisibleChoiceOption,
) {
  const { choice, playerViewSide, playerViewStateVersion, servers } = context;
  const quote = option.corpAardvarkInterceptionQuote;
  if (!quote) return undefined;
  const {
    choiceId,
    actionId,
    stateVersion,
    runId,
    serverId,
    sourceId,
    sourceDefinitionId,
    breakerId,
    breakerDefinitionId,
    iceId,
    rezCredits,
    payableWithCredits,
    interruptsStopBreak,
  } = quote;
  const [, boundSource, boundBreaker, boundIce] = choice.source.split(":");
  if (
    playerViewSide !== "corp" ||
    choice.side !== "corp" ||
    choice.visibility !== "private_to_side" ||
    !choice.source.startsWith("v199.aardvark:") ||
    option.id !== "rez_trash_worm" ||
    choiceId !== choice.choiceId ||
    stateVersion !== choice.stateVersion ||
    stateVersion !== playerViewStateVersion ||
    !isRunId(runId) ||
    runId !== run?.runId ||
    run.phase !== "encounter_ice" ||
    run.attackedServerId !== serverId ||
    run.encounteredIce?.instanceId !== iceId ||
    sourceId !== boundSource ||
    breakerId !== boundBreaker ||
    iceId !== boundIce ||
    ![actionId, sourceId, breakerId, iceId].every(isNonEmptyString) ||
    !isCardDefinitionId(sourceDefinitionId) ||
    !isCardDefinitionId(breakerDefinitionId) ||
    !servers
      .find((s) => s.id === serverId)
      ?.root.some(
        (c) =>
          c.known &&
          c.instanceId === sourceId &&
          c.definitionId === sourceDefinitionId &&
          !c.rezzed,
      ) ||
    !isNonNegativeSafeInteger(rezCredits) ||
    typeof payableWithCredits !== "boolean" ||
    typeof interruptsStopBreak !== "boolean" ||
    (interruptsStopBreak && !payableWithCredits)
  )
    throw Error("invalid_aardvark_interception_quote");
  return {
    choiceId,
    actionId,
    stateVersion,
    runId,
    serverId,
    sourceId,
    sourceDefinitionId,
    breakerId,
    breakerDefinitionId,
    iceId,
    rezCredits,
    payableWithCredits,
    interruptsStopBreak,
  };
}
