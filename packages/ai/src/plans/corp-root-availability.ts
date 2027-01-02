import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { visibleInstalledRoot } from "../visible-installed-root";
import {
  hasCorpActionRiskProjection,
  readCorpActionRiskProjection,
} from "../corp/defense/corp-action-risk-projection";
import { readCorpAgendaInstallRiskProjection } from "../corp/defense/agenda-install-risk-projection";
import type { TurnRemainderSearchOffer } from "./turn-remainder-search";

// The old slot is part of the current binding. Taking money before an
// exchange is possible until the withdrawal itself removes that slot.
export function corpRootExit(
  input: AiDecisionInput,
  action: LegalAction,
): TurnRemainderSearchOffer["rootExit"] {
  const payload = action.payload;
  const replace = action.type === "install_card" && payload?.rootReplacement;
  const take =
    action.type === "activated_card_ability" &&
    typeof payload?.hostedCreditTakeAmount === "number";
  if (!replace && !take) return;
  const site = input.playerView.servers.find((s) =>
    replace
      ? s.id === payload?.serverId
      : visibleInstalledRoot(s).some((c) => c.instanceId === action.source),
  );
  if (!site) return replace ? "recheck" : undefined;
  // The AI command need not include the replaced instance ID. Compare
  // this exact command's native result with the visible root. Another
  // asset (even a copy of the same card) may survive the exchange.
  const cards = visibleInstalledRoot(site).filter((card) =>
    replace ? card.type === "asset" : card.instanceId === action.source,
  );
  if (!cards.length || cards.some((card) => !card.known)) return "recheck";
  if (take && cards[0]!.counters?.bit !== payload?.hostedCreditTakeAmount)
    return;
  const projection =
    replace === "asset_to_agenda"
      ? readCorpAgendaInstallRiskProjection(input, action)
      : hasCorpActionRiskProjection(input, action)
        ? readCorpActionRiskProjection(input, action)
        : undefined;
  if (!projection?.complete || "installation" in projection) return "recheck";
  const view = projection.projectedView;
  const after = view.servers.find((s) => s.id === site.id);
  const remained = visibleInstalledRoot(after);
  const instanceIds = cards
    .map((card) => card.instanceId)
    .filter((id) => !remained.some((c) => c.instanceId === id));
  if (!instanceIds.length) return replace ? "recheck" : undefined;
  if (
    !instanceIds.every((id) =>
      view.own.heapOrArchives.some((c) => c.instanceId === id),
    )
  )
    return "recheck";
  return { instanceIds, serverId: site.id, removesServer: !after };
}
