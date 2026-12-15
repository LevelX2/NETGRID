import { gladiatorEncounter } from "../gladiator-2-0/fixture";
export {
  gladiatorDeck as jackRunnerDeck,
  raptor,
} from "../gladiator-2-0/fixture";

export const jack = 1124;

export const jackEncounter = (
  options: Pick<
    NonNullable<Parameters<typeof gladiatorEncounter>[0]>,
    "amount" | "temporary" | "contest" | "credits" | "outer"
  > = {},
) => gladiatorEncounter({ ...options, definitionId: jack, rezCost: 10 });
