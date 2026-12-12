import type { CardInstanceId } from "./identifiers";
import type { LegalAction } from "./legal-actions";

export type CorpAdvancementSacrificeStep = {
  kind:
    | "install_score_support"
    | "rez_score_support"
    | "place_advancement"
    | "basic_advance";
  sourceCardId: CardInstanceId;
  sacrificedCardId?: CardInstanceId;
  removedInstalledCardIds: CardInstanceId[];
  advancementAmount: number;
  clickCost: number;
  creditCost: number;
};
export type CorpAdvancementSacrificeQuote = {
  schemaVersion: "corp-advancement-sacrifice-v1";
  actionId: string;
  stateVersion: number;
  sourceCardId: CardInstanceId;
  assumption: "same_turn_after_exact_native_costs_and_target_choices";
  routes: Array<{
    targetCardId: CardInstanceId;
    serverId: string;
    advancementRequirement: number;
    initialAdvancementCounters: number;
    finalAdvancementCounters: number;
    steps: CorpAdvancementSacrificeStep[];
  }>;
  unknownReason?: "private_background" | "interrupted_preparation";
};

/** Binding only; Score evaluates sacrifices, target value and optional use. */
export function corpAdvancementSacrificeQuote(action: LegalAction) {
  const q = action.corpAdvancementSacrificeQuote;
  if (!q) return;
  if (
    q.schemaVersion !== "corp-advancement-sacrifice-v1" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.sourceCardId !== action.source ||
    action.side !== "corp" ||
    q.assumption !== "same_turn_after_exact_native_costs_and_target_choices" ||
    (q.unknownReason && q.routes.length) ||
    q.routes.some(
      (r) =>
        !r.targetCardId ||
        !r.serverId ||
        !r.steps.length ||
        ![
          r.advancementRequirement,
          r.initialAdvancementCounters,
          r.finalAdvancementCounters,
        ].every((n) => Number.isSafeInteger(n) && n >= 0) ||
        r.finalAdvancementCounters < r.advancementRequirement ||
        r.steps.some(
          (s) =>
            !s.sourceCardId ||
            ![s.advancementAmount, s.clickCost, s.creditCost].every(
              (n) => Number.isSafeInteger(n) && n >= 0,
            ),
        ),
    )
  )
    throw Error("corp_advancement_sacrifice_quote_binding_invalid");
  return q;
}
