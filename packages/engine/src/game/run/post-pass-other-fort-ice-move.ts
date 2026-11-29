import type { LegalAction } from "@netgrid/shared";
import { buildPostPassOtherFortIceMoveActions as buildRuleActions } from "./post-pass-other-fort-ice-move-rule";
import type { FortPassWindowHost } from "./windows/fort-pass-window-contracts";
import { visiblePostPassIceMoveQuote } from "../view/visible-post-pass-ice-move-quote";

export { resolvePostPassOtherFortIceMove } from "./post-pass-other-fort-ice-move-rule";

export function buildPostPassOtherFortIceMoveActions(
  host: FortPassWindowHost,
): LegalAction[] {
  return buildRuleActions(host).map((action) => {
    const quote = visiblePostPassIceMoveQuote(host, action);
    return quote === undefined
      ? action
      : {
          ...action,
          payload: { ...action.payload, corpPostPassIceMoveQuoteJson: quote },
        };
  });
}
