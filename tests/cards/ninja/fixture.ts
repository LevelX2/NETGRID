import { gladiatorEncounter } from "../gladiator-2-0/fixture";

export const ninja = 1189;
export const ninjaTrash = "paid_strength_bound_stealth_trash";
export function ninjaEncounter({
  bits = 4,
  temporary = false,
  second = false,
  alternative = 223,
}: {
  bits?: number;
  temporary?: boolean;
  second?: boolean;
  alternative?: number;
} = {}) {
  return gladiatorEncounter({
    definitionId: 491,
    rezCost: 3,
    contest: true,
    temporary,
    credits: 11,
    breakerDefinitionId: ninja,
    secondBreakerDefinitionId: alternative,
    stealth: [bits, 0],
    caseId: `ninja-${bits}-${temporary}-${second}-${alternative}`,
    ...(second
      ? { outer: { definitionId: 491, rezCost: 3, separateCopy: true } }
      : {}),
    configure(s) {
      s.corp.badPublicity = 2;
    },
  });
}
