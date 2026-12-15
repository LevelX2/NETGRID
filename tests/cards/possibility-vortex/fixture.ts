import { ONR_V1_CORP_DECK } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { gladiatorEncounter } from "../gladiator-2-0/fixture";
import { decoder } from "../variable-access-code/fixture";
export { decoder } from "../variable-access-code/fixture";

export const vortex = 1138;
export const vortexCorpDeck = [
  ...ONR_V1_CORP_DECK.cards,
  { id: vortex, quantity: 1 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));
export const vortexEncounter = (
  options: Pick<
    NonNullable<Parameters<typeof gladiatorEncounter>[0]>,
    "amount" | "temporary" | "credits" | "outer" | "contest"
  > = {},
) =>
  gladiatorEncounter({
    ...options,
    definitionId: vortex,
    rezCost: 4,
    breakerDefinitionId: decoder,
    secondBreakerDefinitionId: decoder,
  });
