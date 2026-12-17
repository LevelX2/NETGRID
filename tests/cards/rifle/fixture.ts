import { RandomPurposeCode, type GameState } from "../../../packages/shared/src/index";
import { getLegalActions } from "../../../packages/engine/src/index";
import { rollDeterministicDie } from "../../../packages/engine/src/game/state/draw-random";
import { gladiatorEncounter } from "../gladiator-2-0/fixture";

export const rifle = 1313;
export const riflePass = "paid_strength_bound_die_pass";
export const rifleBoost = "paid_strength_bound_die_boost";
export function rifleFixture(n = 0, strong = false, temporary = false, withStealth = true) {
  return gladiatorEncounter({
    definitionId: strong ? 457 : 449,
    rezCost: strong ? 5 : 1,
    contest: true,
    credits: 13,
    temporary,
    breakerDefinitionId: rifle,
    secondBreakerDefinitionId: 223,
    stealth: withStealth ? [3, 4] : [],
    caseId: `rifle-${n}`,
  });
}
export function rifleDieAtState(state: GameState, source: string) {
  const probe = structuredClone(state);
  return rollDeterministicDie(probe, [
    RandomPurposeCode.RunnerStrengthBoundPassDie, source, probe.run!.runId,
    probe.run!.encounteredIceId!, probe.stateVersion,
  ]);
}
export function rifleRoll(want: number, withStealth = true) {
  for (let n = 0; n < 80; n++) {
    const f = rifleFixture(n, false, false, withStealth);
    if (getLegalActions(f.encounter, "runner").some((a) => a.payload?.runnerAbility === riflePass) &&
        rifleDieAtState(f.encounter, f.breaker) === want) return f;
  }
  throw Error("rifle_die_fixture_missing");
}
