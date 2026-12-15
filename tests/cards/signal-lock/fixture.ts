import { gladiatorEncounter } from "../gladiator-2-0/fixture";
export {
  gladiatorDeck as signalLockRunnerDeck,
  raptor,
} from "../gladiator-2-0/fixture";

export const signalLock = 1140;
type ParametersForSignalLock = Pick<
  NonNullable<Parameters<typeof gladiatorEncounter>[0]>,
  "amount" | "temporary" | "credits" | "contest"
>;
export function signalLockEncounter(
  options: ParametersForSignalLock & { inner?: boolean } = {},
) {
  const { inner, ...rest } = options;
  return inner
    ? gladiatorEncounter({
        ...rest,
        definitionId: 1142,
        rezCost: 5,
        outer: { definitionId: signalLock, rezCost: 4 },
      })
    : gladiatorEncounter({ ...rest, definitionId: signalLock, rezCost: 4 });
}
