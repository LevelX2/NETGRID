import { ONR_V1_CORP_DECK } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { gladiatorEncounter, raptor } from "../gladiator-2-0/fixture";

export const firestorm = 1143;
export const firestormCorpDeck = [
  ...ONR_V1_CORP_DECK.cards,
  { id: firestorm, quantity: 1 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));
export const firestormEncounter = (
  options: Pick<
    NonNullable<Parameters<typeof gladiatorEncounter>[0]>,
    | "amount"
    | "temporary"
    | "credits"
    | "outer"
    | "contest"
    | "utilityDefinitionId"
  > = {},
) =>
  gladiatorEncounter({
    ...options,
    definitionId: firestorm,
    rezCost: 8,
    secondBreakerDefinitionId: raptor,
  });
