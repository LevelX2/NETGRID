import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import type { CardCorpUtilityImplementation } from "../../ability-engine/definition-types";
import {
  applyCreditGain,
  creditGainPublicPayload,
} from "../economy/credit-gain";
import { trashCorpRdTopFacedown } from "../hidden-zone/corp-rd-trash";
import { fixedPlayCostCredits } from "../payment/play-cost";
type BuildOperationAction = (
  state: GameState,
  side: "corp",
  type: "play_operation",
  label: string,
  source: LegalAction["source"],
  costs: LegalAction["costs"],
  payload?: LegalAction["payload"],
) => LegalAction;

type Rule = Extract<
  CardCorpUtilityImplementation,
  { kind: "trash_up_to_from_rd_gain_credits" }
>;
function maximum(state: GameState, rule: Rule) {
  if (
    !Number.isSafeInteger(rule.maximum) ||
    rule.maximum < 1 ||
    !Number.isSafeInteger(rule.creditsPerCard) ||
    rule.creditsPerCard < 1
  )
    throw Error("operation_rd_trash_income_invalid_rule");
  return Math.min(rule.maximum, state.corp.rd.length);
}
export function trashUpToFromRdActions(
  state: GameState,
  build: BuildOperationAction,
  cardId: CardInstanceId,
  definition: CardDefinition,
  rule: Rule,
) {
  const limit = maximum(state, rule);
  const price = fixedPlayCostCredits(definition);
  if (state.corp.clicks < 1 || corpGeneralCreditAvailability(state) < price)
    return [];
  return Array.from({ length: limit + 1 }, (_, amount) => {
    const result = build(
      state,
      "corp",
      "play_operation",
      `${definition.title}: ${amount}`,
      cardId,
      [{ clicks: 1, credits: price }],
      {
        cardId,
        corpUtilityAbility: rule.kind,
        gainCreditsAmount: amount * rule.creditsPerCard,
        operationRdTrashAmount: amount,
        operationRdTrashLimit: limit,
        operationRdTrashCredits: amount * rule.creditsPerCard,
      },
    );
    result.actionId += `:${amount}`;
    result.visibility = "private_to_actor";
    return result;
  });
}
export function resolveTrashUpToFromRd(
  state: GameState,
  action: LegalAction,
  definition: CardDefinition,
  rule: Rule,
) {
  const amount = action.payload?.operationRdTrashAmount;
  if (
    action.side !== "corp" ||
    action.type !== "play_operation" ||
    state.cardInstances[action.source]?.definitionId !== definition.id ||
    !state.corp.archives.includes(action.source) ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    amount > maximum(state, rule) ||
    action.payload?.operationRdTrashLimit !== maximum(state, rule) ||
    action.payload?.gainCreditsAmount !== amount * rule.creditsPerCard
  )
    throw Error("operation_rd_trash_income_invalid_offer");
  const trashed = trashCorpRdTopFacedown(state, amount, "corp");
  const credits = trashed.length * rule.creditsPerCard;
  const gain =
    credits > 0
      ? creditGainPublicPayload(
          applyCreditGain(state, {
            side: "corp",
            baseAmount: credits,
            source: {
              kind: "card_effect",
              sourceCardId: action.source,
              sourceDefinitionId: definition.id,
              gainOrdinal: 1,
              reason: "operation_rd_trash_income",
            },
          }),
        )
      : {};
  action.payload = {
    ...action.payload,
    ...gain,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "trash_rd_for_income",
    sourceDefinitionId: definition.id,
    trashedCardsCount: trashed.length,
    operationRdTrashCredits: gain.gainedCredits ?? 0,
  };
}
