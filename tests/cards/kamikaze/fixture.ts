import { gladiatorEncounter } from "../gladiator-2-0/fixture";

export const kamikaze = 1187;
export const layeredWall = 655;
export function kamikazeEncounter({
  credits = 4,
  stealth = [2, 4],
  temporary = false,
  other = 223,
}: {
  credits?: number;
  stealth?: number[];
  temporary?: boolean;
  other?: number;
} = {}) {
  return gladiatorEncounter({
    definitionId: layeredWall,
    rezCost: 6,
    contest: true,
    temporary,
    credits,
    breakerDefinitionId: kamikaze,
    secondBreakerDefinitionId: other,
    stealth,
    caseId: `kamikaze-${other}-${temporary}-${credits}-${stealth.join("_")}`,
  });
}
