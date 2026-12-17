import type {
  CardInstance,
  CardInstanceId,
  CorpServer,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  appendPublicCounterMutation,
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";
import { runnerInstalledCardIds } from "../state/card-server-lookup";

const BUG_REZ_LOCK_THRESHOLD = 2;

export function iceIsBugRezLocked(card: CardInstance | undefined): boolean {
  return (
    card?.zone.side === "corp" &&
    card.zone.zone === "serverIce" &&
    (card.counters?.bug ?? 0) >= BUG_REZ_LOCK_THRESHOLD
  );
}

/** A physical installed ICE receives one persistent counter per active copy. */
export function addBugCountersAfterUnrezzedIcePass(
  state: GameState,
  server: CorpServer,
  iceId: CardInstanceId,
  action: LegalAction | undefined,
): void {
  const ice = state.cardInstances[iceId];
  const position = server.ice.indexOf(iceId);
  if (
    !ice ||
    ice.rezzed ||
    ice.zone.side !== "corp" ||
    ice.zone.zone !== "serverIce" ||
    position < 0
  )
    return;
  const copies = runnerInstalledCardIds(state).filter((id) => {
    const card = state.cardInstances[id];
    return (
      card?.faceup &&
      card.controller === "runner" &&
      !card.maintenance &&
      cardImplementationForDefinitionId(card.definitionId)
        ?.runnerUtilityLongtail?.kind === "pass_unrezzed_ice_bug_counter"
    );
  }).length;
  if (!copies) return;
  const before = ice.counters?.bug ?? 0;
  const after = before + copies;
  ice.counters = { ...ice.counters, bug: after };
  if (action)
    appendPublicCounterMutation(
      action,
      publicCounterMutation({
        operation: "add",
        counterType: "bug",
        scope: {
          kind: "installed_corp_card",
          serverId: server.id,
          area: "ice",
          positionKey: `ice:${position}`,
        },
        before,
        after,
      }),
    );
}
