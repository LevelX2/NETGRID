import {
  RandomPurposeCode,
  type CardDefinition,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type RandomPurpose,
} from "@netgrid/shared";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

export function resolveEncounterRolledIceSubtype(
  state: GameState,
  iceId: CardInstanceId,
  definition: CardDefinition,
  roll: ((purpose: RandomPurpose) => number) | undefined,
  action?: LegalAction,
): void {
  const rule = cardImplementationForDefinitionId(definition.id)?.iceEncounter;
  if (rule?.kind !== "roll_die_set_ice_subtype") return;
  const ice = state.cardInstances[iceId];
  const run = state.run;
  if (
    !ice ||
    run?.phase !== "encounter_ice" ||
    run.encounteredIceId !== iceId ||
    !(ice.rezzed
      ? ice.zone.side === "corp" && ice.zone.zone === "serverIce"
      : isCurrentTemporaryIceEncounter(state, iceId)) ||
    !roll ||
    rule.dieFaces !== 6 ||
    rule.visibility !== "public"
  )
    throw Error("ice_encounter_subtype_roll_unbound");
  const die = roll([
    RandomPurposeCode.IceEncounterDie,
    definition.id,
    run.runId,
    iceId,
  ]);
  if (!Number.isSafeInteger(die) || die < 1 || die > rule.dieFaces)
    throw Error("ice_encounter_subtype_invalid_roll");
  const after = rule.subtypesByPair[Math.floor((die - 1) / 2)]!;
  ice.encounterRolledIceSubtype = after;
  if (action)
    action.payload = {
      ...action.payload,
      iceEncounterSubtypeRolled: after,
      iceEncounterSubtypeSourceDefinitionId: definition.id,
      randomPurpose: RandomPurposeCode.IceEncounterDie,
      dieSize: 6,
      dieRoll: die,
      randomCounterAfter: state.randomCounter,
    };
}
