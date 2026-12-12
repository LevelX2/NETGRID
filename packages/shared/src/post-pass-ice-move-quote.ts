import type { CardDefinitionId, CardInstanceId } from "./identifiers";
import type { VisibleCard } from "./visible-card";

/** Corp-private, exact current post-pass movement; no future run decision. */
export type CorpPostPassIceMoveQuote = {
  schemaVersion: "corp-post-pass-ice-move-v1";
  stateVersion: number;
  actionId: string;
  runId: number;
  passedIceId: CardInstanceId;
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  iceInstanceId: CardInstanceId;
  iceDefinitionId: CardDefinitionId;
  sourceServerId: string;
  targetServerId: string;
  sourceIceIndex: number;
  targetIceIndex: 0;
  creditCost: number;
  corpCreditsAfterMove: number;
  sourceMaintenanceAfter: true;
  targetIceBeforeIds: CardInstanceId[];
  targetIceAfterIds: CardInstanceId[];
  originIceBeforeIds: CardInstanceId[];
  originIceAfterIds: CardInstanceId[];
  remainingIceBeforeIds: [];
  remainingIceAfterIds: [CardInstanceId];
  movedIce: VisibleCard;
};
