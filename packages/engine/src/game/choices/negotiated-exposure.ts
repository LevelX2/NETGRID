import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PendingChoice,
} from "@netgrid/shared";
import {
  installedCorpCardServerContext,
  installedCorpExposureBindings,
} from "../mechanics/installed-corp-exposure";
import {
  applyCreditGain,
  creditGainPublicPayload,
} from "../economy/credit-gain";

type Targets = NonNullable<
  NonNullable<PendingChoice["negotiatedExchange"]>["targets"]
>;

export function negotiableExposurePosition(
  state: GameState,
  id: CardInstanceId,
) {
  const pos = installedCorpCardServerContext(state, id);
  return pos && { serverId: pos.server.id, area: pos.area, index: pos.index };
}

export function canNegotiateExposure(
  state: GameState,
  id: CardInstanceId,
): boolean {
  const card = state.cardInstances[id];
  return (
    !!card &&
    card.owner === "corp" &&
    !card.rezzed &&
    !card.faceup &&
    !!negotiableExposurePosition(state, id)
  );
}

export function revealBoundInstallations(
  state: GameState,
  action: LegalAction,
  source: CardInstanceId,
  sourceDefinitionId: number,
  targets: Targets,
  creditsPerExposure: number,
) {
  // Standard simultaneous exposure receipt. Never substitute another card at
  // a stale position or treat a now face-up installation as a new Exposure.
  const exposed = targets.filter((target) =>
    canNegotiateExposure(state, target.instanceId),
  );
  const ids = exposed.map((t) => t.instanceId);
  const defs = exposed.map((t) => t.definitionId);
  const baseAmount = defs.length * creditsPerExposure;
  const gain = baseAmount
    ? applyCreditGain(state, {
        side: "corp",
        baseAmount,
        source: {
          kind: "card_effect",
          sourceDefinitionId,
          sourceCardId: source,
          gainOrdinal: 1,
          reason: "negotiated_exposure",
        },
      })
    : undefined;
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "negotiated_exposure",
    sourceDefinitionId,
    publicRevealKind: "expose",
    publicRevealDefinitionIds: defs.join(","),
    revealedCount: defs.length,
    ...installedCorpExposureBindings(state, ids),
    ...(gain ? creditGainPublicPayload(gain) : {}),
  };
  return {
    defs,
    baseAmount,
    credited: gain?.creditedAmount ?? 0,
    creditsAfter: state.corp.credits,
  };
}
