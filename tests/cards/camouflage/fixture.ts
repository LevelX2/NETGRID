import { gladiatorEncounter } from "../gladiator-2-0/fixture";

export const camouflage = 1181;
export const camoBoost = "paid_strength_bound_stealth_boost";
export const camoPass = "paid_strength_bound_stealth_pass";

export const camouflageEncounter = (bits = 5, temporary = false) =>
  gladiatorEncounter({
    definitionId: 491,
    rezCost: 3,
    contest: true,
    temporary,
    credits: 11,
    breakerDefinitionId: camouflage,
    secondBreakerDefinitionId: 223,
    stealth: [bits],
    caseId: `camo-${bits}`,
    configure(s) {
      s.corp.badPublicity = 2;
    },
  });
