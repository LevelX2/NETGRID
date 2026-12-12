import type { GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import { executeCardImplementationEffects } from "./effect-interpreter";

/** After complete actions (including rez loading), reuse the ordinary empty-trash
 * effect and its public result. Availability and empty behavior are independent. */
export function trashEmptyCorpCreditSources(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  action: LegalAction,
): void {
  const ids = state.corp.servers.flatMap((s) => s.root).sort();
  for (const id of ids) {
    const instance = state.cardInstances[id]!;
    const source = cardImplementationForDefinitionId(
      instance.definitionId,
    )?.restrictedHostedCreditSource;
    if (
      source?.availability !== "corp_rezzed_root" ||
      source.onEmpty !== "trash_source" ||
      instance.controller !== "corp" ||
      !instance.rezzed ||
      instance.maintenance ||
      (instance.counters?.[source.counterType] ?? 0) !== 0
    )
      continue;
    const definition = deps.definitionFor(state, id);
    const result = executeCardImplementationEffects(
      state,
      {
        sourceCardId: id,
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
        controller: "corp",
        reason: "empty_credit_reserve",
        trashSourceWhenEmpty: (sourceId) =>
          deps.trashSourceWhenEmpty(state, sourceId),
      },
      [
        {
          kind: "trash_source_when_empty",
          source: "source",
          visibility: "public",
        },
      ],
    );
    deps.appendResolvedEffectsToPayload(action, result.resolvedEffects);
  }
}
