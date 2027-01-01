import { isCorpRootZone } from "../../mechanics/corp-root-zone";
import type { GameState, LegalAction } from "@netgrid/shared";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { makeActionId } from "./action-builders";
import { normalRootAdvanceRewardSources } from "./normal-advance-rewards";

/** Prebound alternatives to the same basic action; deferred decisions remain available. */
export function normalAdvanceMenuActions(
  state: GameState,
  basic: LegalAction,
): LegalAction[] {
  const basicCredits = basic.payload?.basicAdvanceCreditCost;
  if (
    basic.type !== "advance_card" ||
    basic.side !== "corp" ||
    basic.expiresAtStateVersion !== state.stateVersion ||
    typeof basicCredits !== "number" ||
    !Number.isSafeInteger(basicCredits) ||
    basicCredits < 0
  )
    throw Error("normal_root_advance_basic_quote_invalid");
  const sources = normalRootAdvanceRewardSources(state, basic.source);
  if (!sources.length) return [];
  const budget = corpGeneralCreditAvailability(state);
  let selections: Array<typeof sources> = [[]];
  for (const source of sources)
    selections = selections.flatMap((selected) =>
      basicCredits +
        selected.reduce((sum, r) => sum + r.creditCost, 0) +
        source.creditCost <=
      budget
        ? [selected, [...selected, source]]
        : [selected],
    );
  const target = state.cardInstances[basic.source]!;
  if (!isCorpRootZone(target.zone))
    throw Error("normal_root_advance_menu_target_invalid");
  const serverId = target.zone.serverId;
  const server = state.corp.servers.find((s) => s.id === serverId)!;
  return selections.map((selected) => {
    const additionalCredits = selected.reduce(
      (sum, r) => sum + r.creditCost,
      0,
    );
    const payload = {
      ...basic.payload,
      normalAdvanceSelectedSourceIds: selected
        .map((r) => r.sourceCardId)
        .join(","),
      normalAdvanceSelectedSourceDefinitionIds: selected
        .map((r) => r.sourceDefinitionId)
        .join(","),
      normalAdvanceSelectedSourcePositions: selected
        .map((r) => server.root.indexOf(r.sourceCardId) + 1)
        .join(","),
      normalAdvanceCounterAmount:
        1 + selected.reduce((sum, r) => sum + r.amount, 0),
      normalAdvanceAdditionalCredits: additionalCredits,
      normalAdvanceRewardSourceCount: sources.length,
    };
    return {
      ...basic,
      payload,
      costs: [{ clicks: 1, credits: basicCredits + additionalCredits }],
      actionId: makeActionId(basic.type, basic.side, payload, basic.source),
    };
  });
}
