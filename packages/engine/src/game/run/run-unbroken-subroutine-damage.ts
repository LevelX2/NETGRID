import type {
  CardDefinition,
  GameState,
  LegalAction,
  SubroutineDefinition,
} from "@netgrid/shared";
import type { EncounterPrintedEffectHost } from "./encounter-printed-effects";
import type { DamageSummary } from "./encounter-resolution";

/** Applies one packet per prior activation, once before this eligible routine. */
export function applyRunUnbrokenSubroutineDamage(
  host: {
    state: GameState;
    damage: Pick<
      EncounterPrintedEffectHost["callbacks"],
      | "createDamageImminentEvent"
      | "openDamageResolutionWindow"
      | "resolveDamageImminentEvent"
    >;
  },
  f: {
    definition: CardDefinition;
    subroutine: SubroutineDefinition;
    index: number;
    legalAction?: LegalAction | undefined;
    onDamage: (summary: DamageSummary) => void;
  },
): boolean {
  const { state } = host;
  const run = state.run;
  if (!run?.runUnbrokenSubroutineDamageSources?.length) return false;
  const ice = run.encounteredIceId;
  if (!ice || run.phase !== "encounter_ice")
    throw Error("run_unbroken_damage_encounter_unbound");
  const trace = f.subroutine.requiresSuccessfulTraceSubroutineIndex;
  if (
    trace !== undefined &&
    run.traceSuccessBySubroutineIndex?.[trace] !== true
  )
    return false;
  const progress = (run.encounterUnbrokenSubroutineDamageProgress ??= {});
  const sources = run.runUnbrokenSubroutineDamageSources;
  for (
    let position = progress[f.index] ?? 0;
    position < sources.length;
    position++
  ) {
    const source = sources[position]!;
    const damageId = `${run.runId}.${ice}.${f.index}.unbroken_damage.${position}`;
    const packet = host.damage.createDamageImminentEvent({
      damageId,
      damageType: "net",
      amount: source.amount,
      source: `subroutine:${source.sourceDefinitionId}:unbroken_subroutine_damage`,
      randomSource: [
        "c",
        source.sourceDefinitionId,
        source.sourceCardInstanceId,
      ],
    });
    // The source instance stays inside the canonical event. Public projection
    // identifies only the printed card and never reveals a private hand copy.
    packet.source = { kind: "card", definitionId: source.sourceDefinitionId };
    progress[f.index] = position + 1;
    const action = f.legalAction;
    if (
      action?.type === "continue_run" &&
      host.damage.openDamageResolutionWindow(packet, action)
    ) {
      (action.resolvedEffects ??= []).push({
        effectId: damageId,
        kind: "run_unbroken_subroutine_damage",
        visibility: "public",
        side: "runner",
        sourceDefinitionId: source.sourceDefinitionId,
        cardDefinitionId: f.definition.id,
        subroutineIndex: f.index,
        amount: source.amount,
        reason: "damage_window_opened",
      });
      return true;
    }
    const summary = host.damage.resolveDamageImminentEvent(packet);
    f.onDamage(summary);
    if (action)
      (action.resolvedEffects ??= []).push({
        effectId: damageId,
        kind: "run_unbroken_subroutine_damage",
        visibility: "public",
        side: "runner",
        sourceDefinitionId: source.sourceDefinitionId,
        cardDefinitionId: f.definition.id,
        subroutineIndex: f.index,
        amount: summary.amount,
        cardsTrashed: summary.cardsTrashed,
        reason: "damage_applied",
      });
    if (state.winner || state.pendingChoice) return true;
  }
  return false;
}
