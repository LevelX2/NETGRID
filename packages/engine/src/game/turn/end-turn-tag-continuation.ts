import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import { corpUtilityImplementationForDefinition } from "../play/corp-operation-resolution";
import { mustInstance } from "../state/card-server-lookup";

export type EndTurnTagContinuationHost = {
  state: GameState;
  sources: {
    activeSourceIds: () => CardInstanceId[];
    definitionId: (cardId: CardInstanceId) => CardDefinitionId;
  };
  tags: {
    addRunnerTagsWithPrevention: (
      legalAction: LegalAction,
      amount: number,
      sourceDefinitionId: CardDefinitionId,
    ) => boolean;
  };
  finishEndTurn: (side: Side, legalAction: LegalAction) => void;
};

export function activeEndTurnTagSourceIds(state: GameState): CardInstanceId[] {
  return state.corp.servers
    .flatMap((server) =>
      server.root.filter((id) => {
        const instance = mustInstance(state.cardInstances, id);
        return (
          instance.rezzed &&
          corpUtilityImplementationForDefinition(instance.definitionId)
            ?.kind === "end_turn_tag_if_runner_received_tag"
        );
      }),
    )
    .sort();
}

type SequenceContinuation = {
  side: Side;
  sourceCardIds: CardInstanceId[];
  startIndex: number;
  accumulatedTagsAdded: number;
};

export function resolveEndTurnTagSequence(
  host: EndTurnTagContinuationHost,
  legalAction: LegalAction,
  continuation?: SequenceContinuation,
): boolean {
  if (host.state.runnerTurnFlags?.runnerReceivedTagThisTurn !== true)
    return false;
  const sourceIds =
    continuation?.sourceCardIds ?? host.sources.activeSourceIds();
  if (sourceIds.length === 0) return false;
  let tagsAdded = validatedAccumulatedTagsAdded(
    continuation?.accumulatedTagsAdded ?? 0,
  );
  for (
    let sourceIndex = continuation?.startIndex ?? 0;
    sourceIndex < sourceIds.length;
    sourceIndex += 1
  ) {
    const sourceCardId = sourceIds[sourceIndex]!;
    if (!host.sources.activeSourceIds().includes(sourceCardId))
      throw new Error("Die End-turn-Tag-Quelle ist veraltet.");
    const runnerTagsBefore = host.state.runner.tags;
    host.state.pendingAddTagContinuation = {
      kind: "end_turn_tag",
      side: continuation?.side ?? legalAction.side,
      sourceCardIds: sourceIds,
      nextSourceIndex: sourceIndex + 1,
      runnerTagsBefore,
      accumulatedTagsAddedBeforeCurrentSource: tagsAdded,
    };
    if (
      host.tags.addRunnerTagsWithPrevention(
        legalAction,
        1,
        host.sources.definitionId(sourceCardId),
      )
    ) {
      setEndTurnTagPayload(
        host.state,
        legalAction,
        tagsAdded,
        sourceIds.length,
      );
      return true;
    }
    delete host.state.pendingAddTagContinuation;
    tagsAdded += Math.max(0, host.state.runner.tags - runnerTagsBefore);
  }
  setEndTurnTagPayload(host.state, legalAction, tagsAdded, sourceIds.length);
  return false;
}

export function resumeEndTurnTagSequence(
  host: EndTurnTagContinuationHost,
  legalAction: LegalAction,
): void {
  const continuation = host.state.pendingAddTagContinuation;
  if (!continuation || continuation.kind !== "end_turn_tag")
    throw new Error("Es ist keine End-turn-Tag-Fortsetzung offen.");
  if (host.state.pendingChoice || host.state.eventModificationWindow)
    throw new Error("Das Add-Tag-Fenster ist noch nicht abgeschlossen.");
  const resolvedSource =
    continuation.sourceCardIds[continuation.nextSourceIndex - 1];
  if (
    !resolvedSource ||
    !host.sources.activeSourceIds().includes(resolvedSource)
  )
    throw new Error("Die End-turn-Tag-Fortsetzung ist veraltet.");
  if (continuation.receivedTags === undefined) throw Error("end_turn_tag_receipt_missing");
  const tagsAdded =
    validatedAccumulatedTagsAdded(
      continuation.accumulatedTagsAddedBeforeCurrentSource,
    ) + continuation.receivedTags;
  setEndTurnTagPayload(
    host.state,
    legalAction,
    tagsAdded,
    continuation.sourceCardIds.length,
  );
  delete host.state.pendingAddTagContinuation;
  if (
    resolveEndTurnTagSequence(host, legalAction, {
      side: continuation.side,
      sourceCardIds: continuation.sourceCardIds,
      startIndex: continuation.nextSourceIndex,
      accumulatedTagsAdded: tagsAdded,
    })
  )
    return;
  host.finishEndTurn(continuation.side, legalAction);
}

function validatedAccumulatedTagsAdded(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new Error("runtime_invalid_end_turn_tag_accumulator");
  return value;
}

function setEndTurnTagPayload(
  state: GameState,
  legalAction: LegalAction,
  tagsAdded: number,
  sourceCount: number,
): void {
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    v1951CorpUtilityAbility: "end_turn_tag_if_runner_received_tag",
    endTurnTagIfRunnerReceivedTagAdded: tagsAdded,
    sourceCount,
    runnerTagsAfter: state.runner.tags,
  };
}
