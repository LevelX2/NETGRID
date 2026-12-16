import { gladiatorEncounter } from "../gladiator-2-0/fixture";

export const redirector = 1192;
export const redirectorCases = {
  gate: { definitionId: 456, rezCost: 0, strength: 0, breakPrice: 1 },
  wall: { definitionId: 491, rezCost: 3, strength: 2, breakPrice: 1 },
  sentry: { definitionId: 483, rezCost: 7, strength: 4, breakPrice: 2 },
} as const;

export function redirectorEncounter(
  family: keyof typeof redirectorCases,
  bits: number,
  temporary = false,
) {
  const spec = redirectorCases[family];
  return {
    spec,
    ...gladiatorEncounter({
      definitionId: spec.definitionId,
      rezCost: spec.rezCost,
      contest: true,
      temporary,
      credits: 12,
      breakerDefinitionId: redirector,
      secondBreakerDefinitionId: 276,
      stealth: [Math.min(bits, 3), Math.max(0, bits - 3)],
      caseId: `redirector-${family}-${bits}-${temporary}`,
      configure(s) {
        s.corp.badPublicity = 2;
      },
    }),
  };
}
